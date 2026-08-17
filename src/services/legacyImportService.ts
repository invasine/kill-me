import Papa from 'papaparse';
import { VisitRecord } from '../types/medical';

interface LegacyImportProgress { done: number; total: number; batchIndex?: number; totalBatches?: number; }

const makeImportJobId = (file: File) => `legacy-${file.name}-${file.size}-${file.lastModified}`.replace(/[^a-zA-Z0-9._-]/g, '_');

const uploadLegacyImportRecords = async (
  records: any[],
  sourceName: string,
  onProgress?: (progress: LegacyImportProgress) => void,
  jobId?: string
): Promise<number> => {
  const batchSize = 100;
  const totalBatches = Math.ceil(records.length / batchSize);
  const effectiveJobId = jobId || `legacy-${sourceName}-${records.length}`.replace(/[^a-zA-Z0-9._-]/g, '_');
  let done = 0;

  for (let i = 0; i < records.length; i += batchSize) {
    const batchIndex = Math.floor(i / batchSize);
    const batch = records.slice(i, i + batchSize);
    const response = await fetch('/api/legacy/import-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ records: batch, sourceName, jobId: effectiveJobId, batchIndex, totalBatches }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.success) {
      const detail = payload?.error || `Import batch failed (${response.status})`;
      throw new Error(`Legacy import failed at batch ${batchIndex + 1}: ${detail}`);
    }
    done += batch.length;
    onProgress?.({ done, total: records.length, batchIndex, totalBatches });
  }
  return done;
};

