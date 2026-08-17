import type { Patient } from '../types';
import type { QueueEntry, PatientId } from '../domain/entities';

function getLocalDateStringLocal(value: string | Date | undefined): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** A patient belongs to the queue for a day only when they have an active queue status for that day. */
export const ACTIVE_QUEUE_STATUSES = new Set(['بالانتظار', 'فى غرفة الكشف', 'خارج العيادة']);

export function isQueueParticipant(patient: Patient, targetDate?: string): boolean {
  if (!patient?.id || !patient.registrationTime) return false;
  const date = getLocalDateStringLocal(patient.registrationTime);
  if (!date) return false;
  if (targetDate && date !== targetDate) return false;
  return ACTIVE_QUEUE_STATUSES.has(String(patient.status));
}

/**
 * Derives queue entries from current Patient records without mutating them.
 * Queue entries are a read-only domain projection; Patient identity remains unchanged.
 */
export function deriveQueueEntries(patients: Patient[], targetDate?: string): QueueEntry[] {
  const dates = new Map<string, Patient[]>();
  for (const patient of patients) {
    if (!isQueueParticipant(patient, targetDate)) continue;
    const date = getLocalDateStringLocal(patient.registrationTime);
    if (!dates.has(date)) dates.set(date, []);
    dates.get(date)!.push(patient);
  }

  const entries: QueueEntry[] = [];
  for (const [date, group] of dates.entries()) {
    group.sort((a, b) => {
      const aPriority = a.isPriority ? 0 : 1;
      const bPriority = b.isPriority ? 0 : 1;
      if (aPriority !== bPriority) return aPriority - bPriority;
      const aSort = a.sortIndex !== undefined ? Number(a.sortIndex) : new Date(a.registrationTime).getTime();
      const bSort = b.sortIndex !== undefined ? Number(b.sortIndex) : new Date(b.registrationTime).getTime();
      return aSort - bSort;
    });
    group.forEach((patient, index) => {
      entries.push({
        id: `queue:${String(patient.id)}:${date}`,
        patientId: String(patient.id) as PatientId,
        date,
        queueNumber: index + 1,
        status: patient.status,
      });
    });
  }
  return entries;
}

export function buildQueueNumberMap(entries: QueueEntry[]): Record<string, number> {
  const result: Record<string, number> = {};
  for (const entry of entries) {
    if (entry.queueNumber != null) result[String(entry.patientId)] = Number(entry.queueNumber);
  }
  return result;
}
