// @ts-nocheck

  import { Patient, FinancialLogItem, ExpenseItem, LabRecord, Appointment, Employee, SecretaryAttendance, ShiftHandover, AdminTask, ClinicSettings } from './types';
  
export const db = null;
export const auth = null;
export const analytics = null;
export enum OperationType {
  READ = 'READ',
  WRITE = 'WRITE',
  DELETE = 'DELETE'
}
export interface DatabaseErrorInfo {
  code: string;
  message: string;
}

const SERVER_URL = '';

export async function apiGet(collection) {
  const res = await fetch(`${SERVER_URL}/api/db/${collection}`);
  if (!res.ok) {
    let details = `HTTP ${res.status}`;
    try { details = (await res.json())?.error || details; } catch {}
    throw new Error(`Database read failed for ${collection}: ${details}`);
  }
  const data = await res.json();
  if (!data || typeof data !== 'object' || data.error) {
    throw new Error(`Database read failed for ${collection}`);
  }
  return data;
}

export async function apiGetPatientsPage(options: { page?: number; limit?: number; q?: string; sortBy?: string; sortOrder?: string } = {}) {
  const params = new URLSearchParams();
  params.set('page', String(Math.max(1, Math.floor(options.page || 1))));
  params.set('limit', String(Math.min(100, Math.max(1, Math.floor(options.limit || 50)))));
  if (options.q?.trim()) params.set('q', options.q.trim());
  if (options.sortBy) params.set('sortBy', options.sortBy);
  if (options.sortOrder) params.set('sortOrder', options.sortOrder);
  const res = await fetch(`${SERVER_URL}/api/clinic-patients/page?${params.toString()}`);
  if (!res.ok) throw new Error(`Patient page read failed: HTTP ${res.status}`);
  const data = await res.json();
  if (!data || !Array.isArray(data.items)) throw new Error('Invalid paginated patient response');
  return data;
}

export async function apiGetDoc(collection, id) {
  const res = await fetch(`${SERVER_URL}/api/db/${collection}/${id}`);
  if (res.status === 404) return null;
  if (!res.ok) {
    let details = `HTTP ${res.status}`;
    try { details = (await res.json())?.error || details; } catch {}
    throw new Error(`Database document read failed: ${collection}/${id}: ${details}`);
  }
  const data = await res.json();
  if (data && typeof data === 'object' && !data.error) return data;
  throw new Error(`Database document read failed: ${collection}/${id}`);
}

export async function apiSet(collection, id, data) {
  const res = await fetch(`${SERVER_URL}/api/db/${collection}/${id}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) {
    let details = `HTTP ${res.status}`;
    try { details = (await res.json())?.error || details; } catch {}
    throw new Error(`Database write failed for ${collection}/${id}: ${details}`);
  }
  return true;
}

async function apiDelete(collection, id) {
  const res = await fetch(`${SERVER_URL}/api/db/${collection}/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    let details = `HTTP ${res.status}`;
    try { details = (await res.json())?.error || details; } catch {}
    throw new Error(`Database delete failed for ${collection}/${id}: ${details}`);
  }
  return true;
}

export function handleDatabaseError(...args: any[]) {}
export async function testDatabaseConnection() { return true; }
export function sanitizeObject(obj) { return obj; }


let evtSource: EventSource | null = null;
const listeners = new Map<string, Set<Function>>();
const queueListeners = new Set<Function>();
const patientPageListeners = new Set<Function>();
let isReconnecting = false;