export const importLegacyDBDirectlyFromCSV = async (file: File, uid: string = 'import', onProgress?: (done: number, total: number) => void): Promise<number> => {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (h) => h.trim(),
      complete: async (results) => {
        try {
          const patientMap = new Map<string, any>();
          const importErrors: Array<{ rowIndex: number; patientId?: string; reason: string }> = [];
          for (const [rowIndex, raw] of (results.data as any[]).entries()) {
            const patientId = String(raw.patient_id || raw.patientId || raw.MR || raw.MRNo || raw.medicalRecordNumber || raw.fileNumber || raw.Patient_ID || raw['رقم الملف'] || raw['رقم المريض'] || '').trim();
            const patientName = String(raw.Patient_Name || raw.patient_name || raw.patientName || raw['اسم المريض'] || raw.name || '').trim();
            const visitId = String(raw.Visit_ID || raw.visit_id || raw.visitId || raw['رقم الزيارة (Visit ID)'] || raw['كود الزيارة'] || '').trim();
            if (!patientId || !patientName || !visitId) {
              importErrors.push({ rowIndex, patientId: patientId || undefined, reason: !patientId ? 'missing_patient_id' : !patientName ? 'missing_patient_name' : 'missing_visit_id' });
              continue;
            }
            if (!patientMap.has(patientId)) patientMap.set(patientId, {
              id: patientId, patientId, patientName, sourceFields: { ...raw }, dob: '', gender: '', phone: '', medicalHistory: '',
              history: { chronicDiseases: [], surgeries: [], familyHistory: [], smoking: null, work: '' }, visits: new Map<string, any>()
            });
            const patient = patientMap.get(patientId);
            patient.sourceFields = { ...(patient.sourceFields || {}), ...raw };
            patient.dob ||= raw.DOB || raw.dob || raw['تاريخ الميلاد'];
            patient.gender ||= raw.Gender || raw.gender || raw['النوع (Gender)'] || raw['النوع'];
            patient.phone ||= raw.Phone || raw.phone || raw['الهاتف'] || raw['رقم الهاتف'];
            patient.medicalHistory ||= raw.Medical_History || raw.medical_history || raw['التاريخ المرضي (Medical History)'] || raw['التاريخ المرضي'];
            const dateRaw = String(raw.Visit_Date || raw.visit_date || raw.date || raw['تاريخ الزيارة'] || raw['التاريخ'] || '').trim();
            let date = '';
            if (dateRaw) { const d = new Date(dateRaw); date = Number.isNaN(d.getTime()) ? dateRaw : d.toISOString(); }
            const existingVisit = patient.visits.get(visitId);
            if (existingVisit) {
              const ignoredKeys = new Set(['Medicine_Name','medicine_name','اسم الدواء','Medicine_Type','medicine_type','نوع الدواء','Dose','dose','الجرعة','Instructions','instructions','التعليمات']);
              const a = Object.fromEntries(Object.entries(existingVisit.sourceFields || {}).filter(([k]) => !ignoredKeys.has(k)));
              const b = Object.fromEntries(Object.entries(raw).filter(([k]) => !ignoredKeys.has(k)));
              if (JSON.stringify(a) !== JSON.stringify(b)) importErrors.push({ rowIndex, patientId, reason: `conflicting_duplicate_visit_${visitId}` });
            }
            if (!patient.visits.has(visitId)) {
              patient.visits.set(visitId, {
                ...raw, sourceFields: { ...raw }, id: visitId, visitId, patientId, date,
                complaints: raw.Complaint || raw.complaint || raw['الشكوى الطبية (Complaint)'] || raw['الشكوى'] ? [String(raw.Complaint || raw.complaint || raw['الشكوى الطبية (Complaint)'] || raw['الشكوى'])] : [],
                diagnoses: raw.Diagnosis || raw.diagnosis || raw['التشخيص (Diagnosis)'] || raw['التشخيص'] ? [String(raw.Diagnosis || raw.diagnosis || raw['التشخيص (Diagnosis)'] || raw['التشخيص'])] : [],
                symptoms: [],
                vitals: { bloodPressure: raw.BP || raw.bp || raw['الضغط'] || '', heartRate: raw.Pulse || raw.pulse || raw['النبض'] || '', respiratoryRate: '', temperature: raw.Temp || raw.temp || raw['الحرارة'] || '', spO2: '', weight: raw.Weight || raw.weight || raw['الوزن'] || '', height: raw.Height || raw.height || raw['الطول'] || '', rbs: raw.RBS || raw.rbs || raw['السكر'] || '' },
                notes: raw.Notes || raw.notes || raw['الملاحظات (Notes)'] || raw['ملاحظات'] || '', prescriptions: [],
                prescriptionText: raw.Prescription_Combined || raw.prescription || raw['الروشتة والأدوية (Prescription)'] || raw['الروشتة'] || ''
              });
            }
            const v = patient.visits.get(visitId);
            v.sourceFields = { ...(v.sourceFields || {}), ...raw };
            const medicine = String(raw.Medicine_Name || raw.medicine_name || raw['اسم الدواء'] || '').trim();
            if (medicine || v.prescriptionText) {
              if (!v.prescriptions.length) v.prescriptions.push({ id: `rx-${patientId}-${visitId}`, date, items: [], notes: v.prescriptionText || '' });
              if (medicine) v.prescriptions[0].items.push({ id: `rx-item-${patientId}-${visitId}-${v.prescriptions[0].items.length + 1}`, drugName: [raw.Medicine_Type || raw.medicine_type || raw['نوع الدواء'], medicine].filter(Boolean).join(' ').trim(), dose: raw.Dose || raw.dose || raw['الجرعة'] || '', duration: '', instructions: raw.Instructions || raw.instructions || raw['التعليمات'] || '' });
            }
          }
          if (importErrors.length) throw new Error(`Legacy CSV import rejected: ${importErrors.length} invalid row(s). No records were uploaded. Details: ${JSON.stringify(importErrors.slice(0, 20))}`);
          const records = Array.from(patientMap.values()).map((p: any) => ({ ...p, visits: Array.from(p.visits.values()), creatorId: uid || 'import' }));
          const count = await uploadLegacyImportRecords(records, file.name, (p) => onProgress?.(p.done, p.total), makeImportJobId(file));
          resolve(count);
        } catch (e) { reject(e); }
      },
      error: reject,
    });
  });
};

export const importLegacyDBFromCSV = (file: File, onProgress?: (done: number, total: number) => void) => importLegacyDBDirectlyFromCSV(file, 'import', onProgress);

