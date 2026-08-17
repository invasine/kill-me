// @ts-nocheck
import React, { useState, useEffect, useMemo } from 'react';
import { X, FileText, Printer, Save, Plus, Trash2, Pencil, Settings, DownloadCloud, CloudUpload, Search, Calendar, User, Activity, CheckCircle, AlertCircle, RefreshCw, HeartPulse, Droplet, Heart, Wind, Stethoscope, Briefcase, Flame, Pill, Scissors, Ban, ShieldAlert, CircleDashed } from 'lucide-react';
import { MedicalRecord, MedicalSettings, SymptomCategory, EgyptianDrug } from '../types/medical';
import { Patient } from '../types';
import { getPatientMedicalRecord as getMedicalRecord, savePatientMedicalRecord as saveMedicalRecord } from '../services/visitService';
import { getMedicalSettings, saveMedicalSettings } from '../dbService';
import { parseDoseShortcode, getDrugForm, getSuggestedDoses, getDrugFormIcon } from '../utils/medicalUtils';
import { searchDrugs, importDrugsFromCSV, importDrugsFromJSON, saveCustomDrug, recordDrugUsage, recordDrugDosage, getDrugDosages, preloadDrugs } from '../services/drugDb';
import { getLegacyVisits } from '../services/legacyDb';
import { AutocompleteTags } from './AutocompleteTags';
import { LAB_TESTS_REFERENCE } from './labTestsData';
import { InvestigationsBuilder } from './InvestigationsBuilder';
import { getLocalDateString } from '../utils';
import { printHtmlContent } from '../utils/printUtils';
import { printPrescriptionWithEngine } from '../utils/prescriptionPrintEngine';
import { PrescriptionCalibrationModal } from './PrescriptionCalibrationModal';

interface MedicalPortalProps {
  uid: string;
  patients: Patient[];
  selectedDate: string;
  onClose: () => void;
}

const DEFAULT_SYMPTOMS: SymptomCategory[] = [
  {
    category: 'الرأس والعنق (Head & Neck)',
    symptoms: [
      { name: 'صداع (Headache)', present: null },
      { name: 'دوخة (Dizziness)', present: null },
      { name: 'زغللة بالعين (Blurred Vision)', present: null },
    ]
  },
  {
    category: 'الصدر (Chest)',
    symptoms: [
      { name: 'كحة (Cough)', present: null },
      { name: 'ضيق تنفس (Dyspnea)', present: null },
      { name: 'ألم بالصدر (Chest Pain)', present: null },
    ]
  },
  {
    category: 'القلب والأوعية الدموية (Cardiovascular)',
    symptoms: [
      { name: 'خفقان (Palpitations)', present: null },
      { name: 'تورم بالقدمين (Lower Limb Edema)', present: null },
    ]
  },
  {
    category: 'البطن والجهاز الهضمي (Abdomen & GI)',
    symptoms: [
      { name: 'ألم بالبطن (Abdominal Pain)', present: null },
      { name: 'غثيان وقيء (Nausea & Vomiting)', present: null },
      { name: 'إسهال (Diarrhea)', present: null },
      { name: 'إمساك (Constipation)', present: null },
    ]
  }
];

const printPrescriptionHtml = (patient: Patient | undefined, currentPrescription: any) => {
  if (!currentPrescription || !currentPrescription.items || currentPrescription.items.length === 0) return;

  printPrescriptionWithEngine({
    patient: {
      name: patient?.name || '',
      age: patient?.age ? String(patient.age) : '',
      gender: patient?.gender
    },
    items: currentPrescription.items || [],
    requestedLabs: currentPrescription.requestedLabs || [],
    requestedScans: currentPrescription.requestedScans || [],
    notes: currentPrescription.notes || '',
    onWarning: (msg) => alert(`⚠️ ${msg}`)
  });
};

