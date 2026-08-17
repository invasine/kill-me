import { VisitRecord } from '../types/medical';
import { uploadLegacyRecordsToServer } from './legacyImportService';

export const STORE_NAME = 'legacy_patients';

export const searchLegacyPatients = async (query: string, signal?: AbortSignal): Promise<{patientId?: string, name:string, dob?: string, gender?: string, phone?: string, visitCount?: number}[]> => {
  if (!query || query.trim().length < 1) return [];
  const res = await fetch(`/api/legacy/search?q=${encodeURIComponent(query.trim())}`, { signal });
  if (!res.ok) throw new Error(`Legacy patient search failed (HTTP ${res.status})`);
  const data = await res.json();
  return Array.isArray(data?.results) ? data.results : [];
};

export const clearLegacyCache = () => { /* Server cache is PostgreSQL-derived only. */ };

export const addOrUpdateLegacyPatient = async (patientName: string, data: any = {}) => {
  if (!patientName) return;
  const patientId = String(data.patientId || data.patient_id || data.id || data.mr || data.mrNo || data.fileNumber || data.medicalRecordNumber || '').trim();
  if (!patientId) throw new Error('Legacy patient update requires a canonical patientId');
  await uploadLegacyRecordsToServer([{ ...data, id: patientId, patientId, patientName: patientName.trim(), visits: Array.isArray(data.visits) ? data.visits : [] }], 'legacy-patient-update');
};

export const getLegacyVisits = async (patientIdOrName: string): Promise<VisitRecord[]> => {
  if (!patientIdOrName) return [];
  const identifier = String(patientIdOrName).trim();
  let res = await fetch(`/api/legacy/patient/id/${encodeURIComponent(identifier)}`);
  if (!res.ok) res = await fetch(`/api/legacy/patient/${encodeURIComponent(identifier)}`);
  if (!res.ok) return [];
  const record = await res.json();
  const visits = Array.isArray(record?.visits) ? record.visits : [];
  return visits.map((v: any) => ({ ...v, patientId: v?.patientId || record?.patientId || record?.id, date: v.date || v.visitDate || v.visit_date }));
};

export const getLegacyPatientRecord = async (patientId: string): Promise<any | null> => {
  if (!patientId) return null;
  const identifier = String(patientId).trim();
  const res = await fetch(`/api/legacy/patient/id/${encodeURIComponent(identifier)}`);
  if (!res.ok) return null;
  const raw = await res.json();
  const pId = String(raw.patientId || raw.id || identifier).trim();
  const visits = Array.isArray(raw.visits) ? raw.visits.map((v:any) => ({ ...v, patientId: v?.patientId || pId })) : [];
  return { ...raw, id:pId, patientId:pId, visits, visitsCount:visits.length };
};

export const getAllLegacyRecords = async (): Promise<any[]> => {
  const res = await fetch('/api/legacy/export-all');
  if (!res.ok) throw new Error(`Legacy export failed (HTTP ${res.status})`);
  const data = await res.json();
  return Array.isArray(data?.records) ? data.records : [];
};