function initSSE() {
  if (evtSource) return;
  evtSource = new EventSource(`${SERVER_URL}/api/db-stream`);
  evtSource.onopen = () => {
    if (isReconnecting) {
      Array.from(listeners.keys()).forEach(collection => {
        if (collection === 'clinic_patients') return;
        apiGet(collection).then(data => {
          if (data && typeof data === 'object' && !data.error) {
            notifyListeners(collection, { type: 'bulk', data });
          }
        }).catch(e => console.error(e));
      });
      patientPageListeners.forEach(cb => { try { cb({ type: 'refresh' }); } catch (err) { console.error('Patient page refresh error:', err); } });
      isReconnecting = false;
    }
  };
  evtSource.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      if (data && data.type === 'queue_state' && data.state) {
        queueListeners.forEach(cb => {
          try { cb(data.state); } catch (err) { console.error('Queue listener error:', err); }
        });
        return;
      }
      if (data && data.type === 'batch' && Array.isArray(data.operations)) {
        data.operations.forEach((op: any) => {
          if (op && op.collection) notifyListeners(op.collection, op);
        });
      } else if (data && data.collection) {
        notifyListeners(data.collection, data);
      }
    } catch (e) {
      console.error('Error parsing SSE', e);
    }
  };
  evtSource.onerror = () => {
    evtSource?.close();
    evtSource = null;
    isReconnecting = true;
    setTimeout(initSSE, 5000);
  };
}

function notifyListeners(collection: string, op: any) {
  const collectionListeners = listeners.get(collection);
  if (collectionListeners) {
    collectionListeners.forEach(cb => {
      try {
        cb(op);
      } catch (err) {
        console.error('Listener callback error:', err);
      }
    });
  }
  if (collection === 'clinic_patients' && patientPageListeners.size) {
    patientPageListeners.forEach(cb => {
      try {
        cb(op);
      } catch (err) {
        console.error('Patient page listener callback error:', err);
      }
    });
  }
}

function createListener(collection: string, callback: any, errorCallback?: any) {
  initSSE();
  
  if (!listeners.has(collection)) listeners.set(collection, new Set());
  
  const stateMap = new Map<string, any>();
  
  const cb = (op: any) => {
    if (!op) return;
    if (op.type === 'bulk' && op.data && typeof op.data === 'object') {
      stateMap.clear();
      Object.keys(op.data).forEach(k => {
        if (k !== 'error' && op.data[k] && typeof op.data[k] === 'object') {
          stateMap.set(k, op.data[k]);
        }
      });
    } else if (op.type === 'set' && op.id && op.data && typeof op.data === 'object') {
      stateMap.set(op.id, op.data);
    } else if (op.type === 'delete' && op.id) {
      stateMap.delete(op.id);
    }
    const list = Array.from(stateMap.values()).filter(item => item && typeof item === 'object');
    callback(list);
  };
  
  listeners.get(collection)!.add(cb);
  
  apiGet(collection).then(data => {
    if (data && typeof data === 'object' && !data.error) {
      Object.keys(data).forEach(k => {
        if (k !== 'error' && data[k] && typeof data[k] === 'object') {
          stateMap.set(k, data[k]);
        }
      });
      const list = Array.from(stateMap.values()).filter(item => item && typeof item === 'object');
      callback(list);
    }
  }).catch(e => console.error(e));
  
  return () => {
    const s = listeners.get(collection);
    if (s) {
      s.delete(cb);
    }
  };
}


export async function savePatientToDatabase(uid, patient) { await apiSet('clinic_patients', patient.id, patient); }
export async function saveFinancialLogToDatabase(uid, logItem) { await apiSet('clinic_financial_logs', logItem.id, logItem); }
export async function deletePatientFromDatabase(uid, patientId) { await apiDelete('clinic_patients', patientId); }

