import type { MedicalRecord, VisitRecord } from '../types/medical';
import {
  getMedicalRecord as loadMedicalRecord,
  saveMedicalRecord as persistMedicalRecord,
  batchUploadMedicalRecords as batchUploadMedicalRecordsDb,
  listenToMedicalRecord as listenMedicalRecordDb,
} from '../dbService';
import type { PatientId, VisitId } from '../domain/ids';
import type { VisitEntity } from '../domain/entities';
import { cacheDelete, cacheGet, cacheSet } from './cacheService';

/**
 * Visit/EMR data-access boundary.
 * Runtime shapes and storage contracts are preserved; this phase only centralizes access.
 */
export async function getPatientMedicalRecord(uid: string, patientId: PatientId): Promise<MedicalRecord | null> {
  const key = String(patientId).trim();
  const cached = cacheGet<MedicalRecord | null>('visit-record', key);
  if (cached !== undefined) return cached;
  const record = await loadMedicalRecord(uid, patientId);
  cacheSet('visit-record', key, record);
  return record;
}

export async function getVisits(uid: string, patientId: PatientId): Promise<VisitEntity[]> {
  const record = await loadMedicalRecord(uid, patientId);
  return Array.isArray(record?.visits) ? record.visits : [];
}

export async function getVisit(uid: string, patientId: PatientId, visitId: VisitId): Promise<VisitEntity | null> {
  const record = await loadMedicalRecord(uid, patientId);
  const visits = Array.isArray(record?.visits) ? record.visits : [];
  return visits.find((visit: any) => String(visit?.id ?? '').trim() === String(visitId).trim()) ?? null;
}

export async function savePatientMedicalRecord(uid: string, record: MedicalRecord): Promise<void> {
  await persistMedicalRecord(uid, record);
  cacheDelete('visit-record', String(record.patientId || record.id));
}

export async function saveVisit(uid: string, patientId: PatientId, visitId: VisitId, visit: VisitRecord): Promise<void> {
  const current = await loadMedicalRecord(uid, patientId);
  if (!current) throw new Error(`Medical record not found for patient ${patientId}`);
  const visits = Array.isArray(current.visits) ? [...current.visits] : [];
  const normalizedVisit: VisitRecord = { ...visit, id: visitId, patientId };
  const index = visits.findIndex((item: any) => String(item?.id ?? '').trim() === String(visitId).trim());
  if (index >= 0) visits[index] = normalizedVisit;
  else visits.push(normalizedVisit);
  await persistMedicalRecord(uid, { ...current, id: patientId, patientId, visits, visitsCount: visits.length });
  cacheDelete('visit-record', String(patientId));
}

export async function batchUploadVisitRecords(uid: string, records: MedicalRecord[], chunkSize = 200, onProgress?: (uploaded: number, total: number) => void) {
  return batchUploadMedicalRecordsDb(uid, records, chunkSize, onProgress);
}

export function listenToPatientVisits(uid: string, patientId: PatientId, callback: any, errorCallback?: any) {
  return listenMedicalRecordDb(uid, patientId, callback);
}
