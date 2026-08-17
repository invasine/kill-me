import type { Patient } from '../types';
import type { MedicalRecord, VisitRecord } from '../types/medical';
import type { LegacyPatientId, PatientId, QueueEntryId, VisitId } from './ids';

/**
 * Domain boundary aliases. These point to the existing runtime shapes so the
 * first refactor stages do not alter behavior or storage contracts.
 */
export type PatientEntity = Patient;
export type VisitEntity = VisitRecord;
export type EMREntity = MedicalRecord;

/** Today's queue membership is a distinct domain concept from Patient. */
export interface QueueEntry {
  id: QueueEntryId;
  patientId: PatientId;
  date: string;
  queueNumber?: number;
  status?: string;
  [key: string]: unknown;
}

/** Read-only search projection; never a persistent Patient/EMR object. */
export interface SearchResult {
  patientId: PatientId;
  name: string;
  legacyPatientId?: LegacyPatientId;
  dob?: string;
  gender?: string;
  visitCount?: number;
}

export type { LegacyPatientId, PatientId, QueueEntryId, VisitId } from './ids';