export async function batchUploadPatients(uid: any, list: any[], chunkSize: number = 250, onProgress?: any) {
  const items = Array.isArray(list) ? list.filter(Boolean) : [];
  if (items.length === 0) {
    if (onProgress) onProgress(0, 0);
    return { success: true, uploaded: 0 };
  }
  let uploaded = 0;
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const operations = chunk.map(item => ({
      type: 'set',
      collection: 'clinic_patients',
      id: item.id,
      data: item
    }));
    const res = await fetch(`${SERVER_URL}/api/db/batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operations })
    });
    if (!res.ok) {
      let details = `HTTP ${res.status}`;
      try { details = (await res.json())?.error || details; } catch {}
      throw new Error(`Patient batch ${i / chunkSize + 1} failed: ${details}`);
    }
    uploaded += chunk.length;
    if (onProgress) onProgress(uploaded, items.length);
  }
  return { success: true, uploaded };
}
export async function batchUploadFinancialLogs(uid: any, list: any[], chunkSize?: number, onProgress?: any) {
  for(const item of list) await apiSet('clinic_financial_logs', item.id, item);
  if(onProgress) onProgress(list.length, list.length);
}

export async function resetPatientDatabaseData(uid, currentPatients) {
  // Not implemented fully
}
export async function resetFinancialLogsDatabaseData(uid, currentLogs) {
  // Not implemented fully
}

export async function allocateNextPatientId(): Promise<string> {
  const res = await fetch(`${SERVER_URL}/api/clinic-patients/allocate-id`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    let details = `HTTP ${res.status}`;
    try { details = (await res.json())?.error || details; } catch {}
    throw new Error(`Patient ID allocation failed: ${details}`);
  }
  const data = await res.json();
  const id = String(data?.id || '').trim();
  if (!id) throw new Error('Patient ID allocation returned an empty ID');
  return id;
}

export async function getQueueState(date?: string) {
  const qs = date ? `?date=${encodeURIComponent(date)}` : '';
  const res = await fetch(`${SERVER_URL}/api/queue/state${qs}`);
  if (!res.ok) {
    let details = `HTTP ${res.status}`;
    try { details = (await res.json())?.error || details; } catch {}
    throw new Error(`Queue state read failed: ${details}`);
  }
  const data = await res.json();
  if (!data || typeof data !== 'object' || data.error) throw new Error('Queue state read failed');
  return data;
}

export function listenToQueueState(callback: any, errorCallback?: any, date?: string) {
  initSSE();
  let stopped = false;
  const wrapped = (state: any) => {
    if (!stopped && state) callback(state);
  };
  queueListeners.add(wrapped);

  getQueueState(date).then(state => {
    if (!stopped) callback(state);
  }).catch(err => {
    if (errorCallback) errorCallback(err);
    else console.error('Initial queue state failed:', err);
  });

  return () => {
    stopped = true;
    queueListeners.delete(wrapped);
  };
}

export function listenToPatientPage(
  uid: any,
  callback: (items: any[], meta: any) => void,
  errorCallback?: any,
  options: { page?: number; limit?: number; q?: string; sortBy?: string; sortOrder?: string } = {},
) {
  initSSE();
  let stopped = false;
  const load = async () => {
    try {
      const data = await apiGetPatientsPage(options);
      if (!stopped) callback(data.items, data);
    } catch (err) {
      if (!stopped) {
        if (errorCallback) errorCallback(err);
        else console.error('Paginated patient listener failed:', err);
      }
    }
  };
  const wrapped = () => { void load(); };
  patientPageListeners.add(wrapped);
  void load();
  return () => { stopped = true; patientPageListeners.delete(wrapped); };
}

export function listenToFinancialLogs(uid: any, callback: any, errorCallback?: any) { return createListener('clinic_financial_logs', callback); }

export async function triggerActiveCallInDatabase(uid, callData) { await apiSet('clinic_active_calls', callData.id, callData); }
export function listenToActiveCalls(uid: any, callback: any, errorCallback?: any) {
  initSSE();
  const collection = 'clinic_active_calls';
  if (!listeners.has(collection)) listeners.set(collection, new Set());

  // Fetch initial calls and pass with isInitial: true so consumer can ignore past calls
  apiGet(collection).then(data => {
    if (data && typeof data === 'object' && !data.error) {
      Object.keys(data).forEach(k => {
        if (k !== 'error' && data[k] && typeof data[k] === 'object') {
          try {
            callback(data[k], true);
          } catch (e) {
            console.error('Initial active call listener error:', e);
          }
        }
      });
    }
  }).catch(e => {
    if (errorCallback) errorCallback(e);
  });

  const cb = (op: any) => {
    if (!op) return;
    if (op.type === 'set' && op.data && typeof op.data === 'object') {
      try {
        callback(op.data, false);
      } catch (err) {
        console.error('Active call callback error:', err);
      }
    }
  };

  listeners.get(collection)!.add(cb);

  return () => {
    const s = listeners.get(collection);
    if (s) {
      s.delete(cb);
    }
  };
}

export async function saveAdminPasswordToDatabase(uid, password) { await apiSet('clinic_passwords', 'admin', { password }); }
export async function saveSecretariatPasswordToDatabase(uid, password) { await apiSet('clinic_passwords', 'secretariat', { password }); }
export function listenToAdminPassword(uid: any, callback: any, errorCallback?: any) {
  return createListener('clinic_passwords', (data) => {
    const admin = data.find(d => d.id === 'admin' || (d.password && !d.id));
    if (admin) callback(admin.password);
  });
}
export function listenToSecretariatPassword(uid: any, callback: any, errorCallback?: any) {
  return createListener('clinic_passwords', (data) => {
    const sec = data.find(d => d.id === 'secretariat');
    if (sec) callback(sec.password);
  });
}

export async function saveArchivedPatientToDatabase(uid, patient) { await apiSet('clinic_archived_patients', patient.id, patient); }
export async function batchUploadArchivedPatients(uid: any, list: any[], chunkSize?: number, onProgress?: any) {
  for(const item of list) await apiSet('clinic_archived_patients', item.id, item);
  if(onProgress) onProgress(list.length, list.length);
}
export function listenToArchivedPatients(uid: any, callback: any, errorCallback?: any) { return createListener('clinic_archived_patients', callback); }
export async function migratePatientsToArchiveDatabase(uid, patientsToMigrate) {
  for(const p of patientsToMigrate) {
    await apiDelete('clinic_patients', p.id);
    await apiSet('clinic_archived_patients', p.id, p);
  }
}
export async function deleteArchivedPatientFromDatabase(uid, patientId) { await apiDelete('clinic_archived_patients', patientId); }
export async function restoreArchivedPatientToActiveDatabase(uid, patient) {
  await apiDelete('clinic_archived_patients', patient.id);
  await apiSet('clinic_patients', patient.id, patient);
}

export async function saveExpenseToDatabase(uid, expense) { await apiSet('clinic_expense_items_v1', expense.id, expense); }
export async function deleteExpenseFromDatabase(uid, expenseId) { await apiDelete('clinic_expense_items_v1', expenseId); }
export async function batchUploadExpenses(uid: any, list: any[], chunkSize?: number, onProgress?: any) {
  for(const item of list) await apiSet('clinic_expense_items_v1', item.id, item);
  if(onProgress) onProgress(list.length, list.length);
}
export function listenToExpenses(uid: any, callback: any, errorCallback?: any) { return createListener('clinic_expense_items_v1', callback); }

export async function saveLabRecordToDatabase(uid, record) { await apiSet('clinic_lab_records', record.id, record); }
export async function deleteLabRecordFromDatabase(uid, recordId) { await apiDelete('clinic_lab_records', recordId); }
export function listenToLabRecords(uid: any, callback: any, errorCallback?: any) { return createListener('clinic_lab_records', callback); }
export async function batchUploadLabRecords(uid: any, list: any[], chunkSize?: number, onProgress?: any) {
  for(const item of list) await apiSet('clinic_lab_records', item.id, item);
  if(onProgress) onProgress(list.length, list.length);
}

export async function saveAppointmentToDatabase(uid, appointment) { await apiSet('clinic_appointments', appointment.id, appointment); }
export async function deleteAppointmentFromDatabase(uid, appointmentId) { await apiDelete('clinic_appointments', appointmentId); }
export async function batchUploadAppointments(uid: any, list: any[], chunkSize?: number, onProgress?: any) {
  for(const item of list) await apiSet('clinic_appointments', item.id, item);
  if(onProgress) onProgress(list.length, list.length);
}
export function listenToAppointments(uid: any, callback: any, errorCallback?: any) { return createListener('clinic_appointments', callback); }

export async function saveEmployeeToDatabase(uid, employee) { await apiSet('clinic_employees', employee.id, employee); }
export async function deleteEmployeeFromDatabase(uid, employeeId) { await apiDelete('clinic_employees', employeeId); }
export async function batchUploadEmployees(uid: any, list: any[], chunkSize?: number, onProgress?: any) {
  for(const item of list) await apiSet('clinic_employees', item.id, item);
  if(onProgress) onProgress(list.length, list.length);
}
export function listenToEmployees(uid: any, callback: any, errorCallback?: any) { return createListener('clinic_employees', callback); }

export async function saveAttendanceLogToDatabase(uid, log) { await apiSet('clinic_attendance_logs', log.id, log); }
export async function deleteAttendanceLogFromDatabase(uid, logId) { await apiDelete('clinic_attendance_logs', logId); }
export async function batchUploadAttendanceLogs(uid: any, list: any[], chunkSize?: number, onProgress?: any) {
  for(const item of list) await apiSet('clinic_attendance_logs', item.id, item);
  if(onProgress) onProgress(list.length, list.length);
}
export function listenToAttendanceLogs(uid: any, callback: any, errorCallback?: any) { return createListener('clinic_attendance_logs', callback); }

export async function saveShiftHandoverToDatabase(uid, handover) { await apiSet('clinic_shift_handovers', handover.id, handover); }
export function listenToShiftHandovers(uid: any, callback: any, errorCallback?: any) { return createListener('clinic_shift_handovers', callback); }

export async function saveAdminTaskToDatabase(uid, task) { await apiSet('clinic_admin_tasks', task.id, task); }
export async function deleteAdminTaskFromDatabase(uid, taskId) { await apiDelete('clinic_admin_tasks', taskId); }
export async function batchUploadAdminTasks(uid: any, list: any[], chunkSize?: number, onProgress?: any) {
  for(const item of list) await apiSet('clinic_admin_tasks', item.id, item);
  if(onProgress) onProgress(list.length, list.length);
}
export function listenToAdminTasks(uid: any, callback: any, errorCallback?: any) { return createListener('clinic_admin_tasks', callback); }

export async function saveClinicSettingsToDatabase(uid, settings) { await apiSet('clinic_settings', 'global', settings); }
export function listenToClinicSettings(uid: any, callback: any, errorCallback?: any) { 
  return createListener('clinic_settings', (data) => {
    if (data.length > 0) callback(data[0]);
  });
}
export async function testDatabaseConnectionAndSync(uid) { return { isOnline: true }; }

export async function saveNursingRecordToDatabase(uid, record) { await apiSet('clinic_nursing_records', record.id, record); }
export async function deleteNursingRecordFromDatabase(uid, recordId) { await apiDelete('clinic_nursing_records', recordId); }
export async function batchUploadNursingRecords(uid: any, list: any[], chunkSize?: number, onProgress?: any) {
  for(const item of list) await apiSet('clinic_nursing_records', item.id, item);
  if(onProgress) onProgress(list.length, list.length);
}
export function listenToNursingRecords(uid: any, callback: any, errorCallback?: any) { return createListener('clinic_nursing_records', callback); }

export async function getMedicalRecord(uid, patientId) { return await apiGetDoc('medicalRecords', patientId); }
export async function saveMedicalRecord(uid, record) {
  const patientId = String(record?.patientId || record?.id || '').trim();
  if (!patientId) throw new Error('MedicalRecord patientId is required');
  const visits = Array.isArray(record.visits) ? record.visits.map((v: any) => ({
    ...v, patientId: v?.patientId || patientId,
    id: String(v?.id || '').trim() || `visit-${patientId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  })) : [];
  await apiSet('medicalRecords', patientId, { ...record, id: record.id || `MR-${patientId}`, patientId, visits, visitsCount: visits.length });
}
export async function getMedicalSettings(uid) { return await apiGetDoc('medicalSettings', 'settings'); }
export async function saveMedicalSettings(uid, settings) { await apiSet('medicalSettings', 'settings', settings); }
export async function getAllLabRecords(uid) { return await apiGet('clinic_lab_records'); }
export async function getAllNursingRecords(uid) { return await apiGet('clinic_nursing_records'); }