export const MedicalPortal: React.FC<MedicalPortalProps> = ({ uid, patients, selectedDate, onClose }) => {
  const targetDateStr = selectedDate || getLocalDateString(new Date());
  
  const [filterMode, setFilterMode] = useState<'today' | 'all'>('today');
  const [searchQuery, setSearchQuery] = useState('');
  
  const currentExamPatient = useMemo(() => {
    return patients.find(p => p.status === 'فى غرفة الكشف');
  }, [patients]);
  
  const [activePatientId, setActivePatientId] = useState<string | null>(currentExamPatient?.id || null);

  useEffect(() => {
    if (currentExamPatient && !activePatientId) {
      setActivePatientId(currentExamPatient.id);
    }
  }, [currentExamPatient, activePatientId]);

  const filteredPatients = useMemo(() => {
    let list = patients;
    if (filterMode === 'today') {
      list = list.filter(p => getLocalDateString(p.registrationTime) === targetDateStr);
    }
    if (searchQuery) {
      list = list.filter(p => p.name.includes(searchQuery) || p.phone?.includes(searchQuery));
    }
    return list;
  }, [patients, filterMode, targetDateStr, searchQuery]);

  const activePatient = patients.find(p => p.id === activePatientId);

  return (
    <div className="flex h-full bg-slate-50 border border-slate-300 rounded-lg overflow-hidden" dir="rtl">
      {/* Sidebar: Patient List */}
      <div className="w-80 bg-white border-l border-slate-200 flex flex-col shrink-0 z-10 shadow-sm">
        <div className="p-4 bg-slate-100 border-b border-slate-200 shrink-0">
          <h2 className="font-black text-indigo-950 flex items-center gap-2 mb-4">
            <Activity className="w-5 h-5 text-indigo-600" /> البوابة الطبية
          </h2>
          <div className="flex bg-white rounded-lg p-1 border border-slate-200 mb-3 shadow-3xs">
            <button 
              onClick={() => setFilterMode('today')}
              className={`flex-1 text-[11px] font-bold py-1.5 rounded-md transition ${filterMode === 'today' ? 'bg-indigo-50 text-indigo-700 shadow-3xs' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              مرضى اليوم
            </button>
            <button 
              onClick={() => setFilterMode('all')}
              className={`flex-1 text-[11px] font-bold py-1.5 rounded-md transition ${filterMode === 'all' ? 'bg-indigo-50 text-indigo-700 shadow-3xs' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              كل المرضى
            </button>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 absolute right-3 top-2.5 text-slate-400" />
            <input 
              type="text" 
              className="w-full bg-white border border-slate-300 rounded-lg pr-9 pl-3 py-2 text-xs font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
              placeholder="بحث بالاسم أو رقم الموبايل..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
          {currentExamPatient && (
            <div className="mb-4">
              <div className="text-[10px] font-black text-emerald-600 px-2 mb-1 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                في غرفة الكشف حالياً
              </div>
              <PatientListItem 
                patient={currentExamPatient} 
                isActive={activePatientId === currentExamPatient.id}
                onClick={() => setActivePatientId(currentExamPatient.id)}
              />
            </div>
          )}
          
          <div className="text-[10px] font-bold text-slate-400 px-2 mb-1 mt-2">القائمة ({filteredPatients.length})</div>
          {filteredPatients.map(p => {
            if (p.id === currentExamPatient?.id) return null; // Already shown above
            return (
              <PatientListItem 
                key={p.id}
                patient={p} 
                isActive={activePatientId === p.id}
                onClick={() => setActivePatientId(p.id)}
              />
            );
          })}
          {filteredPatients.length === 0 && (
            <div className="text-center text-slate-400 text-xs py-8">لا يوجد مرضى مطابقين</div>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50 relative">
        {activePatient ? (
          <MedicalRecordEditor 
            key={activePatient.id}
            uid={uid} 
            patient={activePatient} 
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
            <User className="w-16 h-16 mb-4 text-slate-300" />
            <p className="font-bold text-lg">الرجاء اختيار مريض من القائمة</p>
          </div>
        )}
      </div>
    </div>
  );
};

const PatientListItem: React.FC<{ patient: Patient, isActive: boolean, onClick: () => void }> = ({ patient, isActive, onClick }) => {
  return (
    <div 
      onClick={onClick}
      className={`p-3 rounded-lg cursor-pointer transition border ${isActive ? 'bg-indigo-50 border-indigo-200 shadow-3xs' : 'bg-white border-slate-100 hover:border-slate-300 hover:bg-slate-50'}`}
    >
      <div className="flex justify-between items-start mb-1">
        <span className={`font-bold text-sm ${isActive ? 'text-indigo-900' : 'text-slate-700'}`}>{patient.name}</span>
        {patient.status === 'فى غرفة الكشف' && <span className="bg-emerald-100 text-emerald-800 text-[9px] font-bold px-1.5 py-0.5 rounded">بالداخل</span>}
        {patient.status === 'بالانتظار' && <span className="bg-amber-100 text-amber-800 text-[9px] font-bold px-1.5 py-0.5 rounded">انتظار</span>}
      </div>
      <div className="flex justify-between items-center text-[10px] text-slate-500">
        <span className="font-mono">{patient.phone || 'لا يوجد رقم'}</span>
        <span>{patient.age ? `${patient.age} سنة` : ''}</span>
      </div>
    </div>
  );
};

// Medical Record Editor Component
const MedicalRecordEditor: React.FC<{ uid: string, patient: Patient }> = ({ uid, patient }) => {
  const patientName = (patient?.name || '').trim();
  const stablePatientId = patientName ? patientName.replace(/\//g, '-') : `P-${patient?.id || 'unknown'}`;
  const [record, setRecord] = useState<MedicalRecord>({
    id: `MR-${stablePatientId}`,
    patientId: stablePatientId,
    date: new Date().toISOString(),
    complaints: [],
    symptoms: JSON.parse(JSON.stringify(DEFAULT_SYMPTOMS)),
    diagnoses: [],
    currentMedications: [],
    vitals: { bloodPressure: '', heartRate: '', respiratoryRate: '', temperature: '', spO2: '', weight: '', rbs: '' },
    prescriptions: [],
    creatorId: uid,
    history: { chronicDiseases: [], surgeries: [], familyHistory: [], smoking: null, work: '' }
  });

  const [settings, setSettings] = useState<MedicalSettings>({
    savedComplaints: [], savedDiagnoses: [], savedInstructions: [], savedDrugs: [],
    savedWorkProfessions: [],
    prescriptionTemplates: [],
    printSettings: { headerText: '', footerText: '', showPatientDetails: true, showDate: true, templateType: 'blank', marginTop: 40, marginBottom: 40, marginLeft: 50, marginRight: 50, patientTopMargin: 0, patientBottomMargin: 15, rxTopMargin: 0, rxBottomMargin: 20, itemsSpacing: 18, fontSizeDrugName: 17, fontSizeDrugDose: 14, hideRx: false, hidePatientInfo: false }
  });

  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'record' | 'prescription' | 'investigations' | 'history' | 'settings'>('record');
  
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error' | 'local_saving' | 'local_saved'>('idle');
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const saveTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const isInitialMount = React.useRef(true);
  const latestRecord = React.useRef(record);
  const latestSettings = React.useRef(settings);
  const hasUnsavedChanges = React.useRef(false);

  useEffect(() => {
    latestRecord.current = record;
    latestSettings.current = settings;
  }, [record, settings]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges.current) {
        e.preventDefault();
        e.returnValue = 'لديك تغييرات لم يتم حفظها!';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      
      // Auto-save to cloud on unmount to ensure legacy visits and draft are not lost
      if (hasUnsavedChanges.current) {
         saveMedicalRecord(uid, { ...latestRecord.current, lastModified: new Date().toISOString() }).catch(e => console.error(e));
         saveMedicalSettings(uid, latestSettings.current).catch(e => console.error(e));
      }
    };
  }, [uid]);

  // Innovative Auto-save Engine - INSTANT LOCAL + DEBOUNCED CLOUD
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    
    // 1. Instant local backup (Zero Data Loss Guarantee for every keystroke on this device)
    try {
      localStorage.setItem(`clinic_backup_mr_${stablePatientId}`, JSON.stringify({ record, settings, timestamp: new Date().toISOString() }));
    } catch(e) {}
    
    hasUnsavedChanges.current = true;
    setSaveStatus('saving');
    
    // 2. Debounced Cloud Sync (5 seconds after user stops typing)
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(async () => {
      try {
        await saveMedicalRecord(uid, { ...record, lastModified: new Date().toISOString() });
        await saveMedicalSettings(uid, settings);
        
        hasUnsavedChanges.current = false;
        setSaveStatus('saved');
        setLastSaved(new Date());
      } catch (err) {
        console.error('Failed to auto-save to cloud:', err);
        setSaveStatus('error');
      }
    }, 5000);
    
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [record, settings, uid, stablePatientId]);

  // Load Data
  useEffect(() => {
    preloadDrugs(); // Preload drugs instantly so search is perfectly synchronous
    async function load() {
      setIsLoading(true);
      try {
        let savedRecord = null;
        let savedSettings = null;
        let legacyVisits = [];
        try {
          // Add a timeout to prevent hanging forever
          // Fallback to fetch old patient.id just in case
          const oldRecordPromise = getMedicalRecord(uid, patient.id).catch(() => null);
          const fetchPromise = Promise.all([
            getMedicalRecord(uid, stablePatientId),
            getMedicalSettings(uid),
            getLegacyVisits(patient.name).catch(() => []),
            oldRecordPromise
          ]);
          fetchPromise.catch(() => {}); // prevent unhandled rejection if timeout wins
          
          const timeoutPromise = new Promise((resolve, reject) => {
            setTimeout(() => reject(new Error("Cloud fetch timeout")), 5000);
          });
          
          const results = await Promise.race([fetchPromise, timeoutPromise]) as any;
          savedRecord = results[0] || results[3]; // Use old record if stable not found but old exists
          if (savedRecord && savedRecord.patientId !== stablePatientId) {
             // Migrate it to stable ID
             savedRecord.patientId = stablePatientId;
             savedRecord.id = `MR-${stablePatientId}`;
          }
          savedSettings = results[1];
          legacyVisits = results[2];
        } catch(e) {
          console.warn("Failed to fetch from cloud, will try local backup", e);
        }

        let finalRecord = savedRecord;
        let finalSettings = savedSettings;
        
        // Check for un-synced local backup
        try {
          const localBackupStr = localStorage.getItem(`clinic_backup_mr_${stablePatientId}`);
          if (localBackupStr) {
            const localBackup = JSON.parse(localBackupStr);
            let cloudDate = savedRecord ? new Date(savedRecord.lastModified || savedRecord.date).getTime() : 0;
            if (isNaN(cloudDate)) cloudDate = 0;
            const localDate = new Date(localBackup.timestamp).getTime();
            if (localDate >= cloudDate) { // If local is newer or equal
              console.log("Recovering from local backup", { localDate, cloudDate });
              finalRecord = localBackup.record;
              if (localBackup.settings) finalSettings = localBackup.settings;
            }
          }
        } catch(e) {}

if (finalRecord) {
           let recordUpdated = false;
           
           if (legacyVisits && legacyVisits.length > 0) {
              const existingVisitIds = new Set((finalRecord.visits || []).map((v: any) => v.id));
              const newVisits = legacyVisits.filter((v: any) => !existingVisitIds.has(v.id));
              if (newVisits.length > 0) {
                 finalRecord.visits = [...(finalRecord.visits || []), ...newVisits];
                 recordUpdated = true;
              }
           }
           
           setRecord({ ...record, ...finalRecord, complaints: finalRecord.complaints || [], symptoms: finalRecord.symptoms || JSON.parse(JSON.stringify(DEFAULT_SYMPTOMS)), diagnoses: finalRecord.diagnoses || [], currentMedications: finalRecord.currentMedications || [], vitals: finalRecord.vitals || { bloodPressure: "", heartRate: "", respiratoryRate: "", temperature: "", spO2: "", weight: "", rbs: "" }, prescriptions: finalRecord.prescriptions || [] });
           
           if (recordUpdated) {
             try {
                const recordToSave = { ...finalRecord, creatorId: uid, lastModified: new Date().toISOString() };
                await saveMedicalRecord(uid, recordToSave);
             } catch(err) {
                console.error("Auto-sync legacy visits failed:", err);
             }
           }
        } else {
          // reset to default if no record exists for this patient
          let initialVisits = legacyVisits || [];
          const defaultRecord = {
            id: `MR-${stablePatientId}`,
            patientId: stablePatientId,
            date: new Date().toISOString(),
            complaints: [],
            symptoms: JSON.parse(JSON.stringify(DEFAULT_SYMPTOMS)),
            diagnoses: [],
            currentMedications: [],
            vitals: { bloodPressure: '', heartRate: '', respiratoryRate: '', temperature: '', spO2: '', weight: '', rbs: '' },
            prescriptions: [],
            creatorId: uid,
            visits: initialVisits
          };
          setRecord(defaultRecord);
          if (initialVisits.length > 0) {
             try {
                await saveMedicalRecord(uid, { ...defaultRecord, lastModified: new Date().toISOString() });
             } catch(err) {
                console.error("Auto-sync legacy visits on new record failed:", err);
             }
          }
        }
        if (finalSettings) {
          if (!finalSettings.savedWorkProfessions) finalSettings.savedWorkProfessions = [];
          setSettings({ ...settings, ...finalSettings, savedComplaints: finalSettings.savedComplaints || [], savedDiagnoses: finalSettings.savedDiagnoses || [], savedInstructions: finalSettings.savedInstructions || [], savedDrugs: finalSettings.savedDrugs || [], savedWorkProfessions: finalSettings.savedWorkProfessions || [] });
        }
      } catch (e) {
        console.error("Error loading medical data", e);
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, [uid, stablePatientId]);


  const endVisit = async () => {
    if (!window.confirm("هل أنت متأكد من إنهاء هذه الزيارة وحفظها في السجل؟ ستتم تصفية الشاشة لزيارة جديدة.")) return;
    const currentVisit = {
      id: Date.now().toString(),
      date: new Date().toISOString(), // Always record the visit at the time it is ended
      complaints: record.complaints,
      symptoms: record.symptoms,
      diagnoses: record.diagnoses,
      vitals: record.vitals,
      prescriptions: record.prescriptions,
      currentMedications: record.currentMedications
    };
    
    const updatedRecord = {
      ...record,
      visits: [...(record.visits || []), currentVisit],
      complaints: [],
      symptoms: JSON.parse(JSON.stringify(DEFAULT_SYMPTOMS)),
      diagnoses: [],
      currentMedications: [],
      vitals: { bloodPressure: '', heartRate: '', respiratoryRate: '', temperature: '', spO2: '', weight: '', rbs: '' },
      prescriptions: [],
      date: new Date().toISOString(),
      lastModified: new Date().toISOString()
    };
    
    setRecord(updatedRecord);
    hasUnsavedChanges.current = true;
    setActiveTab('record');
    
    // Immediately save to db
    try {
      setSaveStatus('saving');
      await saveMedicalRecord(uid, updatedRecord);
      hasUnsavedChanges.current = false;
      setSaveStatus('saved');
      setLastSaved(new Date());
    } catch (e) {
      console.error('Failed to auto-save to cloud:', e);
      setSaveStatus('error');
    }
  };

  
  const handleTabChange = (newTab: 'record' | 'prescription' | 'investigations' | 'history' | 'settings') => {
    // Only local save is needed between tabs, which is already handled by the instant useEffect
    setActiveTab(newTab);
  };

  const handleSave = async () => {
    try {
      setSaveStatus('saving');
      const recordToSave = { ...latestRecord.current, lastModified: new Date().toISOString() };
      await saveMedicalRecord(uid, recordToSave);
      setRecord(recordToSave);
      localStorage.removeItem(`clinic_backup_mr_${stablePatientId}`);
      await saveMedicalSettings(uid, latestSettings.current);
      hasUnsavedChanges.current = false;
      setSaveStatus('saved');
      setLastSaved(new Date());
    } catch (e) {
      console.error(e);
      setSaveStatus('error');
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      let count = 0;
      if (file.name.endsWith('.json')) {
        count = await importDrugsFromJSON(file);
      } else {
        count = await importDrugsFromCSV(file);
      }
      alert(`تم استيراد ${count} دواء بنجاح وتسجيله محلياً.`);
    } catch (err) {
      alert('خطأ في استيراد الأدوية.');
    }
    e.target.value = '';
  };

  if (isLoading) return <div className="flex-1 flex justify-center items-center">جاري التحميل...</div>;

  return (
    <div className="flex flex-col h-full bg-white relative">
      {/* Header Tabs */}
      <div className="bg-white border-b border-slate-200 px-4 pt-3 flex items-end gap-1 shrink-0 z-10 shadow-3xs relative">
        <div className="absolute right-4 top-3 text-sm font-black text-indigo-900 flex items-center gap-2">
          <User className="w-4 h-4 text-indigo-500" /> {patient.name}
        </div>
        <div className="absolute left-4 top-2 text-sm font-black flex items-center gap-2">
          <button onClick={onClose} className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg transition border border-slate-200">
            <X className="w-4 h-4" /> خروج للعيادة
          </button>
        </div>
        <div className="mr-64 flex gap-1">
          <button 
            onClick={() => handleTabChange('record')} 
            className={`px-5 py-2.5 text-sm font-bold rounded-t-lg transition ${activeTab === 'record' ? 'bg-indigo-50 text-indigo-700 border-t border-x border-slate-200' : 'bg-transparent text-slate-500 hover:bg-slate-50'}`}
          >
            الفحص السريري والتاريخ الطبي
          </button>
          <button 
            onClick={() => handleTabChange('prescription')} 
            className={`px-5 py-2.5 text-sm font-bold rounded-t-lg transition ${activeTab === 'prescription' ? 'bg-indigo-50 text-indigo-700 border-t border-x border-slate-200' : 'bg-transparent text-slate-500 hover:bg-slate-50'}`}
          >
            الروشتة (الوصفة الطبية)
          </button>
                              <button 
            onClick={() => handleTabChange('investigations')} 
            className={`px-5 py-2.5 text-sm font-bold rounded-t-lg transition ${activeTab === 'investigations' ? 'bg-indigo-50 text-indigo-700 border-t border-x border-slate-200' : 'bg-transparent text-slate-500 hover:bg-slate-50'}`}
          >
            التحاليل والأشعات
          </button>
          <button 
            onClick={() => handleTabChange('history')}
            className={`px-5 py-2.5 text-sm font-bold rounded-t-lg transition ${activeTab === 'history' ? 'bg-indigo-50 text-indigo-700 border-t border-x border-slate-200' : 'bg-transparent text-slate-500 hover:bg-slate-50'}`}
          >
            سجل الزيارات
          </button>
          <button 
            onClick={() => handleTabChange('settings')} 
            className={`px-4 py-2.5 text-sm font-bold rounded-t-lg transition flex items-center gap-1 ${activeTab === 'settings' ? 'bg-indigo-50 text-indigo-700 border-t border-x border-slate-200' : 'bg-transparent text-slate-500 hover:bg-slate-50'}`}
          >
            <Settings className="w-4 h-4" /> الإعدادات
          </button>
        </div>
        <div className="mr-auto mb-2 flex items-center gap-2">
          {saveStatus === 'saving' && (
            <span className="text-xs font-bold text-blue-700 flex items-center gap-1.5 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-200 shadow-3xs" title="جاري الرفع للسحابة">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> 
              جاري الرفع للسحابة...
            </span>
          )}
          {saveStatus === 'local_saving' && (
            <span className="text-xs font-bold text-amber-700 flex items-center gap-1.5 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200 shadow-3xs" title="يتم حفظ كل حرف تكتبه محلياً على جهازك فوراً">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> 
              جاري الحفظ محلياً... 💻
            </span>
          )}
          {saveStatus === 'local_saved' && (
            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200 shadow-3xs" title="تم الحفظ التلقائي محلياً بنجاح. لن يرفع للسحابة إلا بطلبك.">
              <CheckCircle className="w-3.5 h-3.5" /> 
              تم الحفظ محلياً بنجاح 💻
            </span>
          )}
          {saveStatus === 'saved' && (
            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200 shadow-3xs">
              <CheckCircle className="w-3.5 h-3.5" /> 
              <span>متزامن سحابياً {lastSaved && <span className="opacity-75 font-mono text-[10px]">({lastSaved.toLocaleTimeString('ar-EG', {hour: '2-digit', minute:'2-digit'})})</span>}</span>
            </span>
          )}
          {saveStatus === 'error' && (
            <button onClick={handleSave} className="text-xs font-bold text-white flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 px-3 py-1.5 rounded-lg shadow-3xs transition">
              <AlertCircle className="w-3.5 h-3.5" /> خطأ! انقر لإعادة المحاولة
            </button>
          )}
          {(saveStatus === 'idle' || saveStatus === 'saved' || saveStatus === 'local_saved' || saveStatus === 'local_saving') && (
            <button onClick={endVisit} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 px-3 text-xs rounded-lg shadow-3xs flex items-center gap-1.5 transition">
              <CheckCircle className="w-3.5 h-3.5" /> إنهاء الزيارة (ورفع سحابي)
            </button>
          )}

        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50 custom-scrollbar">
        
        <div className={`space-y-6 max-w-5xl mx-auto ${activeTab === 'record' ? 'block' : 'hidden'}`}>
          <div className="space-y-6 max-w-5xl mx-auto">
            <PatientHistorySection 
              history={record.history || { chronicDiseases: [], surgeries: [], familyHistory: [], smoking: null, work: '' }}
              onChange={(h) => setRecord({ ...record, history: h })}
              settings={settings}
              onSettingsChange={setSettings}
            />
            {/* Complaints & Vitals */}
            <div className="flex flex-col gap-4">
              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                <AutocompleteTags 
                  label="الشكوى الرئيسية (Complaints)"
                  placeholder="اكتب الشكوى واضغط Enter..."
                  items={record.complaints}
                  onChange={(items) => setRecord({...record, complaints: items})}
                  suggestions={settings.savedComplaints}
                  onAddSuggestion={(item) => setSettings({...settings, savedComplaints: [...settings.savedComplaints, item]})}
                />
              </div>
              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                <h3 className="font-bold text-indigo-900 mb-3 border-b border-slate-100 pb-2">العلامات الحيوية (Vitals)</h3>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-bold text-slate-600">
                  <div>
                    <label className="block mb-1 text-slate-500">الضغط BP (mmHg)</label>
                    <input type="text" className="w-full border border-slate-300 bg-slate-50 focus:bg-white rounded p-1.5" value={record.vitals.bloodPressure} onChange={e=>setRecord({...record, vitals: {...record.vitals, bloodPressure: e.target.value}})} />
                  </div>
                  <div>
                    <label className="block mb-1 text-slate-500">النبض HR (bpm)</label>
                    <input type="text" className="w-full border border-slate-300 bg-slate-50 focus:bg-white rounded p-1.5" value={record.vitals.heartRate} onChange={e=>setRecord({...record, vitals: {...record.vitals, heartRate: e.target.value}})} />
                  </div>
                  <div>
                    <label className="block mb-1 text-slate-500">الحرارة Temp (°C)</label>
                    <input type="text" className="w-full border border-slate-300 bg-slate-50 focus:bg-white rounded p-1.5" value={record.vitals.temperature} onChange={e=>setRecord({...record, vitals: {...record.vitals, temperature: e.target.value}})} />
                  </div>
                  <div>
                    <label className="block mb-1 text-slate-500">السكر RBS</label>
                    <input type="text" className="w-full border border-slate-300 bg-slate-50 focus:bg-white rounded p-1.5" value={record.vitals.rbs} onChange={e=>setRecord({...record, vitals: {...record.vitals, rbs: e.target.value}})} />
                  </div>
                </div>
              </div>
            </div>

            {/* Diagnosis and Current Medications */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                <AutocompleteTags 
                  label="التشخيص (Diagnosis)"
                  placeholder="اكتب التشخيص واضغط Enter..."
                  items={record.diagnoses}
                  onChange={(items) => setRecord({...record, diagnoses: items})}
                  suggestions={settings.savedDiagnoses}
                  onAddSuggestion={(item) => setSettings({...settings, savedDiagnoses: [...settings.savedDiagnoses, item]})}
                />
              </div>
              
              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                <AutocompleteTags 
                  label="الأدوية الحالية (Current Medications)"
                  placeholder="اكتب الدواء واضغط Enter..."
                  items={record.currentMedications}
                  onChange={(items) => setRecord({...record, currentMedications: items})}
                  suggestions={settings.savedDrugs}
                  onAddSuggestion={(item) => setSettings({...settings, savedDrugs: [...settings.savedDrugs, item]})}
                />
              </div>
            </div>

            {/* Symptoms Checklist */}
            <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
              <h3 className="font-bold text-indigo-900 mb-4 border-b border-slate-100 pb-2">تفصيل الأعراض (Systematic Review)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {record.symptoms.map((cat, cIdx) => (
                  <div key={cat.category} className="bg-slate-50/50 p-3 rounded-lg border border-slate-100">
                    <h4 className="font-bold text-slate-800 text-xs mb-3">{cat.category}</h4>
                    <div className="space-y-2">
                      {cat.symptoms.map((sym, sIdx) => (
                        <div key={sym.name} className="flex items-center justify-between text-[11px] font-bold text-slate-600 bg-white p-1.5 rounded border border-slate-200">
                          <span className="truncate ml-2">{sym.name}</span>
                          <div className="flex gap-1 shrink-0">
                                                       <button onClick={() => {
                              const newSymptoms = [...(record.symptoms || [])];
                              newSymptoms[cIdx].symptoms[sIdx].present = sym.present === true ? null : true;
                              setRecord({...record, symptoms: newSymptoms});
                            }} className={`w-5 h-5 rounded flex items-center justify-center transition ${sym.present === true ? 'bg-indigo-500 text-white' : 'bg-slate-100 hover:bg-indigo-100 text-indigo-600/30'}`}>✓</button>
                            <button onClick={() => {
                              const newSymptoms = [...(record.symptoms || [])];
                              newSymptoms[cIdx].symptoms[sIdx].present = sym.present === false ? null : false;
                              setRecord({...record, symptoms: newSymptoms});
                            }} className={`w-5 h-5 rounded flex items-center justify-center transition ${sym.present === false ? 'bg-rose-500 text-white' : 'bg-slate-100 hover:bg-rose-100 text-rose-600/30'}`}>✗</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className={`h-full ${activeTab === 'prescription' ? 'block' : 'hidden'}`}>
           <PrescriptionBuilder patient={patient} record={record} setRecord={setRecord} settings={settings} setSettings={setSettings} />
        </div>

                <div className={`h-full ${activeTab === 'investigations' ? 'block' : 'hidden'}`}>
           <InvestigationsBuilder record={record} setRecord={setRecord} settings={settings} />
        </div>

        <div className={`max-w-4xl mx-auto space-y-6 ${activeTab === 'history' ? 'block' : 'hidden'}`}>
          <div className="flex items-center justify-between border-b border-slate-200 pb-4 mt-6">
            <h3 className="text-xl font-black text-indigo-900 flex items-center gap-2">
              سجل الزيارات السابقة
            </h3>
            <div className="text-sm font-bold text-slate-500">
              إجمالي الزيارات: {(record.visits || []).length}
            </div>
          </div>
          
          {(!record.visits || record.visits.length === 0) ? (
            <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 text-center text-slate-400 font-bold">
              لا توجد زيارات سابقة مسجلة لهذا المريض
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-20">
              {[...(record.visits || [])].reverse().map(visit => (
                <div key={visit.id} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 hover:border-indigo-300 transition-all">
                  <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-3">
                    <div className="font-bold text-lg text-indigo-900 flex items-center gap-2">
                      <span>{new Date(visit.date).toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                      {visit.id.startsWith('legacy-') && (
                        <span className="bg-indigo-100 text-indigo-800 text-xs px-2 py-0.5 rounded-full font-mono mr-2 border border-indigo-200 flex items-center gap-1 shadow-sm">
                          <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse"></span>
                          أرشيف سابق ({visit.id.replace('legacy-', '')})
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {((visit.complaints && visit.complaints.length > 0) || (visit.notes && visit.notes.trim() !== '')) && (
                      <div>
                        <h4 className="text-xs font-black text-slate-400 uppercase tracking-wide mb-2">الشكوى والملاحظات</h4>
                        <div className="text-slate-700 text-sm">
                           {visit.complaints && visit.complaints.length > 0 && <div className="font-bold text-rose-700 mb-1">{visit.complaints.join('، ')}</div>}
                           {visit.notes && <div className="text-slate-600 whitespace-pre-wrap">{visit.notes}</div>}
                        </div>
                      </div>
                    )}
                    
                    {visit.diagnoses && visit.diagnoses.length > 0 && (
                      <div>
                        <h4 className="text-xs font-black text-slate-400 uppercase tracking-wide mb-2">التشخيص</h4>
                        <div className="flex flex-wrap gap-1.5">
                          {visit.diagnoses.map((d: string, i: number) => (
                            <span key={i} className="bg-indigo-50 text-indigo-700 px-2 py-1 rounded text-xs font-bold border border-indigo-100">{d}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {visit.vitals && Object.values(visit.vitals).some(v => v) && (
                      <div className="col-span-full">
                        <h4 className="text-xs font-black text-slate-400 uppercase tracking-wide mb-2">العلامات الحيوية</h4>
                        <div className="flex flex-wrap gap-3">
                          {visit.vitals.bloodPressure && <span className="bg-slate-50 border border-slate-100 text-slate-700 text-xs font-bold px-2 py-1 rounded-md">ضغط الدم: {visit.vitals.bloodPressure}</span>}
                          {visit.vitals.heartRate && <span className="bg-slate-50 border border-slate-100 text-slate-700 text-xs font-bold px-2 py-1 rounded-md">نبض: {visit.vitals.heartRate}</span>}
                          {visit.vitals.temperature && <span className="bg-slate-50 border border-slate-100 text-slate-700 text-xs font-bold px-2 py-1 rounded-md">حرارة: {visit.vitals.temperature}</span>}
                          {visit.vitals.weight && <span className="bg-slate-50 border border-slate-100 text-slate-700 text-xs font-bold px-2 py-1 rounded-md">وزن: {visit.vitals.weight}</span>}
                        </div>
                      </div>
                    )}
                    
                    {visit.prescriptions && visit.prescriptions.length > 0 && (
                      <div className="col-span-full mt-2">
                        <h4 className="text-xs font-black text-slate-400 uppercase tracking-wide mb-2">الروشتة (الأدوية الموصوفة)</h4>
                        <div className="bg-teal-50/50 p-3 rounded-lg border border-teal-100">
                          {visit.prescriptions.map((rx: any, idx: number) => (
                            <div key={rx.id || idx} className="space-y-2">
                              {rx.notes && <div className="text-sm text-teal-800 whitespace-pre-wrap font-bold bg-white p-2 rounded border border-teal-100">{rx.notes}</div>}
                              {rx.items && rx.items.map((item: any, i: number) => (
                                <div key={item.id || i} className="flex flex-col sm:flex-row justify-between p-2 bg-white rounded-md border border-teal-100 shadow-sm">
                                  <div className="font-bold text-teal-900 text-sm">{getDrugFormIcon(getDrugForm(item.drugName))} {item.drugName}</div>
                                  <div className="text-xs text-teal-700 flex flex-col sm:items-end gap-1 mt-1 sm:mt-0">
                                    {item.dose && <span className="bg-teal-100 px-2 py-0.5 rounded font-bold">{item.dose}</span>}
                                    {item.instructions && <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded border border-slate-200">{item.instructions}</span>}
                                  </div>
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};


const CHRONIC_DISEASES = [
  { id: 'HTN', label: 'HTN', icon: HeartPulse },
  { id: 'DM', label: 'DM', icon: Droplet },
  { id: 'IHD', label: 'IHD', icon: Heart },
  { id: 'CKD', label: 'CKD', icon: Activity },
  { id: 'ASTHMA', label: 'ASTHMA', icon: Wind },
  { id: 'THYROID', label: 'THYROID', icon: CircleDashed },
  { id: 'HEPATIC', label: 'HEPATIC', icon: ShieldAlert },
  { id: 'CANCER', label: 'CANCER', icon: Activity }
];

const FAMILY_HISTORY = [
  { id: 'DM', label: 'DM', icon: Droplet },
  { id: 'HTN', label: 'HTN', icon: HeartPulse },
  { id: 'earlyCAD', label: 'Early CAD', icon: Heart },
  { id: 'CANCER', label: 'CANCER', icon: Activity },
  { id: 'STROKE', label: 'STROKE', icon: Activity },
  { id: 'HERIDATERY', label: 'HERIDATERY', icon: Activity }
];

const PatientHistorySection = ({ history, onChange, settings, onSettingsChange }: { history: any, onChange: (h: any) => void, settings: any, onSettingsChange: (s: any) => void }) => {
  const toggleChronic = (id: string) => {
    const list = history.chronicDiseases || [];
    if (list.includes(id)) {
      onChange({ ...history, chronicDiseases: list.filter((i: string) => i !== id) });
    } else {
      onChange({ ...history, chronicDiseases: [...list, id] });
    }
  };

  const toggleFamily = (id: string) => {
    const list = history.familyHistory || [];
    if (list.includes(id)) {
      onChange({ ...history, familyHistory: list.filter((i: string) => i !== id) });
    } else {
      onChange({ ...history, familyHistory: [...list, id] });
    }
  };

  return (
    <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-5">
      <h3 className="font-bold text-indigo-900 border-b border-slate-100 pb-2 flex items-center gap-2">
        <Activity className="w-5 h-5 text-indigo-500" /> التاريخ المرضي (Patient History)
      </h3>
      
      {/* 1- CHRONIC DISEASES */}
      <div>
        <label className="block text-xs font-black text-slate-700 mb-2 uppercase tracking-wide">1- Chronic Diseases (أمراض مزمنة)</label>
        <div className="flex flex-wrap gap-2">
          {CHRONIC_DISEASES.map(item => {
            const Icon = item.icon;
            const isSelected = (history.chronicDiseases || []).includes(item.id);
            return (
              <button
                key={item.id}
                onClick={() => toggleChronic(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all ${isSelected ? 'bg-rose-50 border-rose-300 text-rose-800 shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'}`}
              >
                <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-rose-600' : 'text-slate-400'}`} />
                {item.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* 2- SURGERIES */}
      <div>
        <label className="block text-xs font-black text-slate-700 mb-2 uppercase tracking-wide">2- Surgeries (عمليات جراحية)</label>
        <AutocompleteTags 
          label=""
          placeholder="اكتب الجراحة واضغط Enter..."
          items={history.surgeries || []}
          onChange={(items) => onChange({ ...history, surgeries: items })}
          suggestions={[]}
          onAddSuggestion={() => {}}
        />
      </div>

      {/* 3- FAMILY HISTORY */}
      <div>
        <label className="block text-xs font-black text-slate-700 mb-2 uppercase tracking-wide">3- Family History (تاريخ عائلي)</label>
        <div className="flex flex-wrap gap-2">
          {FAMILY_HISTORY.map(item => {
            const Icon = item.icon;
            const isSelected = (history.familyHistory || []).includes(item.id);
            return (
              <button
                key={item.id}
                onClick={() => toggleFamily(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all ${isSelected ? 'bg-amber-50 border-amber-300 text-amber-800 shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'}`}
              >
                <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-amber-600' : 'text-slate-400'}`} />
                {item.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* 4- SMOKING */}
        <div>
          <label className="block text-xs font-black text-slate-700 mb-2 uppercase tracking-wide">4- Smoking (التدخين)</label>
          <div className="flex gap-2">
            <button
              onClick={() => onChange({ ...history, smoking: history.smoking === 'yes' ? null : 'yes' })}
              className={`flex items-center justify-center gap-2 flex-1 py-2 rounded-lg border text-xs font-bold transition-all ${history.smoking === 'yes' ? 'bg-rose-50 border-rose-300 text-rose-800 shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'}`}
            >
              <Flame className={`w-4 h-4 ${history.smoking === 'yes' ? 'text-rose-600' : 'text-slate-400'}`} />
              Yes (مدخن)
            </button>
            <button
              onClick={() => onChange({ ...history, smoking: history.smoking === 'no' ? null : 'no' })}
              className={`flex items-center justify-center gap-2 flex-1 py-2 rounded-lg border text-xs font-bold transition-all ${history.smoking === 'no' ? 'bg-emerald-50 border-emerald-300 text-emerald-800 shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'}`}
            >
              <Ban className={`w-4 h-4 ${history.smoking === 'no' ? 'text-emerald-600' : 'text-slate-400'}`} />
              No (غير مدخن)
            </button>
          </div>
        </div>

        {/* 5- WORK */}
        <div>
          <label className="block text-xs font-black text-slate-700 mb-2 uppercase tracking-wide">5- Work (المهنة)</label>
          <div className="relative">
             <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-indigo-500 transition-all bg-slate-50 focus-within:bg-white">
                <span className="pl-3 py-2 text-slate-400 flex items-center justify-center bg-slate-100 border-r border-slate-200">
                  <Briefcase className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  value={history.work || ''}
                  onChange={(e) => onChange({ ...history, work: e.target.value })}
                  onBlur={(e) => {
                     const val = e.target.value.trim();
                     if (val && !(settings.savedWorkProfessions || []).includes(val)) {
                        onSettingsChange({ ...settings, savedWorkProfessions: [...(settings.savedWorkProfessions || []), val] });
                     }
                  }}
                  className="w-full px-3 py-2 text-sm font-bold text-slate-800 outline-none bg-transparent"
                  placeholder="اكتب المهنة..."
                  list="professions-list"
                />
                <datalist id="professions-list">
                  {Array.from(new Set((settings.savedWorkProfessions || []).filter(Boolean))).map((prof: string, idx: number) => (
                    <option key={`prof-${prof}-${idx}`} value={prof} />
                  ))}
                </datalist>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};


// Prescription Builder Sub-component
const PrescriptionBuilder = ({ patient, record, setRecord, settings, setSettings }: { patient: any, record: MedicalRecord, setRecord: any, settings: MedicalSettings, setSettings: (s: MedicalSettings) => void }) => {
  const [currentPrescription, setCurrentPrescription] = useState<any>(
    (record.prescriptions || []).length > 0 
      ? {...record.prescriptions[(record.prescriptions || []).length - 1], items: record.prescriptions[(record.prescriptions || []).length - 1].items || []} 
      : { id: Date.now().toString(), date: new Date().toISOString(), items: [], notes: '', requestedLabs: [], requestedScans: [] }
  );

  const [drugSearch, setDrugSearch] = useState('');
  const [searchResults, setSearchResults] = useState<EgyptianDrug[]>([]);
  const [doseInput, setDoseInput] = useState('');
  const [parsedDose, setParsedDose] = useState<{dose:string, duration:string}|null>(null);
  const [instructions, setInstructions] = useState('');
  const [editingItemId, setEditingItemId] = useState<string|null>(null);
  
  // Pediatric Calculator States
  const [showPedCalc, setShowPedCalc] = useState(false);
  const [pedWeight, setPedWeight] = useState<number>(patient?.vitals?.weight ? parseFloat(patient.vitals.weight) : 10);
  const [pedConcentration, setPedConcentration] = useState<number>(250); // mg per 5ml
  const [pedDoseMgKg, setPedDoseMgKg] = useState<number>(15); // mg/kg
  const [pedFreq, setPedFreq] = useState<number>(2); // times per day
  const [pedIsPerDay, setPedIsPerDay] = useState<boolean>(true); // per day or per dose?


  useEffect(() => {
    if ((record.prescriptions || []).length > 0) {
      const latest = record.prescriptions[(record.prescriptions || []).length - 1];
      setCurrentPrescription(prev => {
        if (JSON.stringify(prev.requestedLabs) !== JSON.stringify(latest.requestedLabs) ||
            JSON.stringify(prev.requestedScans) !== JSON.stringify(latest.requestedScans)) {
          return { ...prev, requestedLabs: latest.requestedLabs, requestedScans: latest.requestedScans };
        }
        return prev;
      });
    }
  }, [record.prescriptions]);


  useEffect(() => {
    if (doseInput) {
      const parsed = parseDoseShortcode(doseInput, drugSearch);
      setParsedDose(parsed || null);
    }
  }, [drugSearch, doseInput]);

  useEffect(() => {
    let isActive = true;
    const query = drugSearch.trim();
    if (query.length === 1) {
      searchDrugs(query, true).then(res => { if (isActive) setSearchResults(res); });
    } else if (query.length > 1) {
      searchDrugs(query, false).then(res => { if (isActive) setSearchResults(res); });
    } else {
      setSearchResults([]);
    }
    return () => { isActive = false; };
  }, [drugSearch]);

  const handleDoseChange = (val: string, currentDrugName?: string) => {
    setDoseInput(val);
    const parsed = parseDoseShortcode(val, currentDrugName || drugSearch);
    if (parsed) setParsedDose(parsed);
    else setParsedDose(null);
  };

  const addItem = () => {
    if (!drugSearch) return;
    const finalDose = parsedDose ? parsedDose.dose : doseInput;
    const finalDuration = parsedDose ? parsedDose.duration : '';
    
    saveCustomDrug(drugSearch.trim()).catch(console.error);
    recordDrugUsage(drugSearch.trim());
    if (doseInput.trim()) recordDrugDosage(drugSearch.trim(), doseInput.trim());
    if (instructions.trim() && !settings.savedInstructions.includes(instructions.trim())) {
      setSettings({...settings, savedInstructions: [...settings.savedInstructions, instructions.trim()]});
    }
    
    let updatedPrescription;
    if (editingItemId) {
      const newItems = (currentPrescription.items || []).map(i => i.id === editingItemId ? { ...i, drugName: drugSearch, dose: finalDose, duration: finalDuration, instructions } : i);
      updatedPrescription = { ...currentPrescription, items: newItems };
      setEditingItemId(null);
    } else {
      const newItem = { id: Date.now().toString(), drugName: drugSearch, dose: finalDose, duration: finalDuration, instructions };
      updatedPrescription = { ...currentPrescription, items: [...(currentPrescription.items || []), newItem] };
    }

    setCurrentPrescription(updatedPrescription);
    
    // update parent record
    const newPrescriptions = [...(record.prescriptions || [])];
    if (newPrescriptions.length === 0) newPrescriptions.push(updatedPrescription);
    else newPrescriptions[newPrescriptions.length - 1] = updatedPrescription;
    
    setRecord({...record, prescriptions: newPrescriptions});
    
    setDrugSearch('');
    setDoseInput('');
    setParsedDose(null);
    setInstructions('');
    setSearchResults([]);
    setShowPedCalc(false);
  };

  const cancelEdit = () => {
    setEditingItemId(null);
    setDrugSearch('');
    setDoseInput('');
    setParsedDose(null);
    setInstructions('');
    setSearchResults([]);
    setShowPedCalc(false);
  };

  const editItem = (item: any) => {
    setEditingItemId(item.id);
    setDrugSearch(item.drugName);
    setDoseInput(item.dose + (item.duration ? ` - ${item.duration}` : ''));
    setInstructions(item.instructions || '');
    setParsedDose(null);
  };


  return (
      <div className="h-full flex flex-col relative pb-32 md:pb-0">
      <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50 min-h-screen pb-40">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Prescription Form */}
        <div className="lg:col-span-5 bg-white p-5 rounded-xl shadow-sm border border-slate-200 sticky top-4">
          <h3 className="font-bold text-indigo-900 mb-4 flex items-center gap-2">
            <Plus className="w-4 h-4 text-indigo-500" /> إضافة دواء للروشتة
          </h3>
          
          <div className="space-y-4">
            <div className="relative">
              <label className="block text-[11px] font-black text-slate-600 mb-1.5 uppercase tracking-wide">اسم الدواء</label>
              <input type="text" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none" value={drugSearch} onChange={e => setDrugSearch(e.target.value)} placeholder="بحث عن دواء..." />
              {searchResults.length > 0 && (
                <div className="absolute z-50 w-full bg-white border border-slate-200 shadow-xl max-h-60 overflow-y-auto mt-1 rounded-lg">
                  {searchResults.map((d, i) => (
                    <div key={i} className="p-3 hover:bg-indigo-50 cursor-pointer border-b border-slate-100 text-sm transition" onClick={() => { setDrugSearch(d.commercialNameEn); setSearchResults([]); const doses = getDrugDosages(d.commercialNameEn); if (doses.length > 0) handleDoseChange(doses[0], d.commercialNameEn); }}>
                      <div className="font-bold text-slate-800">{d.commercialNameEn}</div>
                      {d.scientificName && <div className="text-xs text-slate-500">{d.scientificName}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wide">الجرعة (نصي أو كود رقمي)</label>
                {getDrugForm(drugSearch) === 'syrup' && (
                  <button type="button" onClick={() => setShowPedCalc(!showPedCalc)} className="text-[10px] bg-rose-50 text-rose-700 hover:bg-rose-100 px-2 py-0.5 rounded font-bold border border-rose-200 transition">
                    حاسبة جرعات الأطفال 🧮
                  </button>
                )}
              </div>
              <input type="text" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" value={doseInput} onChange={e => handleDoseChange(e.target.value)} placeholder="مثال: 123 أو قرص كل 12 ساعة" list="doseSuggestions" />
              <datalist id="doseSuggestions">
                {Array.from(new Set(getDrugDosages(drugSearch).filter(Boolean))).map((d, idx) => <option key={`dose-${d}-${idx}`} value={d} />)}
              </datalist>
              
              {/* Quick smart dose suggestions */}
              {drugSearch && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {getSuggestedDoses(getDrugForm(drugSearch)).map((d, i) => (
                    <button key={i} type="button" onClick={() => handleDoseChange(d.value)} className="bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[10px] px-2 py-1 rounded border border-slate-200 hover:border-indigo-200 transition font-bold">
                      {d.label}
                    </button>
                  ))}
                </div>
              )}
              
              {/* Pediatric Calculator */}
              {showPedCalc && getDrugForm(drugSearch) === 'syrup' && (
                <div className="mt-3 p-3 bg-rose-50/50 border border-rose-100 rounded-lg">
                  <h4 className="text-[11px] font-bold text-rose-800 mb-2 border-b border-rose-200 pb-1">🧮 حاسبة الجرعات بالوزن</h4>
                  <div className="grid grid-cols-2 gap-3 text-xs mb-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">الوزن (كجم)</label>
                      <input type="number" step="0.1" value={pedWeight || ''} onChange={e => setPedWeight(Number(e.target.value))} className="w-full border border-slate-300 rounded p-1.5 text-center font-bold" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">الجرعة (مجم/كجم)</label>
                      <input type="number" step="0.5" value={pedDoseMgKg || ''} onChange={e => setPedDoseMgKg(Number(e.target.value))} className="w-full border border-slate-300 rounded p-1.5 text-center font-bold" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">تركيز الدواء (مجم / 5مل)</label>
                      <input type="number" value={pedConcentration || ''} onChange={e => setPedConcentration(Number(e.target.value))} className="w-full border border-slate-300 rounded p-1.5 text-center font-bold" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">الجرعة لليوم أم للمرة؟</label>
                      <select value={pedIsPerDay ? 'day' : 'dose'} onChange={e => setPedIsPerDay(e.target.value === 'day')} className="w-full border border-slate-300 rounded p-1.5 font-bold">
                        <option value="day">مجم / كجم / اليوم</option>
                        <option value="dose">مجم / كجم / للجرعة</option>
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">عدد الجرعات في اليوم</label>
                      <select value={pedFreq} onChange={e => setPedFreq(Number(e.target.value))} className="w-full border border-slate-300 rounded p-1.5 font-bold">
                        <option value={1}>مرة واحدة كل 24 ساعة</option>
                        <option value={2}>مرتين كل 12 ساعة</option>
                        <option value={3}>3 مرات كل 8 ساعات</option>
                        <option value={4}>4 مرات كل 6 ساعات</option>
                      </select>
                    </div>
                  </div>
                  
                  {pedWeight > 0 && pedDoseMgKg > 0 && pedConcentration > 0 ? (() => {
                    const totalMgPerDose = pedIsPerDay ? (pedWeight * pedDoseMgKg) / pedFreq : (pedWeight * pedDoseMgKg);
                    const doseInMl = (totalMgPerDose * 5) / pedConcentration;
                    const finalMl = doseInMl.toFixed(1).replace('.0', '');
                    const freqText = pedFreq === 1 ? 'كل 24 ساعة' : pedFreq === 2 ? 'كل 12 ساعة' : pedFreq === 3 ? 'كل 8 ساعات' : 'كل 6 ساعات';
                    const resultText = `${finalMl} سم ${freqText}`;
                    
                    return (
                      <div className="bg-white border border-rose-200 p-2 rounded-lg flex items-center justify-between">
                        <div className="font-bold text-sm text-rose-700 font-mono" dir="ltr">{resultText}</div>
                        <button type="button" onClick={() => { handleDoseChange(resultText); setShowPedCalc(false); }} className="bg-rose-600 text-white text-[10px] px-3 py-1 rounded font-bold hover:bg-rose-700">اعتماد الجرعة</button>
                      </div>
                    );
                  })() : null}
                </div>
              )}

              {parsedDose && (
                <div className="mt-2 text-xs text-emerald-700 font-black bg-emerald-50 p-2 rounded-lg border border-emerald-100 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  {parsedDose.dose} {parsedDose.duration && `- ${parsedDose.duration}`}
                </div>
              )}
            </div>
            
            <div>
              <label className="block text-[11px] font-black text-slate-600 mb-1.5 uppercase tracking-wide">إرشادات إضافية</label>
              <input type="text" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" value={instructions} onChange={e => setInstructions(e.target.value)} placeholder="بعد الأكل..." list="instructionSuggestions" />
              <datalist id="instructionSuggestions">
                {Array.from(new Set((settings?.savedInstructions || []).filter(Boolean))).map((d, i) => <option key={`inst-${d}-${i}`} value={d} />)}
              </datalist>
            </div>
            
            <div className="flex gap-2">
              <button onClick={addItem} className={`${editingItemId ? 'bg-amber-600 hover:bg-amber-700' : 'bg-indigo-600 hover:bg-indigo-700'} text-white rounded-lg px-6 py-3 font-bold flex items-center justify-center gap-2 transition flex-1`}>
                {editingItemId ? <Save className="w-5 h-5" /> : <Plus className="w-5 h-5" />} {editingItemId ? 'حفظ التعديل' : 'إضافة الدواء'}
              </button>
              {editingItemId && (
                <button onClick={cancelEdit} className="bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg px-6 py-3 font-bold flex items-center justify-center gap-2 transition">
                  <X className="w-5 h-5" /> إلغاء
                </button>
              )}
            </div>
          </div>
        </div>
        {/* Prescription Preview */}
        <div className="lg:col-span-7 flex flex-col h-full space-y-3">
          <h3 className="font-black text-lg text-slate-800 flex items-center justify-between mb-4">
            <span>الروشتة الحالية</span>
            <div className="flex items-center gap-3">
              <button 
                onClick={() => printPrescriptionHtml(patient, currentPrescription)}
                disabled={(currentPrescription.items || []).length === 0}
                className="bg-slate-800 hover:bg-slate-900 disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-4 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition text-sm"
              >
                <Printer className="w-4 h-4" /> طباعة
              </button>
              <span className="text-sm bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full">{(currentPrescription.items || []).length} أدوية</span>
            </div>
          </h3>
          
          {(currentPrescription.items || []).length === 0 ? (
            <div className="bg-slate-100/50 border border-dashed border-slate-300 rounded-xl p-10 text-center flex flex-col items-center justify-center text-slate-500">
              <FileText className="w-10 h-10 mb-3 text-slate-300" />
              <p className="font-bold">الروشتة فارغة حالياً</p>
              <p className="text-sm mt-1">قم بإضافة الأدوية من النموذج أعلاه</p>
            </div>
          ) : (
            (currentPrescription.items || []).map((item: any, idx: number) => (
              <div key={item.id} className="flex justify-between items-start group border border-transparent hover:border-slate-200 hover:bg-slate-50 p-3 rounded-xl transition">
                <div>
                  <div className="font-black text-lg text-slate-800 flex items-center gap-2">
                    <span className="text-indigo-400 text-sm">{idx + 1}.</span> {getDrugFormIcon(getDrugForm(item.drugName))} {item.drugName}
                  </div>
                  <div className="text-sm font-bold text-slate-600 mt-1.5 mr-6">
                    {item.dose} {item.duration && <span className="text-slate-400 mx-1">| {item.duration}</span>}
                  </div>
                  {item.instructions && (
                    <div className="text-xs font-bold text-slate-500 mt-1 mr-6 italic">
                      {item.instructions}
                    </div>
                  )}
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => editItem(item)} className="text-slate-300 hover:text-amber-500 hover:bg-amber-50 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition" title="تعديل">
                    <Pencil className="w-5 h-5" />
                  </button>
                  <button onClick={() => {
                    const newItems = (currentPrescription.items || []).filter((i: any) => i.id !== item.id);
                    const updatedPrescription = {...currentPrescription, items: newItems};
                    setCurrentPrescription(updatedPrescription);
                    // update parent record for immediate reflection on save
                    const newPrescriptions = [...(record.prescriptions || [])];
                    if (newPrescriptions.length === 0) newPrescriptions.push(updatedPrescription);
                    else newPrescriptions[newPrescriptions.length - 1] = updatedPrescription;
                    setRecord({...record, prescriptions: newPrescriptions});
                  }} className="text-slate-300 hover:text-rose-500 hover:bg-rose-50 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition" title="حذف">
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>


                
        </div>
      </div>
    </div>
  );
};
