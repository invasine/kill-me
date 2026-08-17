import type { Patient } from '../types';
import {
  savePatientToDatabase as persistPatient,
  deletePatientFromDatabase as removePatient,
  listenToPatientPage as listenPatientPageDb,
  apiGetPatientsPage,
  batchUploadPatients as batchUploadPatientsDb,
  allocateNextPatientId as allocateNextPatientIdDb,
} from '../dbService';
import type { PatientEntity, SearchResult } from '../domain/entities';
import type { PatientId } from '../domain/ids';
import { cacheDelete, cacheGet, cacheSet } from './cacheService';

/**
 * Patient domain service.
 * Keeps Patient access behind one boundary while preserving the existing API/storage behavior.
 */
export async function getPatient(patientId: PatientId): Promise<PatientEntity | null> {
  const key = String(patientId).trim();
  const cached = cacheGet<PatientEntity | null>('patient', key);
  if (cached !== undefined) return cached;
  const response = await fetch(`/api/db/clinic_patients/${encodeURIComponent(patientId)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Patient read failed: HTTP ${response.status}`);
  const data = await response.json();
  const patient = data && typeof data === 'object' ? (data as PatientEntity) : null;
  cacheSet('patient', key, patient);
  return patient;
}

export type PatientPage = { items: PatientEntity[]; total: number; page: number; limit: number; totalPages: number; };

export async function getPatientsPage(options: { page?: number; limit?: number; q?: string; sortBy?: string; sortOrder?: string } = {}): Promise<PatientPage> {
  const data = await apiGetPatientsPage(options);
  return {
    items: Array.isArray(data.items) ? data.items as PatientEntity[] : [],
    total: Number(data.total || 0),
    page: Number(data.page || 1),
    limit: Number(data.limit || options.limit || 50),
    totalPages: Number(data.totalPages || 0),
  };
}

export async function searchPatients(query: string, limit = 50, signal?: AbortSignal): Promise<SearchResult[]> {
  const trimmed = String(query || '').trim();
  if (!trimmed) return [];
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 50));
  const response = await fetch(`/api/clinic-patients/search?q=${encodeURIComponent(trimmed)}&limit=${safeLimit}`, { signal });
  if (!response.ok) throw new Error(`Patient search failed: HTTP ${response.status}`);
  const data = await response.json();
  const rows = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
  return rows
    .map((row: any) => ({
      patientId: String(row?.patientId ?? row?.patient_id ?? row?.id ?? '').trim(),
      name: String(row?.name ?? row?.patientName ?? '').trim(),
      legacyPatientId: row?.legacyPatientId ?? row?.legacy_patient_id,
      dob: row?.dob,
      gender: row?.gender,
      visitCount: Number.isFinite(Number(row?.visitCount ?? row?.visit_count))
        ? Number(row?.visitCount ?? row?.visit_count)
        : undefined,
    }))
    .filter((row: SearchResult) => Boolean(row.patientId));
}

export async function allocateNextPatientId(): Promise<string> {
  return allocateNextPatientIdDb();
}

export async function createPatient(uid: string, patient: PatientEntity): Promise<void> {
  await persistPatient(uid, patient);
  cacheDelete('patient', String(patient.id));
}

// Backward-compatible names for existing call sites during the refactor.
export const savePatientToDatabase = createPatient;

export async function updatePatient(uid: string, patient: PatientEntity): Promise<void> {
  await persistPatient(uid, patient);
  cacheDelete('patient', String(patient.id));
}

export async function deletePatient(uid: string, patientId: PatientId): Promise<void> {
  await removePatient(uid, patientId);
  cacheDelete('patient', String(patientId));
}

export const deletePatientFromDatabase = deletePatient;

export async function archivePatient(uid: string, patient: PatientEntity): Promise<void> {
  await persistPatient(uid, patient);
  cacheDelete('patient', String(patient.id));
}

export function listenPatientPage(
  uid: string,
  callback: (items: PatientEntity[], meta: PatientPage) => void,
  errorCallback?: any,
  options: { page?: number; limit?: number; q?: string; sortBy?: string; sortOrder?: string } = {},
): () => void {
  return listenPatientPageDb(uid, callback, errorCallback, options);
}

export async function batchUploadPatientRecords(
  uid: string,
  patients: PatientEntity[],
  chunkSize = 250,
  onProgress?: (uploaded: number, total: number) => void,
) {
  return batchUploadPatientsDb(uid, patients, chunkSize, onProgress);
}