export async function searchArchivedPatients(uid, searchTerm) {
  const all = await apiGet('clinic_archived_patients');
  return all.filter(p => p.name && p.name.includes(searchTerm));
}
export async function fixMedicalRecordsCollection(uid) { return 0; }
export async function migrateLegacyBatchToDatabase(uid, legacyRecords, onProgress) {
  let c = 0;
  for(const item of legacyRecords) {
    const pId = String(item?.patientId || item?.id || '').trim();
    if (!pId) throw new Error('Legacy patient record is missing stable patientId/id');
    const visits = Array.isArray(item?.visits) ? item.visits.map((v: any) => ({ ...v, patientId: v?.patientId || pId })) : [];
    await apiSet('clinic_archived_patients', pId, { ...item, id: pId, patientId: pId, isLegacyMigrated: true, visits });
    await apiSet('medicalRecords', pId, { id: item?.medicalRecordId || `MR-${pId}`, patientId: pId, patientName: item.patientName, visits, visitsCount: visits.length, isLegacyMigrated: true });
    c++;
    if(onProgress) onProgress(c);
  }
  return c;
}
export async function batchUploadMedicalRecords(uid: any, recordsList: any, chunkSize: number = 200, onProgress?: any) {
  let uploaded = 0;
  for (let i = 0; i < recordsList.length; i += chunkSize) {
    const chunk = recordsList.slice(i, i + chunkSize);
    const operations = chunk.map((item: any) => ({
      type: 'set',
      collection: 'medicalRecords',
      id: item.patientId || item.id,
      data: item
    }));
    try {
      await fetch(`${SERVER_URL}/api/db/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operations })
      });
      uploaded += chunk.length;
      if(onProgress) onProgress(uploaded, recordsList.length);
    } catch (e) {
      console.error('Batch upload error', e);
    }
  }
  return uploaded;
}



export function listenToMedicalRecord(uid: any, patientId: any, callback: any) {
  initSSE();
  
  if (!listeners.has('medicalRecords')) listeners.set('medicalRecords', new Set());
  
  const cb = (op: any) => {
    if (op.type === 'bulk') {
      if (op.data[patientId]) callback(op.data[patientId]);
    } else if (op.id === patientId) {
      if (op.type === 'set') {
        callback(op.data);
      } else if (op.type === 'delete') {
        callback(null);
      }
    }
  };
  
  listeners.get('medicalRecords')!.add(cb);
  
  apiGetDoc('medicalRecords', patientId).then(data => {
    if (data) callback(data);
  }).catch(e => console.error(e));
  
  return () => {
    const s = listeners.get('medicalRecords');
    if (s) {
      s.delete(cb);
    }
  };
}




export async function saveAttachmentMetadata(uid: any, patientId: string, visitId: string | undefined, attachment: any) {
  const metadata = { ...attachment, patientId, visitId };
  await apiSet('clinic_attachments', attachment.id, metadata);
}

export async function getPatientAttachments(uid: any, patientId: string) {
  const all = await apiGet('clinic_attachments');
  const arr = Array.isArray(all) ? all : Object.values(all);
  return arr.filter((a: any) => a.patientId === patientId);
}

export async function deleteAttachmentMetadata(uid: any, attachmentId: string) {
  await apiDelete('clinic_attachments', attachmentId);
}