export const importLegacyDBDirectlyFromJSON = async (file: File, uid: string = 'import', onProgress?: (done: number, total: number) => void): Promise<number> => {
  const data = JSON.parse(await file.text());
  const rows = Array.isArray(data) ? data : (data.legacyArchiveRecords || data.records || data.patients || data.data || [data]);
  const records: any[] = [];
  const importErrors: Array<{ patientId?: string; rowIndex: number; reason: string }> = [];
  for (const [rowIndex, row] of rows.entries()) {
    if (!row || typeof row !== 'object') continue;
    const patientId = String(row.patientId || row.patient_id || row.mr || row.mrNo || row.fileNumber || row.medicalRecordNumber || row.id || '').trim();
    const patientName = String(row.patientName || row.name || row.patient_name || row.Patient_Name || row['اسم المريض'] || row['الاسم'] || '').trim();
    if (!patientId || !patientName) { importErrors.push({ patientId: patientId || undefined, rowIndex, reason: !patientId ? 'missing_patient_id' : 'missing_patient_name' }); continue; }
    const rawVisits = Array.isArray(row.visits) ? row.visits : [];
    const visits: any[] = [];
    for (const [index, v] of rawVisits.entries()) {
      const sourceVisitId = v?.visitId ?? v?.visit_id ?? v?.visitNo ?? v?.visitNumber ?? v?.consultationId ?? v?.id;
      const visitId = String(sourceVisitId ?? '').trim();
      if (!visitId) { importErrors.push({ patientId, rowIndex, reason: `missing_visit_id_at_index_${index}` }); continue; }
      visits.push({ ...v, id: visitId, visitId, patientId, date: v.date || v.visitDate || v.visit_date || '', complaints: Array.isArray(v.complaints) ? v.complaints : (v.complaint ? [v.complaint] : []), diagnoses: Array.isArray(v.diagnoses) ? v.diagnoses : (v.diagnosis ? [v.diagnosis] : []), prescriptions: Array.isArray(v.prescriptions) ? v.prescriptions : [], prescriptionText: v.prescriptionText || v.prescription || '' });
    }
    records.push({
      ...row, sourceFields: { ...row }, id: patientId, patientId, patientName,
      legacyPatientId: row.legacyPatientId || row.legacy_patient_id || row.mr || row.mrNo || row.fileNumber || patientId,
      dob: row.dob || row.DOB || row['تاريخ الميلاد'] || '', gender: row.gender || row.Gender || row['النوع'] || '', phone: row.phone || row.Phone || row['الهاتف'] || row['الموبايل'] || '',
      medicalHistory: row.medicalHistory || row.medical_history || row['التاريخ المرضي'] || '', activeMedications: Array.isArray(row.activeMedications) ? row.activeMedications : [],
      history: row.history || { chronicDiseases: row.chronicDiseases || row.chronic_diseases || [], surgeries: row.surgeries || [], familyHistory: row.familyHistory || [], smoking: row.smoking ?? null, work: row.work || '' },
      visits, creatorId: uid || 'import'
    });
  }
  if (importErrors.length) throw new Error(`Legacy JSON import rejected: ${importErrors.length} invalid record(s). No records were uploaded. Details: ${JSON.stringify(importErrors.slice(0, 20))}`);
  return uploadLegacyImportRecords(records, file.name, (p) => onProgress?.(p.done, p.total), makeImportJobId(file));
};

export const importLegacyDBFromJSON = (file: File, onProgress?: (done: number, total: number) => void) => importLegacyDBDirectlyFromJSON(file, 'import', onProgress);

export const uploadLegacyRecordsToServer = uploadLegacyImportRecords;

export const getLegacyImportStatus = async (jobId: string) => {
  if (!jobId) throw new Error('jobId is required');
  const res = await fetch(`/api/legacy/import-status/${encodeURIComponent(jobId)}`);
  if (!res.ok) throw new Error(`Legacy import status failed (HTTP ${res.status})`);
  return res.json();
};
