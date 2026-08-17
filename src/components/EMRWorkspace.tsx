import React, { useState, useEffect, useMemo, useRef } from 'react';
import { compressImage, fileToBase64 } from '../utils/fileUtils';
import { Bookmark, ArrowRightCircle, AlertTriangle, Paperclip, Trash2, Eye,  File as FileIcon, X, Search, Plus, FileText, UploadCloud, Save, Printer, Calendar, User, Users, Phone, Activity, CheckCircle, AlertCircle, RefreshCw, Pill, FlaskConical, Clock, ChevronRight, ChevronLeft, Edit3, Heart, ShieldAlert, Stethoscope, Sparkles, TrendingUp, Check, FileSpreadsheet, ChevronDown, ArrowLeft, Sliders, Database, BarChart2, CloudDownload, ImageIcon , Edit } from 'lucide-react';

import { commonICD11Codes, ICD11Code } from '../data/icd11';
import { commonComplaints, commonSymptoms } from '../data/clinical';

import { Patient } from '../types';
import { MedicalRecord, VisitRecord, ActiveMedication, LabScanRecord, PrescriptionItem } from '../types/medical';
import { getPatientMedicalRecord as getMedicalRecord, savePatientMedicalRecord as saveMedicalRecord, listenToPatientVisits as listenToMedicalRecord } from '../services/visitService';
import { savePatientToDatabase } from '../services/patientService';
import { searchPatientsUnified } from '../services/unifiedSearchService';
import { saveAttachmentMetadata, deleteAttachmentMetadata, triggerActiveCallInDatabase } from '../dbService';
import { 
  getPopularVisitNotes, 
  recordVisitNote, 
  getPrescriptionTemplates, 
  savePrescriptionTemplate, 
  deletePrescriptionTemplate, 
  PrescriptionTemplate,
  recordDiagnosis,
  recordComplaint,
  getPopularDiagnoses,
  getPopularComplaints,
  syncSmartLearningWithServer,
  searchDrugs, 
  preloadDrugs, 
  saveCustomDrug 
} from '../services/drugDb';
import { addOrUpdateLegacyPatient, getLegacyVisits, searchLegacyPatients, getLegacyPatientRecord } from '../services/legacyDb';
import { importLegacyDBDirectlyFromJSON } from '../services/legacyImportService';
import { syncCloudToLocalDb, autoSyncLegacyArchive, uploadLegacyDbToCloud, downloadLegacyDbFromCloud, getServerLegacyCount } from '../services/legacyCloudSync';

import { printHtmlContent } from '../utils/printUtils';
import { printPrescriptionWithEngine } from '../utils/prescriptionPrintEngine';
import { PrescriptionCalibrationModal } from './PrescriptionCalibrationModal';
import { getLocalDateString } from '../utils';
import { PrescriptionBuilder, PrescriptionBuilderRef } from './PrescriptionBuilder';
import { LAB_TESTS_REFERENCE } from './labTestsData';

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface EMRWorkspaceProps {
  uid: string;
  patients: Patient[];
  queueNumbers?: Record<string, number>;
  onClose: () => void;
  onCheckoutPatient?: (patientId: string) => void;
  initialSelectedPatientId?: string | null;
}

// Initial Demo Patients structure corresponding to prompt's JSON attachment format
const DEMO_EMR_JSON = [
  {
    "patient_id": "S-001",
    "name": "محمود عبدالرحمن السيد",
    "dob": "1985-04-12",
    "gender": "ذكر",
    "medical_history": "لا يوجد تاريخ مرضي مزمن",
    "visits": [
      {
        "visit_id": "V-101",
        "date": "2026-05-10",
        "complaint": "ارتفاع في درجة الحرارة 39، إسهال ومغص مستمر",
        "diagnosis": "نزلة معوية حادة (Acute Gastroenteritis)",
        "notes": "تم طلب صورة دم كاملة وتحليل براز",
        "prescription": "Ciprofloxacin 500mg tab - كل 12 ساعة\nAntinal susp - كل 8 ساعات\nParacetamol 500mg - عند اللزوم"
      },
      {
        "visit_id": "V-102",
        "date": "2026-05-15",
        "complaint": "استشارة: توقف الإسهال ولكن يوجد ألم خفيف بالمعدة",
        "diagnosis": "تحسن ملحوظ - التهاب بسيط بجدار المعدة",
        "notes": "التحاليل سليمة ولا يوجد طفيليات",
        "prescription": "Controloc 40mg tab - قبل الإفطار لمدة 10 أيام"
      }
    ]
  },
  {
    "patient_id": "S-002",
    "name": "سعاد مصطفى كمال",
    "dob": "1972-11-05",
    "gender": "أنثى",
    "medical_history": "ضغط دم مرتفع - سكري من النوع الثاني",
    "visits": [
      {
        "visit_id": "V-201",
        "date": "2026-06-01",
        "complaint": "صداع مستمر، دوخة، وقياس الضغط بالمنزل 160/100",
        "diagnosis": "ارتفاع ضغط الدم (Hypertension)",
        "notes": "تم قياس السكر العشوائي 180، الضغط بالعيادة 150/95",
        "prescription": "Concor 5mg tab - قرص يوميا صباحا\nGlucophage 1000mg - قرص بعد الغداء"
      },
      {
        "visit_id": "V-202",
        "date": "2026-06-14",
        "complaint": "استشارة متابعة الضغط",
        "diagnosis": "الضغط منتظم 130/80",
        "notes": "الاستمرار على نفس العلاج مع تقليل الأملاح",
        "prescription": "الاستمرار على نفس الأدوية السابقة"
      },
      {
        "visit_id": "V-203",
        "date": "2026-07-20",
        "complaint": "ألم بالجانب الأيمن وحرقان بالبول",
        "diagnosis": "التهاب بالمسالك البولية (UTI)",
        "notes": "يوجد أملاح يورات بالبول",
        "prescription": "Rowatinex caps - كبسولة كل 8 ساعات\nUrosolvine eff - فوار 3 مرات"
      }
    ]
  },
  {
    "patient_id": "S-003",
    "name": "أحمد وائل حسن",
    "dob": "1998-08-22",
    "gender": "ذكر",
    "medical_history": "حساسية صدرية",
    "visits": [
      {
        "visit_id": "V-301",
        "date": "2026-07-01",
        "complaint": "حمى مستمرة منذ 4 أيام، تكسير بالجسم، فقدان للشهية",
        "diagnosis": "اشتباه حمى تيفودية (Typhoid Fever)",
        "notes": "تم عمل Widal Test وظهر إيجابي",
        "prescription": "Ceftriaxone 1gm IM - حقنة يوميا لمدة 5 أيام\nNovaldol 1gm - كل 8 ساعات"
      },
      {
        "visit_id": "V-302",
        "date": "2026-07-06",
        "complaint": "انخفاض الحرارة لكن يوجد إرهاق عام",
        "diagnosis": "فترة النقاهة",
        "notes": "الحرارة انتظمت 37",
        "prescription": "Vitamount syrup - ملعقة يوميا"
      }
    ]
  },
  {
    "patient_id": "S-004",
    "name": "فاطمة السيد علي",
    "dob": "1990-02-18",
    "gender": "أنثى",
    "medical_history": "",
    "visits": [
      {
        "visit_id": "V-401",
        "date": "2026-04-10",
        "complaint": "ألم شديد بالبطن، إمساك متبادل مع إسهال، انتفاخ",
        "diagnosis": "متلازمة القولون العصبي (IBS)",
        "notes": "تزداد الأعراض مع التوتر والقلق",
        "prescription": "Colona tab - قرص قبل الأكل بثلث ساعة\nGast-Reg 100mg - كل 8 ساعات"
      },
      {
        "visit_id": "V-402",
        "date": "2026-05-22",
        "complaint": "حموضة وارتجاع بالمريء",
        "diagnosis": "ارتجاع مريئي (GERD)",
        "notes": "تم التنبيه بعدم النوم بعد الأكل مباشرة",
        "prescription": "Nexium 40mg tab - قبل الإفطار"
      }
    ]
  },
  {
    "patient_id": "S-005",
    "name": "كريم مجدي شاكر",
    "dob": "2005-09-30",
    "gender": "ذكر",
    "medical_history": "أنيميا",
    "visits": [
      {
        "visit_id": "V-501",
        "date": "2026-07-15",
        "complaint": "ألم بالبطن، غثيان ورائحة فم كريهة",
        "diagnosis": "جرثومة المعدة (H. Pylori)",
        "notes": "التحليل بالبراز إيجابي",
        "prescription": "Pylorikit - الجرعة الثلاثية لمدة 14 يوم"
      },
      {
        "visit_id": "V-502",
        "date": "2026-07-29",
        "complaint": "متابعة بعد انتهاء العلاج الثلاثي",
        "diagnosis": "تحسن الأعراض واختفاء الغثيان",
        "notes": "سيتم إعادة تحليل البراز بعد شهر للتأكد من القضاء على الجرثومة",
        "prescription": "Downoprazol 20mg - قرص قبل الفطار"
      }
    ]
  }
];


const MultiTagAutocomplete = ({ 
  label, 
  placeholder, 
  values, 
  onChange, 
  suggestionsSource,
  onAddNew
}: { 
  label: string, 
  placeholder: string, 
  values: string[], 
  onChange: (vals: string[]) => void, 
  suggestionsSource: any[] | string[],
  onAddNew?: (val: string) => void
}) => {
  const [query, setQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo(() => {
    if (!query || !query.trim()) return [];
    const lowerQuery = query.toLowerCase();
    
    let filtered: string[] = [];
    
    if (suggestionsSource.length > 0) {
      if (typeof suggestionsSource[0] === 'object') {
        const objs = (suggestionsSource as ICD11Code[]).filter(
          c => 
            c.code.toLowerCase().includes(lowerQuery) || 
            c.titleEn.toLowerCase().includes(lowerQuery) || 
            c.titleAr.includes(lowerQuery)
        ).map(c => `${c.code} - ${c.titleEn} (${c.titleAr})`);
        filtered = objs;
      } else {
        // mixed array for diagnoses which has ICD11Code objects and custom string diagnoses
        filtered = suggestionsSource.map(item => {
          if (typeof item === 'string') return item;
          return `${item.code} - ${item.titleEn} (${item.titleAr})`;
        }).filter(s => s.toLowerCase().includes(lowerQuery));
      }
    }
    
    return filtered.slice(0, 8);
  }, [query, suggestionsSource]);

  const handleAdd = (val: string) => {
    const trimmed = val.trim();
    if (trimmed && !values.includes(trimmed)) {
      onChange([...values, trimmed]);
      if (onAddNew) onAddNew(trimmed);
    }
    setQuery('');
    setShowSuggestions(false);
  };

  const handleRemove = (idx: number) => {
    onChange(values.filter((_, i) => i !== idx));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (showSuggestions && selectedIndex >= 0 && selectedIndex < suggestions.length) {
        handleAdd(suggestions[selectedIndex]);
      } else {
        handleAdd(query);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (showSuggestions) setSelectedIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (showSuggestions) setSelectedIndex(prev => (prev > 0 ? prev - 1 : -1));
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-slate-700 font-bold text-xs text-right">{label}</label>
      
      {values.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {values.map((val, idx) => (
            <span key={idx} className="bg-indigo-50 border border-indigo-200 text-indigo-800 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm">
              {val}
              <button 
                type="button"
                onClick={() => handleRemove(idx)} 
                className="text-indigo-400 hover:text-rose-600 hover:bg-rose-50 rounded-full p-0.5 transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          placeholder={placeholder}
          value={query}
          onChange={e => {
            setQuery(e.target.value);
            setShowSuggestions(true);
            setSelectedIndex(-1);
          }}
          onFocus={() => { if(query) setShowSuggestions(true); }}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
          onKeyDown={handleKeyDown}
          className="w-full border border-slate-300 rounded-xl p-3 text-xs outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
        />
        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-2xl z-[100] max-h-60 overflow-y-auto">
            {suggestions.map((s, i) => (
              <button
                key={i}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleAdd(s);
                  inputRef.current?.focus();
                }}
                className={`w-full text-right p-3 border-b border-slate-50 last:border-0 text-xs font-bold transition ${i === selectedIndex ? 'bg-indigo-100 text-indigo-900' : 'hover:bg-indigo-50 text-indigo-900'}`}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};


function useCustomClinicalData() {
  const [complaints, setComplaints] = useState<string[]>(commonComplaints);
  const [symptoms, setSymptoms] = useState<string[]>(commonSymptoms);
  const [diagnoses, setDiagnoses] = useState<(string | ICD11Code)[]>(commonICD11Codes);

  useEffect(() => {
    try {
      const savedComplaints = JSON.parse(localStorage.getItem('custom_complaints') || '[]');
      if (savedComplaints.length) setComplaints(prev => [...prev, ...savedComplaints]);

      const savedSymptoms = JSON.parse(localStorage.getItem('custom_symptoms') || '[]');
      if (savedSymptoms.length) setSymptoms(prev => [...prev, ...savedSymptoms]);

      const savedDiagnoses = JSON.parse(localStorage.getItem('custom_diagnoses') || '[]');
      if (savedDiagnoses.length) setDiagnoses(prev => [...prev, ...savedDiagnoses]);

      // Also pull custom entries from server database
      fetch('/api/drugs/smart-learning')
        .then(r => r.json())
        .then(data => {
          if (Array.isArray(data.complaints) && data.complaints.length > 0) {
            setComplaints(prev => Array.from(new Set([...prev, ...data.complaints])));
          }
          if (Array.isArray(data.diagnoses) && data.diagnoses.length > 0) {
            setDiagnoses(prev => Array.from(new Set([...prev, ...data.diagnoses])));
          }
        })
        .catch(() => {});
    } catch (e) {}
  }, []);

  const addCustomComplaint = (val: string) => {
    if (!complaints.includes(val)) {
      setComplaints(prev => [...prev, val]);
      const saved = JSON.parse(localStorage.getItem('custom_complaints') || '[]');
      if (!saved.includes(val)) localStorage.setItem('custom_complaints', JSON.stringify([...saved, val]));
      recordComplaint(val);
    }
  };

  const addCustomSymptom = (val: string) => {
    if (!symptoms.includes(val)) {
      setSymptoms(prev => [...prev, val]);
      const saved = JSON.parse(localStorage.getItem('custom_symptoms') || '[]');
      if (!saved.includes(val)) localStorage.setItem('custom_symptoms', JSON.stringify([...saved, val]));
      fetch('/api/drugs/smart-learn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'complaint', value: val })
      }).catch(() => {});
    }
  };

  const addCustomDiagnosis = (val: string) => {
    const exists = diagnoses.some(d => {
      if (typeof d === 'string') return d === val;
      return `${d.code} - ${d.titleEn} (${d.titleAr})` === val;
    });

    if (!exists) {
      setDiagnoses(prev => [...prev, val]);
      const saved = JSON.parse(localStorage.getItem('custom_diagnoses') || '[]');
      if (!saved.includes(val)) localStorage.setItem('custom_diagnoses', JSON.stringify([...saved, val]));
      recordDiagnosis(val);
    }
  };

  return {
    customComplaints: complaints, addCustomComplaint,
    customSymptoms: symptoms, addCustomSymptom,
    customDiagnoses: diagnoses, addCustomDiagnosis
  };
}

export const EMRWorkspace: React.FC<EMRWorkspaceProps> = ({ 
  uid, 
  patients,
  queueNumbers = {},
  onClose, 
  onCheckoutPatient,
  initialSelectedPatientId,
}) => {
  const { customComplaints, addCustomComplaint, customSymptoms, addCustomSymptom, customDiagnoses, addCustomDiagnosis } = useCustomClinicalData();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'today' | 'archived'>('all');
  // EMR state is scoped to the currently opened patient only.
  const [currentRecord, setCurrentRecord] = useState<MedicalRecord | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(initialSelectedPatientId || null);
  const [activeTab, setActiveTab] = useState<'overview' | 'timeline' | 'labs' | 'medications' | 'attachments' | 'new_visit'>('overview');
  const [growthChartType, setGrowthChartType] = useState<'weight' | 'height'>('weight');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  
  const [visibleLimit, setVisibleLimit] = useState(50);
  const newVisitFormRef = useRef<NewVisitFormRef>(null);

  const waitingPatients = useMemo(() => {
    return patients
      .filter(p => p.status === 'بالانتظار')
      .sort((a, b) => (queueNumbers[a.id] || 0) - (queueNumbers[b.id] || 0));
  }, [patients, queueNumbers]);

  const handleConcludeVisitAndCallNext = async (currentPatientRawId: string) => {
    try {
      // IF on new_visit tab, save it first
      if (activeTab === 'new_visit' && newVisitFormRef.current) {
        await newVisitFormRef.current.submitAndProceed();
      }

      if (onCheckoutPatient) {
          // This will open the invoice modal and handle everything in App.tsx
          onCheckoutPatient(currentPatientRawId);
          return; // Exit EMRWorkspace's manual concluding so we use App.tsx flow
      }

      const currentPatient = patients.find(p => p.id === currentPatientRawId);
      if (currentPatient && currentPatient.status !== 'خارج العيادة') {
        const updatedPat = {
          ...currentPatient,
          status: 'خارج العيادة' as any,
          statusChangeTimes: { ...currentPatient.statusChangeTimes, left: new Date().toISOString() }
        };
        await savePatientToDatabase(uid, updatedPat);
      }

      if (waitingPatients.length > 0) {
        const nextPat = waitingPatients[0];
        const nextPatUpdated = {
          ...nextPat,
          status: 'فى غرفة الكشف' as any,
          statusChangeTimes: { ...nextPat.statusChangeTimes, examining: new Date().toISOString() }
        };
        await savePatientToDatabase(uid, nextPatUpdated);

        const queueNo = queueNumbers[nextPat.id] ?? null;
        await triggerActiveCallInDatabase(uid, {
          id: `call-${Date.now()}`,
          patientId: nextPat.id,
          patientName: nextPat.name,
          queueNo: queueNo,
          clinicName: localStorage.getItem('clinic_name') || 'عيادة الطب الشامل',
          timestamp: new Date().toISOString()
        });

        const nextStableId = String(nextPat.id || '').trim();
        if (!nextStableId) throw new Error('Cannot advance queue without canonical patientId');
        let existingMr = await getMedicalRecord(uid, nextStableId);
        if (!existingMr) {
           existingMr = createDefaultMedicalRecord(nextStableId, nextPat.name || 'بدون اسم', nextPat.dob, nextPat.gender, nextPat.age, nextPat.phone);
           await saveMedicalRecord(uid, existingMr);
           setCurrentRecord(existingMr);
        }
        setSelectedPatientId(nextStableId);
        setActiveTab('new_visit');
      }
    } catch (e) {
      console.error("Error concluding and calling next:", e);
    }
  };

  useEffect(() => {
    if (initialSelectedPatientId) {
      setSelectedPatientId(initialSelectedPatientId);
    }
  }, [initialSelectedPatientId]);

  // Loading & Sync States
  useEffect(() => {
    setVisibleLimit(50);
  }, [searchTerm, activeFilter]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  
  // New Patient Modal
  const [isAddPatientOpen, setIsAddPatientOpen] = useState(false);
  const [newPatientForm, setNewPatientForm] = useState({
    name: '',
    dob: '',
    gender: 'ذكر',
    phone: '',
    medical_history: '',
    chronic_diseases: '',
  });

  // Inline Manual Inputs
  const [manualChronic, setManualChronic] = useState('');
  const [manualSurgery, setManualSurgery] = useState('');
  const [isAddingAllergy, setIsAddingAllergy] = useState(false);
  const [manualAllergy, setManualAllergy] = useState('');
  const [isAddingAlert, setIsAddingAlert] = useState(false);
  const [manualAlert, setManualAlert] = useState('');

  const [manualLabName, setManualLabName] = useState('');
  const [manualLabResult, setManualLabResult] = useState('');
  const [manualMedName, setManualMedName] = useState('');
  const [manualMedDose, setManualMedDose] = useState('');
  const [isAddingChronic, setIsAddingChronic] = useState(false);
  const [isAddingSurgery, setIsAddingSurgery] = useState(false);
  const [isAddingLab, setIsAddingLab] = useState(false);
  const [isAddingMed, setIsAddingMed] = useState(false);

  // Edit Patient Info Modal
  const [isEditPatientOpen, setIsEditPatientOpen] = useState(false);
  const [editPatientForm, setEditPatientForm] = useState({
    name: '',
    dob: '',
    gender: 'ذكر',
    phone: '',
  });

  // File Upload Reference
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Preload Drug DB for fast autocomplete
  useEffect(() => {
    preloadDrugs();
  }, []);

  // EMR isolation: load only the explicitly selected patient.
  // Never materialize the full patient population as MedicalRecord state.
  const loadInitialEMR = async (forceSync = false) => {
    setIsLoading(true);
    try {
      const targetId = String(initialSelectedPatientId || selectedPatientId || '').trim();

      if (targetId) {
        let specificRecord: MedicalRecord | null = null;

        if (uid && uid !== 'local-user') {
          try {
            specificRecord = await getMedicalRecord(uid, targetId);
          } catch (e) {
            console.warn('Error loading selected patient EMR:', e);
          }
        }

        if (!specificRecord) {
          try {
            const leg = await getLegacyPatientRecord(targetId);
            if (leg) {
              const pKey = String(leg.patientId || targetId).trim();
              const vVisits = (Array.isArray(leg.visits) ? leg.visits : []).map((v: any, idx: number) => ({
                ...v,
                id: String(v?.id || v?.visitId || v?.visit_id || `legacy-v-${pKey}-${idx + 1}`),
                patientId: String(v?.patientId || v?.patient_id || pKey),
                date: v?.date || v?.visitDate || v?.visit_date || new Date().toISOString(),
                complaints: v?.complaints || (v?.complaint ? [v.complaint] : []),
                symptoms: v?.symptoms || [],
                diagnoses: v?.diagnoses || (v?.diagnosis ? [v.diagnosis] : []),
                vitals: v?.vitals || { bloodPressure: '', heartRate: '', respiratoryRate: '', temperature: '', spO2: '', weight: '', height: '', rbs: '' },
                prescriptions: v?.prescriptions || [],
                notes: v?.notes || ''
              }));
              specificRecord = {
                id: pKey,
                patientId: pKey,
                patientName: leg.patientName || leg.name || targetId,
                dob: leg.dob || '',
                gender: leg.gender || 'ذكر',
                phone: leg.phone || '',
                date: leg.date || new Date().toISOString(),
                lastModified: leg.lastModified || new Date().toISOString(),
                creatorId: 'legacy-archive',
                visits: vVisits,
                visitsCount: vVisits.length,
                activeMedications: [],
                labsAndScans: [],
                prescriptions: [],
                history: leg.history || { chronicDiseases: [], surgeries: [], familyHistory: [], smoking: null, work: '' },
                complaints: [],
                diagnoses: [],
                currentMedications: [],
                vitals: { bloodPressure: '', heartRate: '', respiratoryRate: '', temperature: '', spO2: '', weight: '', height: '', rbs: '' }
              } as MedicalRecord;
            }
          } catch (err) {
            console.error('Error loading selected legacy patient:', err);
          }
        }

        if (specificRecord) {
          const canonicalId = String(specificRecord.patientId || specificRecord.id || targetId).trim();
          specificRecord.patientId = canonicalId;
          specificRecord.id = canonicalId as any;
          if (!selectedPatientId || selectedPatientId !== canonicalId) {
            setSelectedPatientId(canonicalId);
          }
        }
      }

      setCurrentRecord(specificRecord);

      // Do not auto-select the first patient from a global EMR map.
      // The user must explicitly select a patient or Search must provide patientId.
    } catch (err) {
      console.error('Error initializing selected EMR record:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadInitialEMR();
  }, [uid, initialSelectedPatientId]);

  // On-demand full medical record / visits loader when selecting any patient
  useEffect(() => {
    if (!selectedPatientId) return;
    const cur = currentRecord;
    
    if (!cur || !cur.visits || cur.visits.length === 0 || cur.id?.startsWith('legacy-virtual-')) {
      getLegacyPatientRecord(selectedPatientId).then(fullRecord => {
        if (fullRecord) {
          setCurrentRecord(prev => {
            const existing = prev || {};
            const canonicalId = String(fullRecord.patientId || fullRecord.id || selectedPatientId).trim();
            return {
              ...existing, ...fullRecord, id: canonicalId, patientId: canonicalId,
              patientName: fullRecord.patientName || existing.patientName || selectedPatientId,
              visits: fullRecord.visits || (existing as any).visits || []
            } as MedicalRecord;
          });
        }
      }).catch(err => console.error("Error loading patient record on demand:", err));
    }
  }, [selectedPatientId]);

  // Real-time listener for the currently selected patient
  useEffect(() => {
    if (!uid || uid === 'local-user' || !selectedPatientId) return;
    const unsubscribe = listenToMedicalRecord(uid, selectedPatientId, (record: any) => {
      setCurrentRecord(record ? ({ ...record, patientId: String(record.patientId || selectedPatientId), id: String(record.patientId || selectedPatientId) } as MedicalRecord) : null);
    });
  

  return (
) => unsubscribe();
  }, [uid, selectedPatientId]);

  // Helper to create empty default record
  function createDefaultMedicalRecord(id: string, name: string, dob = '', gender = 'ذكر', age = '', phone = ''): MedicalRecord {
    return {
      id: `MR-${id}`,
      patientId: id,
      patientName: name,
      dob,
      gender,
      age,
      phone,
      date: new Date().toISOString(),
      complaints: [],
      diagnoses: [],
      currentMedications: [],
      activeMedications: [],
      labsAndScans: [],
      vitals: { bloodPressure: '', heartRate: '', respiratoryRate: '', temperature: '', spO2: '', weight: '', height: '', rbs: '' },
      prescriptions: [],
      creatorId: uid,
      visits: [],
      history: { chronicDiseases: [], surgeries: [], familyHistory: [], smoking: null, work: '' }
    };
  };

  // Convert raw JSON item from prompt reference to unified MedicalRecord
  const parseJsonItemToMedicalRecord = (raw: any): MedicalRecord => {
    const pId = raw.patient_id || raw.id || `P-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const pName = raw.name || raw.patientName || 'مريض غير مسمى';
    const pDob = raw.dob || '';
    const pGender = raw.gender || 'ذكر';
    const pMedicalHistory = raw.medical_history || raw.medicalHistory || '';

    // Convert raw visits array
    const visitsList: VisitRecord[] = (raw.visits || []).map((v: any, idx: number) => {
      const vId = v.visit_id || v.id || `V-${idx + 1}-${Date.now()}`;
      let vDate = new Date().toISOString();
      if (v.date) {
        try {
          const parsedD = new Date(v.date);
          if (!isNaN(parsedD.getTime())) vDate = parsedD.toISOString();
        } catch (e) {}
      }

      const complaints = v.complaint ? [v.complaint] : (v.complaints || []);
      const diagnoses = v.diagnosis ? [v.diagnosis] : (v.diagnoses || []);
      const notes = v.notes || '';
      
      // Parse prescription string or array
      let prescriptionText = v.prescription || v.prescriptionText || '';
      let prescriptionsArr = v.prescriptions || [];
      if (typeof v.prescription === 'string' && v.prescription.trim()) {
        const itemsList: PrescriptionItem[] = v.prescription.split('\n').filter(Boolean).map((line: string, i: number) => ({
          id: `rx-${vId}-${i}`,
          drugName: line.split(' - ')[0] || line,
          dose: line.split(' - ')[1] || '',
          duration: '',
          instructions: line
        }));
        prescriptionsArr = [{
          id: `rx-${vId}`,
          date: vDate,
          items: itemsList,
          notes: ''
        }];
      }

      return {
        id: vId,
        date: vDate,
        complaints,
        diagnoses,
        notes,
        prescriptionText,
        prescriptions: prescriptionsArr,
        vitals: v.vitals || { bloodPressure: '', heartRate: '', respiratoryRate: '', temperature: '', spO2: '', weight: '', height: '', rbs: '' }
      };
    });

    // Populate active medications from visits
    const activeMeds: ActiveMedication[] = [];
    visitsList.forEach(v => {
      if (v.prescriptions) {
        v.prescriptions.forEach(p => {
          p.items.forEach(item => {
            activeMeds.push({
              id: `med-${Date.now()}-${Math.random()}`,
              drugName: item.drugName,
              dose: item.dose,
              frequency: item.instructions || 'يومياً',
              startDate: v.date.split('T')[0],
              status: 'active',
              instructions: item.instructions
            });
          });
        });
      }
    });

    return {
      id: `MR-${pId}`,
      patientId: pId,
      patientName: pName,
      dob: pDob,
      gender: pGender,
      medicalHistory: pMedicalHistory,
      phone: raw.phone || '',
      age: raw.age || '',
      date: new Date().toISOString(),
      complaints: [],
      diagnoses: [],
      currentMedications: [],
      activeMedications: activeMeds,
      labsAndScans: raw.labsAndScans || [],
      vitals: { bloodPressure: '', heartRate: '', respiratoryRate: '', temperature: '', spO2: '', weight: '', height: '', rbs: '' },
      prescriptions: [],
      creatorId: uid,
      visits: visitsList,
      history: {
        chronicDiseases: pMedicalHistory ? pMedicalHistory.split('-').map((s: string) => s.trim()).filter(Boolean) : [],
        surgeries: raw.surgeries || [],
        familyHistory: [],
        smoking: null,
        work: ''
      }
    };
  };

  // Upload JSON File to قاعدة البيانات & الأرشيف المركزي
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsSyncing(true);
    setSyncMessage('جاري قراءة الملف وتجهيز الأرشيف...');

    try {
      // 1. Process directly through high-throughput legacy importer with live progress
      const importedCount = await importLegacyDBDirectlyFromJSON(file, uid, (done: number, total: number) => {
        setSyncMessage(`جاري حفظ ومزامنة السجلات... ${done.toLocaleString()} من ${total.toLocaleString()}`);
      });

      // 2. Update server count badge immediately
      const newServerCount = await getServerLegacyCount();
      setServerLegacyCount(newServerCount || importedCount);

      // Import is persistence-only. Never populate EMR state from the source file.
      // EMR records are loaded explicitly by patientId when the user opens a patient.
      setSyncMessage(`✅ تم بنجاح استيراد ورفع ${importedCount.toLocaleString()} مريض إلى PostgreSQL.`);
      setTimeout(() => setSyncMessage(null), 6000);
    } catch (err: any) {
      console.error('Error uploading JSON to database:', err);
      alert(`حدث خطأ أثناء استيراد الملف: ${err?.message || 'تأكد من صحة التنسيق.'}`);
      setSyncMessage('حدث خطأ أثناء الاستيراد.');
      setTimeout(() => setSyncMessage(null), 4000);
    } finally {
      setIsSyncing(false);
      if (event.target) event.target.value = '';
    }
  };


  const [serverLegacyCount, setServerLegacyCount] = useState<number>(0);

  // Auto-sync legacy archive on workspace open
  useEffect(() => {
    let mounted = true;
    getServerLegacyCount().then(c => {
      if (mounted) setServerLegacyCount(c);
    });

    autoSyncLegacyArchive((msg) => {
      if (mounted) setSyncMessage(msg);
    }).then(res => {
      if (mounted) {
        if (res.serverCount > 0) setServerLegacyCount(res.serverCount);
        if (res.action !== 'already-running' && res.action !== 'synced') {
          setTimeout(() => setSyncMessage(null), 4000);
        }
      }
    }).catch(() => {});

    return () => { mounted = false; };
  }, []);

  const handleSyncCloudToLocal = async () => {
    setIsSyncing(true);
    setSyncMessage('جاري مزامنة أرشيف المرضى مع السيرفر المركزي...');
    try {
      const res = await autoSyncLegacyArchive((msg) => setSyncMessage(msg));
      if (res.serverCount > 0) setServerLegacyCount(res.serverCount);
      setSyncMessage(`تمت المزامنة بنجاح! السيرفر يحتوي على (${res.serverCount || res.localCount}) مريض متاح لجميع الأجهزة.`);
      setTimeout(() => setSyncMessage(null), 4000);
    } catch (e) {
      console.error(e);
      setSyncMessage('فشلت عملية المزامنة.');
      setTimeout(() => setSyncMessage(null), 3000);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleForceUploadToServer = async () => {
    setIsSyncing(true);
    setSyncMessage('جاري رفع الأرشيف المحلي بالكامل إلى قاعدة بيانات السيرفر...');
    try {
      const res = await uploadLegacyDbToCloud(uid, (p) => {
        setSyncMessage(`جاري رفع الأرشيف للسيرفر... ${p}%`);
      });
      const count = await getServerLegacyCount();
      setServerLegacyCount(count);
      setSyncMessage(`تم رفع وتثبيت ${count} مريض في قاعدة بيانات السيرفر بنجاح! متاح الآن لجميع الأجهزة.`);
      setTimeout(() => setSyncMessage(null), 5000);
    } catch (e) {
      console.error(e);
      setSyncMessage('فشل الرفع إلى السيرفر.');
      setTimeout(() => setSyncMessage(null), 3000);
    } finally {
      setIsSyncing(false);
    }
  };

  // Load Demo Data directly into قاعدة البيانات
  const handleLoadDemoDataToDatabase = async () => {
    if (!window.confirm('هل ترغب في رفع وشحن البيانات المرفقة النموذجية (5 مرضى بكامل زياراتهم) إلى قاعدة بيانات قاعدة البيانات؟')) return;

    setIsSyncing(true);
    setSyncMessage('جاري شحن السجلات النموذجية إلى قاعدة البيانات...');
    
    try {
      let count = 0;
      let firstRecord: MedicalRecord | null = null;
      for (const item of DEMO_EMR_JSON) {
        const rec = parseJsonItemToMedicalRecord(item);
        await saveMedicalRecord(uid, rec);
        if (!firstRecord) firstRecord = rec;
        count++;
      }
      setCurrentRecord(firstRecord);
      setSelectedPatientId(firstRecord?.patientId || null);
      setSyncMessage(`تم شحن ${count} مرضى بنجاح إلى قاعدة البيانات!`);
      setTimeout(() => setSyncMessage(null), 4000);
    } catch (err) {
      console.error('Error loading demo data to قاعدة البيانات:', err);
      alert('حدث خطأ أثناء رفع البيانات النموذجية.');
    } finally {
      setIsSyncing(false);
    }
  };

  const [isSearchingDatabase, setIsSearchingDatabase] = useState(false);
  const [databaseSearchIds, setDatabaseSearchIds] = useState<string[] | null>(null);
  const [searchResultsMap, setSearchResultsMap] = useState<Record<string, any>>({});
  const searchAbortRef = useRef<AbortController | null>(null);

  // Server-side Search Effect: never materialize search hits as fake EMR records.
  useEffect(() => {
    const query = searchTerm.trim();

    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
      searchAbortRef.current = null;
    }

    if (query.length < 1) {
      setDatabaseSearchIds(null);
      setSearchResultsMap({});
      setIsSearchingDatabase(false);
      return;
    }

    const controller = new AbortController();
    searchAbortRef.current = controller;

    const delayDebounceFn = setTimeout(async () => {
      setIsSearchingDatabase(true);
      try {
        const unifiedResults = await searchPatientsUnified(query, 50, controller.signal);

        if (controller.signal.aborted) return;

        const resultMap: Record<string, any> = {};
        const ids: string[] = [];

        for (const item of unifiedResults) {
          const patientId = String(item?.patientId || '').trim();
          const name = String(item?.name || '').trim();
          if (!patientId || !name || resultMap[patientId]) continue;
          resultMap[patientId] = {
            id: patientId,
            patientId,
            patientName: name,
            dob: item?.dob || '',
            gender: item?.gender || 'ذكر',
            phone: item?.phone || '',
            visitsCount: Number(item?.visitCount || 0),
            isLegacy: !!item?.isLegacy
          };
          ids.push(patientId);
        }

        setSearchResultsMap(resultMap);
        setDatabaseSearchIds(ids.slice(0, 50));
      } catch (err: any) {
        if (err?.name !== 'AbortError' && !controller.signal.aborted) {
          console.error('Error searching records:', err);
          setDatabaseSearchIds([]);
        }
      } finally {
        if (!controller.signal.aborted) setIsSearchingDatabase(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchTerm, uid]);

  // Filter Patients List

  const filteredPatientKeys = useMemo(() => {
    const normSearchTokens = (searchTerm || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const keys = databaseSearchIds !== null
      ? databaseSearchIds
      : (searchTerm.trim() ? Object.keys(searchResultsMap) : (patients || []).slice(0, visibleLimit).map(p => p.id));
    return keys.filter(k => {
      const p = databaseSearchIds !== null ? searchResultsMap[k] : (patients || []).find(cp => cp.id === k);
      if (!p) return false;
      
      const pName = (p.patientName || '').toLowerCase();
      const pId = (p.patientId || '').toLowerCase();
      const pPhone = (p.phone || '').toLowerCase();

      const matchSearch = normSearchTokens.length === 0 ? true : normSearchTokens.every(token => {
         return pName.includes(token) || pId.includes(token) || pPhone.includes(token);
      });
      
      if (!matchSearch) return false;

      if (activeFilter === 'today') {
        // filter for patients with visit today or currently in the clinic active list
        const todayStr = getLocalDateString(new Date());
        
        // Also check if they are in the active clinic patients list (strict checking to keep them visible)
        const isCurrentlyInClinic = (patients || []).some(cp => cp && (cp.name || '').trim() && (cp.name || '').trim() === (p.patientName || '').trim());
        
        if (isCurrentlyInClinic) return true; // Always show active clinic patients in "Today" view!
        
        const hasVisitOrCreatedToday = p.visits?.some(v => v.date.startsWith(todayStr)) || p.date?.startsWith(todayStr);
        return hasVisitOrCreatedToday;
      }
      return true;
    });
  }, [searchResultsMap, databaseSearchIds, searchTerm, activeFilter, patients]);

  // Selected Record is the only EMR object retained in React state.

  // Add New Patient Handler
  const handleCreateNewPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPatientForm.name.trim()) return;

    const newId = `S-${Date.now().toString().slice(-4)}`;
    const newRecord = createDefaultMedicalRecord(
      newId, 
      newPatientForm.name.trim(), 
      newPatientForm.dob, 
      newPatientForm.gender, 
      '', 
      newPatientForm.phone
    );
    
    newRecord.medicalHistory = newPatientForm.medical_history;
    if (newPatientForm.chronic_diseases) {
      newRecord.history!.chronicDiseases = newPatientForm.chronic_diseases.split(',').map(s => s.trim()).filter(Boolean);
    }

    setIsSyncing(true);
    try {
      await saveMedicalRecord(uid, newRecord);
      addOrUpdateLegacyPatient(newRecord.patientName, { dob: newRecord.dob, gender: newRecord.gender, phone: newRecord.phone });
      setCurrentRecord(newRecord);
      setSelectedPatientId(newId);
      setIsAddPatientOpen(false);
      setNewPatientForm({ name: '', dob: '', gender: 'ذكر', phone: '', medical_history: '', chronic_diseases: '' });
      setSyncMessage('تم تسجيل المريض الجديد بنجاح وحفظه في قاعدة البيانات.');
      setTimeout(() => setSyncMessage(null), 3000);
    } catch (err) {
      console.error('Error saving patient to قاعدة البيانات:', err);
      alert('فشل حفظ المريض في قاعدة البيانات.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Update current record in state ONLY & LocalStorage
  const updateCurrentRecord = async (updated: MedicalRecord) => {
    updated.lastModified = new Date().toISOString();
    const pId = updated.patientId || selectedPatientId;
    if (!pId) return;
    setCurrentRecord(updated);
    
    // Auto-save to cloud database immediately to ensure data is not just cached locally
    if (uid && uid !== 'local-user') {
      try {
        await saveMedicalRecord(uid, updated);
      } catch (err) {
        console.error('Auto-save to cloud failed:', err);
      }
    }
  };

  const handleManualSync = async () => {
    if (!currentRecord) return;
    setIsSyncing(true);
    setSyncMessage('جاري المزامنة مع السحابة...');
    try {
      await saveMedicalRecord(uid, currentRecord);
      setSyncMessage('تم المزامنة بنجاح.');
      setTimeout(() => setSyncMessage(null), 3000);
    } catch (err: any) {
      console.error('قاعدة البيانات manual sync error:', err);
      if (err.message === "QuotaExceeded" || (err.message && err.message.includes('Quota'))) {
          alert("⚠️ تعذر حفظ السجل الطبي في قاعدة البيانات. لم يتم حفظ نسخة محلية بديلة.");
      } else {
          alert('حدث خطأ أثناء المزامنة مع السحابة.');
      }
      setSyncMessage(null);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleEditPatientInfoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentRecord || !editPatientForm.name.trim()) return;

    const updatedRecord = {
      ...currentRecord,
      patientName: editPatientForm.name.trim(),
      dob: editPatientForm.dob,
      gender: editPatientForm.gender,
      phone: editPatientForm.phone,
    };

    setIsSyncing(true);
    try {
      await updateCurrentRecord(updatedRecord);
      setIsEditPatientOpen(false);
      setSyncMessage('تم تحديث بيانات المريض بنجاح.');
      setTimeout(() => setSyncMessage(null), 3000);
    } catch (err) {
      console.error('Error updating patient in قاعدة البيانات:', err);
      alert('فشل تحديث بيانات المريض.');
    } finally {
      setIsSyncing(false);
    }
  };

  const WHO_STANDARDS = [
    { age: 0, w: 3.3, h: 50 },
    { age: 1, w: 9.5, h: 75 },
    { age: 2, w: 12.0, h: 87 },
    { age: 3, w: 14.3, h: 96 },
    { age: 4, w: 16.3, h: 103 },
    { age: 5, w: 18.3, h: 110 },
    { age: 6, w: 20.5, h: 116 },
    { age: 7, w: 22.9, h: 122 },
    { age: 8, w: 25.4, h: 128 },
    { age: 9, w: 28.1, h: 133 },
    { age: 10, w: 31.2, h: 138 },
    { age: 11, w: 34.6, h: 143 },
    { age: 12, w: 38.5, h: 149 }
  ];

  const getStandardForAge = (ageInYears: number) => {
    if (ageInYears <= 0) return WHO_STANDARDS[0];
    if (ageInYears >= 12) return WHO_STANDARDS[12];
    const lower = Math.floor(ageInYears);
    const upper = Math.ceil(ageInYears);
    if (lower === upper) return WHO_STANDARDS[lower];
    const frac = ageInYears - lower;
    return {
      w: +(WHO_STANDARDS[lower].w + (WHO_STANDARDS[upper].w - WHO_STANDARDS[lower].w) * frac).toFixed(1),
      h: +(WHO_STANDARDS[lower].h + (WHO_STANDARDS[upper].h - WHO_STANDARDS[lower].h) * frac).toFixed(1)
    };
  };

  const growthData = useMemo(() => {
    if (!currentRecord) return null;
    let isChild = false;
    let dobTime = currentRecord.dob ? new Date(currentRecord.dob).getTime() : null;
    if (isNaN(dobTime as number)) dobTime = null;
    
    if (dobTime) {
      const ageYrs = (Date.now() - dobTime) / (1000 * 60 * 60 * 24 * 365.25);
      if (ageYrs <= 12) isChild = true;
    } else if (currentRecord.age) {
      const m = currentRecord.age.match(/\d+/);
      if (m && parseInt(m[0], 10) <= 12) isChild = true;
    }

    if (!isChild) return null;

    const visits = [...(currentRecord.visits || [])].sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const data: any[] = [];

    const allEntries = visits.map(v => ({ date: v.date, vitals: v.vitals })).filter(v => v.vitals && (v.vitals.weight || v.vitals.height));
    if (currentRecord.vitals && (currentRecord.vitals.weight || currentRecord.vitals.height)) {
        const hasIt = allEntries.some(v => new Date(v.date).toDateString() === new Date(currentRecord.date).toDateString() && v.vitals.weight === currentRecord.vitals?.weight);
        if(!hasIt) {
            allEntries.push({ date: new Date().toISOString(), vitals: currentRecord.vitals });
        }
    }

    allEntries.forEach(entry => {
      const vTime = new Date(entry.date).getTime();
      let ageAtVisit = 0;
      if (dobTime) {
         ageAtVisit = (vTime - dobTime) / (1000 * 60 * 60 * 24 * 365.25);
      } else {
         const m = currentRecord.age.match(/\d+/);
         const currentAge = m ? parseInt(m[0],10) : 0;
         ageAtVisit = currentAge - ((Date.now() - vTime) / (1000 * 60 * 60 * 24 * 365.25));
      }

      ageAtVisit = Math.max(0, ageAtVisit);
      const std = getStandardForAge(ageAtVisit);
      const entryW = parseFloat(entry.vitals.weight || '');
      const entryH = parseFloat(entry.vitals.height || '');

      data.push({
        date: new Date(entry.date).toLocaleDateString('ar-EG', { month: 'short', year: 'numeric' }),
        ageFormatted: ageAtVisit.toFixed(1) + ' سنة',
        weight: isNaN(entryW) ? null : entryW,
        height: isNaN(entryH) ? null : entryH,
        standardWeight: std.w,
        standardHeight: std.h
      });
    });

    return data.length > 0 ? data : null;
  }, [currentRecord]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-slate-900 text-white p-8">
        <RefreshCw className="w-10 h-10 animate-spin text-emerald-400 mb-4" />
        <p className="font-bold text-lg">جاري تحميل سجلات المرضى الشاملة من قاعدة البيانات...</p>
      </div>
    );
  }

  return (
    <div className="flex h-full bg-slate-100 text-slate-800 font-sans overflow-hidden" dir="rtl">
      
      {/* 🟢 SIDEBAR: PATIENT DIRECTORY & ACTIONS */}
      <div className={`bg-white border-l border-slate-200 flex flex-col shrink-0 shadow-md z-20 transition-all duration-300 relative ${isSidebarOpen ? "w-80" : "w-0 overflow-hidden opacity-0"}`}>
        
        {/* Header Title */}
        <div className="p-4 bg-indigo-950 text-white flex items-center justify-between border-b border-indigo-900">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="font-black text-sm tracking-tight">سجل المرضى الشامل EMR</h2>
              <div className="flex items-center gap-2">
                <p className="text-[10px] text-indigo-300 font-bold">متزامن بالكامل مع قاعدة البيانات</p>
                <button 
                  onClick={() => loadInitialEMR(true)}
                  className="text-[9px] bg-indigo-800/50 hover:bg-indigo-700 px-1.5 py-0.5 rounded text-indigo-200 flex items-center gap-1 transition"
                  title="مزامنة مع السحابة يدوياً"
                >
                  <RefreshCw className={`w-2.5 h-2.5 ${isLoading ? 'animate-spin' : ''}`} />
                  مزامنة
                </button>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-indigo-200 hover:text-white rounded hover:bg-white/10 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Controls & JSON Importer */}
        <div className="p-3 bg-slate-50 border-b border-slate-200 space-y-2">
          <div className="flex gap-1.5">
            <button 
              onClick={() => setIsAddPatientOpen(true)}
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-3 rounded-lg text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
            >
              <Plus className="w-4 h-4" /> تسجيل مريض
            </button>

            <button 
              onClick={handleSyncCloudToLocal}
              disabled={isSyncing}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-3 rounded-lg text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
              title="مزامنة أرشيف الـ 17 ألف مريض وقاعدة البيانات مع السيرفر لجميع الأجهزة"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} /> 
              {serverLegacyCount > 0 ? `${serverLegacyCount.toLocaleString()} مريض ☁️` : 'مزامنة السيرفر'}
            </button>
            <button 
              onClick={handleForceUploadToServer}
              disabled={isSyncing}
              className="flex-none bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2 px-2.5 rounded-lg text-xs flex items-center justify-center shadow-sm transition"
              title="رفع الأرشيف بالكامل من هذا المتصفح إلى قاعدة بيانات السيرفر المركزي ليظهر في باقي الأجهزة"
            >
              <UploadCloud className="w-4 h-4" />
            </button>
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="flex-none bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-2 px-2.5 rounded-lg text-xs flex items-center justify-center shadow-sm transition"
              title="استيراد ملف JSON"
            >
              <FileSpreadsheet className="w-4 h-4" />
            </button>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileUpload} 
              accept=".json" 
              className="hidden" 
            />
          </div>

          <button 
            onClick={handleLoadDemoDataToDatabase}
            className="w-full bg-slate-200 hover:bg-slate-300 text-slate-800 font-black py-1.5 px-3 rounded-lg text-[11px] flex items-center justify-center gap-1.5 border border-slate-300 transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" /> شحن البيانات المرفقة النموذجية (5 مرضى)
          </button>

          {/* Search Box */}
          <div className="relative mt-2">
            <Search className="w-4 h-4 absolute right-3 top-2.5 text-slate-400" />
            <input 
              type="text"
              placeholder="بحث بالاسم، الكود، أو الهاتف..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-lg pr-9 pl-3 py-2 text-xs font-bold focus:ring-2 focus:ring-indigo-500 outline-none shadow-inner"
            />
          </div>

          {/* Filter Tabs */}
          <div className="flex bg-slate-200 p-0.5 rounded-lg text-[11px] font-bold">
            <button 
              onClick={() => setActiveFilter('all')}
              className={`flex-1 py-1 rounded-md transition ${activeFilter === 'all' ? 'bg-white text-indigo-900 shadow-sm' : 'text-slate-600'}`}
            >
              الكل ({databaseSearchIds !== null ? databaseSearchIds.length : patients.length})
            </button>
            <button 
              onClick={() => setActiveFilter('today')}
              className={`flex-1 py-1 rounded-md transition ${activeFilter === 'today' ? 'bg-white text-indigo-900 shadow-sm' : 'text-slate-600'}`}
            >
              مرضى اليوم
            </button>
          </div>
        </div>

        {/* Sync Status Banner */}
        {syncMessage && (
          <div className="bg-emerald-50 text-emerald-800 text-xs font-bold p-2.5 border-b border-emerald-200 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="leading-tight">{syncMessage}</span>
          </div>
        )}

        {/* Patient List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
          {filteredPatientKeys.length === 0 ? (
            <div className="text-center text-slate-400 text-xs py-10">لا توجد سجلات مطابقة</div>
          ) : (
            <>
            {filteredPatientKeys.slice(0, visibleLimit).map(key => {
              const p = databaseSearchIds !== null
                ? searchResultsMap[key]
                : ((patients || []).find(cp => cp.id === key));
              const isSelected = selectedPatientId === key;
              const visitCount = Array.isArray((p as any).visits) && (p as any).visits.length > 0
                ? (p as any).visits.length
                : Number((p as any).visitsCount || (p as any).visitCount || 0);
              const matchingClinicPatient = (patients || []).find(cp => cp && p.patientId && cp.id === p.patientId);
              const queueNo = matchingClinicPatient ? queueNumbers[matchingClinicPatient.id] : null;

              return (
                <div 
                  key={key}
                  onClick={() => setSelectedPatientId(key)}
                  className={`p-3 rounded-xl cursor-pointer transition border ${isSelected ? 'bg-indigo-50 border-indigo-400 shadow-sm' : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}
                >
                  <div className="flex justify-between items-start mb-1 gap-2">
                    <span className={`font-black text-xs truncate ${isSelected ? 'text-indigo-950' : 'text-slate-800'}`}>
                      {p.patientName || p.name || 'بدون اسم'}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {queueNo ? (
                        <span className="text-[9.5px] bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.5 rounded font-black">
                          دور #{queueNo}
                        </span>
                      ) : null}
                      <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono border border-slate-200">
                        #{p.patientId}
                      </span>
                    </div>
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-slate-500 font-bold">
                    <span>{p.gender || 'ذكر'} • {p.dob ? `تاريخ: ${p.dob}` : p.phone || 'بلا هاتف'}</span>
                    <span className="bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-full font-bold">
                      {visitCount} {visitCount === 1 ? 'زيارة' : 'زيارات'} 📜
                    </span>
                  </div>
                </div>
              );
            })}
            
            {filteredPatientKeys.length > visibleLimit && (
              <button
                onClick={() => setVisibleLimit(prev => prev + 50)}
                className="w-full py-2.5 mt-2 bg-indigo-50 hover:bg-indigo-100 border border-indigo-100 text-indigo-700 text-[11px] font-bold rounded-lg transition-colors flex items-center justify-center gap-1"
              >
                <span>إظهار المزيد (المتبقي: {filteredPatientKeys.length - visibleLimit})</span>
                <span className="text-[10px] text-indigo-500 opacity-80">(يتم عرض {visibleLimit} حالياً لتسريع الأداء)</span>
              </button>
            )}
            </>
          )}
        </div>
      </div>

      {/* 🔵 MAIN WORKSPACE AREA */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50">
        {/* Toggle Sidebar Button */}
        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="absolute top-1/2 -translate-y-1/2 bg-indigo-950 text-white p-1.5 rounded-l-lg shadow-lg z-[50] hover:bg-indigo-800 transition flex items-center justify-center cursor-pointer"
          style={{ right: isSidebarOpen ? '20rem' : '0' }}
          title={isSidebarOpen ? "إخفاء القائمة" : "إظهار القائمة"}
        >
          {isSidebarOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        
        {currentRecord ? (
          <>
            
            {/* Ultra-compact Header & Queue Indicator */}
            <div className="bg-white border-b border-slate-200 px-4 py-2 flex flex-col sm:flex-row sm:items-center justify-between shrink-0 shadow-sm gap-2 relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-black border border-indigo-100 shrink-0">
                  <User className="w-5 h-5 text-indigo-600" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-base font-black text-slate-900 leading-none">{currentRecord.patientName}</h1>
                    <span className="text-[10px] bg-indigo-50 text-indigo-700 font-bold px-1.5 py-0.5 rounded border border-indigo-100 font-mono">
                      #{currentRecord.patientId}
                    </span>
                    {(() => {
                      const matchP = (patients || []).find(cp => cp && (cp.name || '').trim() === (currentRecord.patientName || '').trim());
                      const qNo = matchP ? queueNumbers[matchP.id] : null;
                      if (!qNo) return null;
                      return (
                        <span className="bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-md font-black text-[10px] shadow-2xs">
                          رقم الدور لليوم: #{qNo}
                        </span>
                      );
                    })()}
                    <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-md font-black text-[10px]">
                      إجمالي الزيارات: {currentRecord.visits?.length || 0}
                    </span>
                    {/* Compact Queue Indicator */}
                    <div className="flex items-center gap-1.5 ml-1 bg-slate-50 px-2 py-0.5 rounded text-[10px] font-bold text-slate-600 border border-slate-200" title="عدد المرضى بالانتظار">
                      <Users className="w-3 h-3 text-slate-400" />
                      <span>{waitingPatients.length} انتظار</span>
                      {waitingPatients.length > 0 && (
                        <span className="text-indigo-600 mr-1 flex items-center gap-1">
                          <span className="animate-pulse w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span>
                          التالي: {waitingPatients[0].name}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-[10px] font-bold text-slate-500 mt-1.5">
                    <span>تاريخ الميلاد: {currentRecord.dob || '-'}</span>
                    <span>•</span>
                    <span>الجنس: {currentRecord.gender || '-'}</span>
                    <span>•</span>
                    <span>الهاتف: {currentRecord.phone || '-'}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button 
                  onClick={() => handleConcludeVisitAndCallNext(currentRecord.patientId)}
                  className="bg-sky-600 hover:bg-sky-700 text-white font-bold px-2.5 py-1.5 rounded-lg text-[10px] flex items-center gap-1 transition shadow-sm"
                  title="إنهاء زيارة المريض الحالي واستدعاء المريض التالي من طابور بوابة العيادة"
                >
                  <ArrowRightCircle className="w-3.5 h-3.5" /> إنهاء ودخول التالي
                </button>
                <button 
                  onClick={async () => {
                    if (activeTab === 'new_visit' && newVisitFormRef.current) {
                      // submitAndProceed saves locally and to cloud automatically via updateCurrentRecord
                      await newVisitFormRef.current.submitAndProceed();
                      // Don't call handleManualSync here because currentRecord state is stale
                      setSyncMessage('تم حفظ الزيارة بنجاح');
                      setTimeout(() => setSyncMessage(null), 3000);
                    } else {
                      handleManualSync();
                    }
                  }}
                  disabled={isSyncing}
                  className={`${isSyncing ? 'bg-slate-100 text-slate-400' : 'bg-emerald-600 hover:bg-emerald-700 text-white'} font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 transition shadow-sm`}
                >
                  <Save className="w-4 h-4" /> {isSyncing ? 'جاري الحفظ...' : (activeTab === 'new_visit' ? 'حفظ الزيارة' : 'حفظ التعديلات')}
                </button>
                <button 
                  onClick={() => {
                    setEditPatientForm({
                      name: currentRecord.patientName,
                      dob: currentRecord.dob || '',
                      gender: currentRecord.gender || 'ذكر',
                      phone: currentRecord.phone || ''
                    });
                    setIsEditPatientOpen(true);
                  }}
                  className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold px-2.5 py-1.5 rounded-lg text-[10px] flex items-center gap-1 transition border border-indigo-200"
                >
                  <Edit3 className="w-3.5 h-3.5" /> تعديل
                </button>
                <button 
                  onClick={() => setActiveTab('new_visit')}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-1.5 rounded-lg text-[10px] flex items-center gap-1 shadow-sm transition"
                >
                  <Stethoscope className="w-3.5 h-3.5" /> زيارة جديدة
                </button>
                <button 
                  onClick={() => printPatientSummaryReport(currentRecord)}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold px-2.5 py-1.5 rounded-lg text-[10px] flex items-center gap-1 transition"
                >
                  <Printer className="w-3.5 h-3.5" /> طباعة
                </button>
              </div>
            </div>

            {/* 🚨 CRITICAL ALERTS BANNER - Compact */}
            {((currentRecord.history?.allergies && currentRecord.history.allergies.length > 0) || 
               (currentRecord.history?.criticalAlerts && currentRecord.history.criticalAlerts.length > 0)) && (
              <div className="bg-rose-50 border-l-4 border-r-4 border-rose-500 p-2 px-4 flex items-start gap-2 shadow-sm mx-4 mt-3 rounded-lg">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="text-rose-800 font-bold text-xs">تنبيهات طبية حرجة (Allergies & Alerts)</h4>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {currentRecord.history?.allergies?.map((allergy, i) => (
                      <span key={'al-'+i} className="bg-rose-100 text-rose-900 px-1.5 py-0.5 rounded text-[10px] font-bold font-mono">حساسية: {allergy}</span>
                    ))}
                    {currentRecord.history?.criticalAlerts?.map((alert, i) => (
                      <span key={'ca-'+i} className="bg-amber-100 text-amber-900 border border-amber-200 px-1.5 py-0.5 rounded text-[10px] font-bold font-mono">تنبيه: {alert}</span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="bg-white border-b border-slate-200 px-4 pt-1 flex items-center gap-1 overflow-x-auto custom-scrollbar shrink-0 z-10">
              <button 
                onClick={() => setActiveTab('overview')}
                className={`py-2 px-3 font-black text-[11px] border-b-2 transition flex items-center gap-1.5 ${activeTab === 'overview' ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
              >
                <Activity className="w-3.5 h-3.5" /> النظرة العامة (Overview)
              </button>

              <button 
                onClick={() => setActiveTab('timeline')}
                className={`py-2 px-3 font-black text-[11px] border-b-2 transition flex items-center gap-1.5 ${activeTab === 'timeline' ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
              >
                <Clock className="w-3.5 h-3.5" /> الخط الزمني للزيارات ({currentRecord.visits?.length || 0})
              </button>

              <button 
                onClick={() => setActiveTab('labs')}
                className={`py-2 px-3 font-black text-[11px] border-b-2 transition flex items-center gap-1.5 ${activeTab === 'labs' ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
              >
                <FlaskConical className="w-3.5 h-3.5" /> المعمل والأشعة ({currentRecord.labsAndScans?.length || 0})
              </button>
              
              <button 
                onClick={() => setActiveTab('attachments')}
                className={`py-2 px-3 font-black text-[11px] border-b-2 transition flex items-center gap-1.5 ${activeTab === 'attachments' ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
              >
                <Paperclip className="w-3.5 h-3.5" /> المرفقات ({currentRecord.attachments?.length || 0})
              </button>

              <button 
                onClick={() => setActiveTab('new_visit')}
                className={`py-2 px-3 font-black text-[11px] border-b-2 transition flex items-center gap-1.5 ${activeTab === 'new_visit' ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
              >
                <Plus className="w-3.5 h-3.5 text-emerald-600" /> كتابة الروشتة
              </button>
            </div>
          {/* Tab Contents View */}
            <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-4 custom-scrollbar">
              
              {/* TAB 1: OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 w-full">
                  {/* ====== RIGHT COLUMN ====== */}
                  <div className="space-y-3">
                  {/* Current Complaint, Symptoms & Diagnosis */}
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-4 ">
                    <MultiTagAutocomplete 
                      label="الشكوى الرئيسية (Complaints)"
                      placeholder="ابحث وأضف شكوى... (مثال: ألم في البطن)"
                      values={currentRecord.complaints || []}
                      onChange={vals => updateCurrentRecord({ ...currentRecord, complaints: vals })}
                      suggestionsSource={customComplaints}
                      onAddNew={addCustomComplaint}
                    />

                    <MultiTagAutocomplete 
                      label="الأعراض (Symptoms)"
                      placeholder="ابحث وأضف عرض... (مثال: شحوب، إمساك)"
                      values={currentRecord.symptoms || []}
                      onChange={vals => updateCurrentRecord({ ...currentRecord, symptoms: vals })}
                      suggestionsSource={customSymptoms}
                      onAddNew={addCustomSymptom}
                    />

                    <MultiTagAutocomplete 
                      label="التشخيص الطبي (Diagnoses) - ICD-11"
                      placeholder="ابحث برمز ICD-11 أو اسم المرض (عربي/إنجليزي)..."
                      values={currentRecord.diagnoses || []}
                      onChange={vals => updateCurrentRecord({ ...currentRecord, diagnoses: vals })}
                      suggestionsSource={customDiagnoses}
                      onAddNew={addCustomDiagnosis}
                    />
                  </div>



                  </div>
                  {/* ====== MIDDLE COLUMN ====== */}
                  <div className="space-y-3">
                  {/* Chronic Diseases Card */}
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                    <h3 className="text-sm font-black text-indigo-950 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <ShieldAlert className="w-4 h-4 text-rose-600" /> الأمراض المزمنة (Chronic Diseases)
                    </h3>
                    <div className="space-y-4">
                      {/* Selected & Manual Input */}
                      <div className="flex flex-wrap gap-2">
                        {(currentRecord.history?.chronicDiseases || []).map((disease, idx) => (
                          <span key={idx} className="bg-rose-50 text-rose-800 border border-rose-200 px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm">
                            {disease}
                            <button 
                              onClick={() => {
                                const updatedDiseases = (currentRecord.history?.chronicDiseases || []).filter((_, i) => i !== idx);
                                updateCurrentRecord({ ...currentRecord, history: { ...(currentRecord.history || { chronicDiseases: [], surgeries: [], familyHistory: [], smoking: null, work: '' }), chronicDiseases: updatedDiseases } });
                              }} 
                              className="text-rose-400 hover:text-rose-700 hover:bg-rose-100 rounded-full w-4 h-4 flex items-center justify-center transition"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                        {!isAddingChronic ? (
                          <button 
                            onClick={() => setIsAddingChronic(true)}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1 rounded-lg text-xs font-bold transition border border-slate-300 shadow-sm flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" /> OTHER (يدوي)
                          </button>
                        ) : (
                          <form 
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (manualChronic.trim()) {
                                const updated = Array.from(new Set([...(currentRecord.history?.chronicDiseases || []), manualChronic.trim()]));
                                updateCurrentRecord({ ...currentRecord, history: { ...(currentRecord.history || { chronicDiseases: [], surgeries: [], familyHistory: [], smoking: null, work: '' }), chronicDiseases: updated } });
                                setManualChronic('');
                                setIsAddingChronic(false);
                              }
                            }}
                            className="flex items-center gap-1"
                          >
                            <input
                              type="text"
                              value={manualChronic}
                              onChange={e => setManualChronic(e.target.value)}
                              placeholder="اسم المرض..."
                              autoFocus
                              className="text-xs px-2 py-1 rounded-lg border border-slate-300 outline-none w-32"
                            />
                            <button type="submit" className="bg-emerald-100 text-emerald-800 px-2 py-1 rounded-lg text-xs font-bold">إضافة</button>
                            <button type="button" onClick={() => setIsAddingChronic(false)} className="bg-slate-100 text-slate-600 px-2 py-1 rounded-lg text-xs font-bold">إلغاء</button>
                          </form>
                        )}
                      </div>

                      {/* Quick Add Buttons */}
                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                        <div className="text-[10px] font-bold text-slate-400 mb-2">إضافة سريعة (Quick Add):</div>
                        <div className="flex flex-wrap gap-1.5">
                          {["DM", "HTN", "IHD", "Sinusitis", "Thyroid", "Asthma", "MASH", "Hepatic", "Disability", "Morbid Obesity"].map(condition => {
                            const isSelected = (currentRecord.history?.chronicDiseases || []).includes(condition);
                            return (
                              <button
                                key={condition}
                                onClick={() => {
                                  const current = currentRecord.history?.chronicDiseases || [];
                                  let updated;
                                  if (isSelected) {
                                    updated = current.filter(c => c !== condition);
                                  } else {
                                    updated = [...current, condition];
                                  }
                                  updateCurrentRecord({ ...currentRecord, history: { ...(currentRecord.history || { chronicDiseases: [], surgeries: [], familyHistory: [], smoking: null, work: '' }), chronicDiseases: updated } });
                                }}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition border ${
                                  isSelected 
                                    ? 'bg-rose-100 border-rose-300 text-rose-800' 
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100 hover:border-slate-300'
                                }`}
                              >
                                {condition}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Previous Surgeries Card */}
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                    <h3 className="text-sm font-black text-indigo-950 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <Heart className="w-4 h-4 text-amber-600" /> العمليات والجراحات السابقة (Surgeries)
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {(currentRecord.history?.surgeries || []).map((surgery, idx) => (
                        <span key={idx} className="bg-amber-50 text-amber-900 border border-amber-200 px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5">
                          {surgery}
                          <button 
                            onClick={() => {
                              const updatedSurgeries = (currentRecord.history?.surgeries || []).filter((_, i) => i !== idx);
                              updateCurrentRecord({ ...currentRecord, history: { ...(currentRecord.history || { chronicDiseases: [], surgeries: [], familyHistory: [], smoking: null, work: '' }), surgeries: updatedSurgeries } });
                            }} 
                            className="text-amber-500 hover:text-amber-800"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                      {!isAddingSurgery ? (
                        <button 
                          onClick={() => setIsAddingSurgery(true)}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1 rounded-lg text-xs font-bold transition border border-slate-300"
                        >
                          + إضافة عملية
                        </button>
                      ) : (
                        <form 
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (manualSurgery.trim()) {
                              const updated = [...(currentRecord.history?.surgeries || []), manualSurgery.trim()];
                              updateCurrentRecord({ ...currentRecord, history: { ...(currentRecord.history || { chronicDiseases: [], surgeries: [], familyHistory: [], smoking: null, work: '' }), surgeries: updated } });
                              setManualSurgery('');
                              setIsAddingSurgery(false);
                            }
                          }}
                          className="flex items-center gap-1"
                        >
                          <input
                            type="text"
                            value={manualSurgery}
                            onChange={e => setManualSurgery(e.target.value)}
                            placeholder="اسم العملية..."
                            autoFocus
                            className="text-xs px-2 py-1 rounded-lg border border-slate-300 outline-none w-32"
                          />
                          <button type="submit" className="bg-emerald-100 text-emerald-800 px-2 py-1 rounded-lg text-xs font-bold">حفظ</button>
                          <button type="button" onClick={() => setIsAddingSurgery(false)} className="bg-slate-100 text-slate-600 px-2 py-1 rounded-lg text-xs font-bold">إلغاء</button>
                        </form>
                      )}
                    </div>
                  </div>

                  
                  {/* Allergies & Alerts Card */}
                  <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-sm space-y-4">
                    <h3 className="text-sm font-black text-rose-900 flex items-center gap-2 border-b border-rose-100 pb-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600" /> الحساسية والتنبيهات الحرجة
                    </h3>
                    
                    <div className="space-y-3">
                      <div>
                        <span className="text-xs text-rose-700 font-bold mb-1 block">حساسية الأدوية أو الأطعمة (Allergies):</span>
                        <div className="flex flex-wrap gap-2">
                          {(currentRecord.history?.allergies || []).map((allergy, idx) => (
                            <span key={'al'+idx} className="bg-rose-50 text-rose-900 border border-rose-200 px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5">
                              {allergy}
                              <button onClick={() => {
                                  const updated = (currentRecord.history?.allergies || []).filter((_, i) => i !== idx);
                                  updateCurrentRecord({ ...currentRecord, history: { ...(currentRecord.history || { chronicDiseases: [], surgeries: [], familyHistory: [], smoking: null, work: '' }), allergies: updated } });
                                }} className="text-rose-500 hover:text-rose-800">×</button>
                            </span>
                          ))}
                          {!isAddingAllergy ? (
                            <button onClick={() => setIsAddingAllergy(true)} className="bg-slate-50 hover:bg-slate-100 text-slate-600 px-3 py-1 rounded-lg text-[11px] font-bold transition border border-slate-200">+ إضافة حساسية</button>
                          ) : (
                            <form onSubmit={(e) => {
                                e.preventDefault();
                                if (manualAllergy.trim()) {
                                  const updated = [...(currentRecord.history?.allergies || []), manualAllergy.trim()];
                                  updateCurrentRecord({ ...currentRecord, history: { ...(currentRecord.history || { chronicDiseases: [], surgeries: [], familyHistory: [], smoking: null, work: '' }), allergies: updated } });
                                  setManualAllergy('');
                                  setIsAddingAllergy(false);
                                }
                              }} className="flex items-center gap-1">
                              <input type="text" value={manualAllergy} onChange={e => setManualAllergy(e.target.value)} placeholder="مثال: بنسيلين..." autoFocus className="text-xs px-2 py-1 rounded-lg border border-rose-300 outline-none w-32 focus:ring-1 focus:ring-rose-500" />
                              <button type="submit" className="bg-rose-100 text-rose-800 px-2 py-1 rounded-lg text-[11px] font-bold">حفظ</button>
                              <button type="button" onClick={() => setIsAddingAllergy(false)} className="bg-slate-100 text-slate-600 px-2 py-1 rounded-lg text-[11px] font-bold">إلغاء</button>
                            </form>
                          )}
                        </div>
                      </div>

                      <div>
                        <span className="text-xs text-amber-700 font-bold mb-1 block">حالات طبية حرجة (Critical Alerts):</span>
                        <div className="flex flex-wrap gap-2">
                          {(currentRecord.history?.criticalAlerts || []).map((alert, idx) => (
                            <span key={'ca'+idx} className="bg-amber-50 text-amber-900 border border-amber-200 px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5">
                              {alert}
                              <button onClick={() => {
                                  const updated = (currentRecord.history?.criticalAlerts || []).filter((_, i) => i !== idx);
                                  updateCurrentRecord({ ...currentRecord, history: { ...(currentRecord.history || { chronicDiseases: [], surgeries: [], familyHistory: [], smoking: null, work: '' }), criticalAlerts: updated } });
                                }} className="text-amber-500 hover:text-amber-800">×</button>
                            </span>
                          ))}
                          {!isAddingAlert ? (
                            <button onClick={() => setIsAddingAlert(true)} className="bg-slate-50 hover:bg-slate-100 text-slate-600 px-3 py-1 rounded-lg text-[11px] font-bold transition border border-slate-200">+ إضافة تنبيه</button>
                          ) : (
                            <form onSubmit={(e) => {
                                e.preventDefault();
                                if (manualAlert.trim()) {
                                  const updated = [...(currentRecord.history?.criticalAlerts || []), manualAlert.trim()];
                                  updateCurrentRecord({ ...currentRecord, history: { ...(currentRecord.history || { chronicDiseases: [], surgeries: [], familyHistory: [], smoking: null, work: '' }), criticalAlerts: updated } });
                                  setManualAlert('');
                                  setIsAddingAlert(false);
                                }
                              }} className="flex items-center gap-1">
                              <input type="text" value={manualAlert} onChange={e => setManualAlert(e.target.value)} placeholder="مثال: سيولة الدم..." autoFocus className="text-xs px-2 py-1 rounded-lg border border-amber-300 outline-none w-32 focus:ring-1 focus:ring-amber-500" />
                              <button type="submit" className="bg-amber-100 text-amber-800 px-2 py-1 rounded-lg text-[11px] font-bold">حفظ</button>
                              <button type="button" onClick={() => setIsAddingAlert(false)} className="bg-slate-100 text-slate-600 px-2 py-1 rounded-lg text-[11px] font-bold">إلغاء</button>
                            </form>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>


                  </div>

                  {/* ====== LEFT COLUMN ====== */}
                  <div className="space-y-3">
                  {/* Recent Vitals Card */}
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                    <h3 className="text-xs font-black text-indigo-950 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <TrendingUp className="w-4 h-4 text-emerald-600" /> العلامات الحيوية الأخيرة (Vitals)
                    </h3>
                    {(() => {
                      let isChild = false;
                      if (currentRecord.dob) {
                        const dobDate = new Date(currentRecord.dob);
                        if (!isNaN(dobDate.getTime())) {
                          const age = new Date().getFullYear() - dobDate.getFullYear();
                          if (age <= 12) isChild = true;
                        }
                      } else if (currentRecord.age) {
                        const match = currentRecord.age.match(/\d+/);
                        if (match && parseInt(match[0], 10) <= 12) isChild = true;
                      }

                      return (
                        <div className="grid grid-cols-2 gap-3 text-[11px] font-bold">
                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                            <span className="text-slate-400 block text-[9px]">ضغط الدم BP</span>
                            <input type="text" placeholder="-" value={currentRecord.vitals?.bloodPressure || ''} onChange={e => updateCurrentRecord({ ...currentRecord, vitals: { ...(currentRecord.vitals || {}), bloodPressure: e.target.value } as any })} className="bg-transparent w-full text-slate-800 font-mono text-xs outline-none focus:border-b focus:border-emerald-300 transition" />
                          </div>
                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                            <span className="text-slate-400 block text-[9px]">النبض HR</span>
                            <input type="text" placeholder="-" value={currentRecord.vitals?.heartRate || ''} onChange={e => updateCurrentRecord({ ...currentRecord, vitals: { ...(currentRecord.vitals || {}), heartRate: e.target.value } as any })} className="bg-transparent w-full text-slate-800 font-mono text-xs outline-none focus:border-b focus:border-emerald-300 transition" />
                          </div>
                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                            <span className="text-slate-400 block text-[9px]">الحرارة Temp</span>
                            <input type="text" placeholder="-" value={currentRecord.vitals?.temperature || ''} onChange={e => updateCurrentRecord({ ...currentRecord, vitals: { ...(currentRecord.vitals || {}), temperature: e.target.value } as any })} className="bg-transparent w-full text-slate-800 font-mono text-xs outline-none focus:border-b focus:border-emerald-300 transition" />
                          </div>
                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                            <span className="text-slate-400 block text-[9px]">السكر العشوائي RBS</span>
                            <input type="text" placeholder="-" value={currentRecord.vitals?.rbs || ''} onChange={e => updateCurrentRecord({ ...currentRecord, vitals: { ...(currentRecord.vitals || {}), rbs: e.target.value } as any })} className="bg-transparent w-full text-slate-800 font-mono text-xs outline-none focus:border-b focus:border-emerald-300 transition" />
                          </div>
                          
                          {isChild && (
                            <>
                              <div className="bg-indigo-50 p-2.5 rounded-xl border border-indigo-200">
                                <span className="text-indigo-600 block text-[9px]">الوزن (كجم) Weight</span>
                                <input type="text" placeholder="الوزن بالكيلوجرام" value={currentRecord.vitals?.weight || ''} onChange={e => updateCurrentRecord({ ...currentRecord, vitals: { ...(currentRecord.vitals || {}), weight: e.target.value } as any })} className="bg-transparent w-full text-indigo-900 font-mono text-xs outline-none focus:border-b focus:border-indigo-400 transition" />
                              </div>
                              <div className="bg-indigo-50 p-2.5 rounded-xl border border-indigo-200">
                                <span className="text-indigo-600 block text-[9px]">الطول (سم) Height</span>
                                <input type="text" placeholder="الطول بالسنتيمتر" value={currentRecord.vitals?.height || ''} onChange={e => updateCurrentRecord({ ...currentRecord, vitals: { ...(currentRecord.vitals || {}), height: e.target.value } as any })} className="bg-transparent w-full text-indigo-900 font-mono text-xs outline-none focus:border-b focus:border-indigo-400 transition" />
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                  


                  <ChronicMedicationsCard 
                    record={currentRecord} 
                    updateRecord={updateCurrentRecord} 
                  />


                  {/* Medical History Card */}
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                    <h3 className="text-sm font-black text-indigo-950 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <FileText className="w-4 h-4 text-indigo-600" /> التاريخ المرضي العام (Medical History)
                    </h3>
                    <textarea 
                      rows={3}
                      value={currentRecord.medicalHistory || ''}
                      onChange={e => updateCurrentRecord({ ...currentRecord, medicalHistory: e.target.value })}
                      placeholder="اكتب التاريخ المرضي العام للمريض..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold leading-relaxed outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>



                  {/* Growth Chart Card (Children Only) */}
                  {growthData && (
                    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                      <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                        <h3 className="text-sm font-black text-indigo-950 flex items-center gap-2">
                          <BarChart2 className="w-4 h-4 text-indigo-600" /> منحنى النمو (Growth Chart)
                        </h3>
                        <div className="flex bg-slate-100 p-1 rounded-lg">
                          <button 
                            onClick={() => setGrowthChartType('weight')}
                            className={`px-3 py-1 text-xs font-bold rounded-md transition ${growthChartType === 'weight' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                          >
                            الوزن
                          </button>
                          <button 
                            onClick={() => setGrowthChartType('height')}
                            className={`px-3 py-1 text-xs font-bold rounded-md transition ${growthChartType === 'height' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                          >
                            الطول
                          </button>
                        </div>
                      </div>
                      
                      <div className="h-[250px] w-full mt-4" dir="ltr">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={growthData} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis 
                              dataKey="date" 
                              tick={{ fontSize: 10, fill: '#64748b' }} 
                              axisLine={{ stroke: '#e2e8f0' }}
                              tickLine={false}
                              dy={10}
                            />
                            <YAxis 
                              tick={{ fontSize: 10, fill: '#64748b' }} 
                              axisLine={false}
                              tickLine={false}
                              dx={-10}
                              domain={['auto', 'auto']}
                            />
                            <Tooltip 
                              contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                              labelStyle={{ fontWeight: 'bold', color: '#1e293b', marginBottom: '4px' }}
                              formatter={(value, name) => {
                                if (name === 'الطفل') return [`${value} ${growthChartType === 'weight' ? 'كجم' : 'سم'}`, 'المريض'];
                                if (name === 'المعدل الطبيعي') return [`${value} ${growthChartType === 'weight' ? 'كجم' : 'سم'}`, 'المعدل الطبيعي'];
                                return [value, name];
                              }}
                              labelFormatter={(label, payload) => {
                                if (payload && payload.length > 0) {
                                   return `${label} (العمر: ${payload[0].payload.ageFormatted})`;
                                }
                                return label;
                              }}
                            />
                            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                            
                            {growthChartType === 'weight' ? (
                              <>
                                <Line type="monotone" name="الطفل" dataKey="weight" stroke="#6366f1" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} />
                                <Line type="monotone" name="المعدل الطبيعي" dataKey="standardWeight" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                              </>
                            ) : (
                              <>
                                <Line type="monotone" name="الطفل" dataKey="height" stroke="#10b981" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} />
                                <Line type="monotone" name="المعدل الطبيعي" dataKey="standardHeight" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                              </>
                            )}
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}
                  </div>
                </div>
              )}
              {/* TAB 2: TIMELINE */}
              {activeTab === 'timeline' && (
                <div className="max-w-6xl mx-auto space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                    <h3 className="text-base font-black text-indigo-950 flex items-center gap-2">
                      <Clock className="w-5 h-5 text-indigo-600" /> السرد التاريخي للزيارات (Chronological Timeline)
                    </h3>
                    <span className="text-xs font-bold bg-indigo-50 text-indigo-800 px-3 py-1 rounded-full font-mono border border-indigo-200">
                      إجمالي الزيارات: {currentRecord.visits?.length || 0}
                    </span>
                  </div>

                  {/* Medical History Summary for Timeline */}
                  {(currentRecord.history?.chronicDiseases?.length || currentRecord.history?.surgeries?.length || currentRecord.medicalHistory) ? (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col md:flex-row md:items-start gap-4 mb-4">
                      <div className="shrink-0 bg-amber-100 p-2 rounded-lg">
                        <Activity className="w-5 h-5 text-amber-600" />
                      </div>
                      <div className="space-y-3 flex-1 text-xs">
                        {currentRecord.medicalHistory && (
                           <div>
                             <span className="font-black text-amber-900 block mb-1">التاريخ الطبي المختصر:</span>
                             <p className="text-amber-800 font-medium leading-relaxed">{currentRecord.medicalHistory}</p>
                           </div>
                        )}
                        {currentRecord.history?.chronicDiseases && currentRecord.history.chronicDiseases.length > 0 && (
                          <div>
                            <span className="font-black text-amber-900 block mb-1">الأمراض المزمنة:</span>
                            <div className="flex flex-wrap gap-1.5">
                              {currentRecord.history.chronicDiseases.map((disease, i) => (
                                <span key={i} className="bg-white border border-amber-200 text-amber-800 px-2 py-0.5 rounded-full font-bold">{disease}</span>
                              ))}
                            </div>
                          </div>
                        )}
                        {currentRecord.activeMedications && currentRecord.activeMedications.length > 0 && (
                          <div>
                            <span className="font-black text-amber-900 block mb-1">الأدوية المزمنة:</span>
                            <div className="flex flex-wrap gap-1.5">
                              {currentRecord.activeMedications.map((med, i) => (
                                <span key={i} className="bg-white border border-amber-200 text-amber-800 px-2 py-0.5 rounded-full font-bold">{med.drugName}</span>
                              ))}
                            </div>
                          </div>
                        )}
                        {currentRecord.history?.surgeries && currentRecord.history.surgeries.length > 0 && (
                          <div>
                            <span className="font-black text-amber-900 block mb-1">العمليات الجراحية / العلاجات السابقة:</span>
                            <div className="flex flex-wrap gap-1.5">
                              {currentRecord.history.surgeries.map((surgery, i) => (
                                <span key={i} className="bg-white border border-amber-200 text-amber-800 px-2 py-0.5 rounded-full font-bold">{surgery}</span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null}

                  {(!currentRecord.visits || currentRecord.visits.length === 0) ? (
                    <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-400 font-bold">
                      لا توجد زيارات مسجلة لهذا المريض حتى الآن.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6">
                      {[...(currentRecord.visits)].reverse().map((visit, idx) => {
                        const visitSeqNumber = (currentRecord.visits?.length || 0) - idx;
                        return (
                        <div key={visit.id || idx} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-indigo-300 transition flex flex-col h-full">
                          
                          {/* Visit Header */}
                          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-100 pb-3 mb-3 gap-3">
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-2">
                                <span className="bg-indigo-600 text-white font-black text-[11px] px-2 py-0.5 rounded-md shadow-2xs">
                                  الزيارة #{visitSeqNumber}
                                </span>
                                <span className="font-black text-sm text-indigo-950 block" dir="rtl">
                                  📅 {visit.date ? (isNaN(new Date(visit.date).getTime()) ? visit.date.split('T')[0] : new Date(visit.date).toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })) : 'تاريخ غير محدد'}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-400 font-mono">كود الزيارة: #{visit.id}</span>
                            </div>
                            <button 
                              onClick={() => printSingleVisitPrescription(currentRecord, visit)}
                              className="text-xs shrink-0 font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100 flex items-center gap-1.5 transition-colors"
                            >
                              <Printer className="w-3.5 h-3.5" /> طباعة الروشتة
                            </button>
                          </div>

                          {/* Vitals Summary if available */}
                          {visit.vitals && Object.values(visit.vitals).some(v => v) && (
                            <div className="flex flex-wrap gap-2 mb-3 bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-[11px] font-bold text-slate-700">
                              {visit.vitals.bloodPressure && <span>🩺 ضغط: {visit.vitals.bloodPressure}</span>}
                              {visit.vitals.heartRate && <span>💓 نبض: {visit.vitals.heartRate}</span>}
                              {visit.vitals.temperature && <span>🌡️ حرارة: {visit.vitals.temperature}°</span>}
                              {visit.vitals.rbs && <span>🩸 سكر: {visit.vitals.rbs}</span>}
                              {visit.vitals.weight && <span>⚖️ وزن: {visit.vitals.weight} كجم</span>}
                            </div>
                          )}

                          {/* Visit Details Grid */}
                          <div className="grid grid-cols-1 gap-4 text-xs font-bold flex-1">
                            {visit.complaints && visit.complaints.length > 0 && (
                              <div className="bg-rose-50/60 p-3 rounded-xl border border-rose-100">
                                <span className="text-[10px] text-rose-700 block font-black mb-1">الشكوى الطبية (Complaint)</span>
                                <p className="text-slate-800 leading-relaxed">{visit.complaints.join('، ')}</p>
                              </div>
                            )}

                            {visit.diagnoses && visit.diagnoses.length > 0 && (
                              <div className="bg-indigo-50/60 p-3 rounded-xl border border-indigo-100">
                                <span className="text-[10px] text-indigo-700 block font-black mb-1">التشخيص (Diagnosis)</span>
                                <p className="text-slate-800 leading-relaxed">{visit.diagnoses.join('، ')}</p>
                              </div>
                            )}

                            {visit.notes && (
                              <div className="bg-amber-50/60 p-3 rounded-xl border border-amber-100">
                                <span className="text-[10px] text-amber-800 block font-black mb-1">الملاحظات والتعليمات</span>
                                <p className="text-slate-800 whitespace-pre-wrap">{visit.notes}</p>
                              </div>
                            )}

                            {(visit.prescriptionText || (visit.prescriptions && visit.prescriptions.length > 0)) && (
                              <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-100 space-y-2 mt-auto">
                                <span className="text-[10px] text-emerald-800 block font-black">الوصفة الطبية (Prescription)</span>
                                {visit.prescriptionText ? (
                                  <pre className="text-slate-800 font-sans text-xs whitespace-pre-wrap leading-relaxed">
                                    {visit.prescriptionText}
                                  </pre>
                                ) : (
                                  visit.prescriptions?.map((rx, rIdx) => (
                                    <div key={rIdx} className="space-y-1">
                                      {rx.items.map((item, iIdx) => (
                                        <div key={iIdx} className="flex flex-col sm:flex-row sm:justify-between text-xs border-b border-emerald-200/50 pb-1.5 gap-1">
                                          <span className="font-black text-emerald-950">💊 {item.drugName}</span>
                                          <span className="text-emerald-800 font-mono sm:text-left">{item.dose} {item.instructions}</span>
                                        </div>
                                      ))}
                                    </div>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );})}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: LABS & SCANS */}
              {activeTab === 'labs' && (
                <LabsScansRequestTab 
                  record={currentRecord} 
                  updateRecord={updateCurrentRecord} 
                />
              )}

              {/* TAB 5: NEW VISIT REGISTRATION FORM */}
              
              {/* TAB 4.5: ATTACHMENTS */}
              {activeTab === 'attachments' && (
                <AttachmentsTab 
                  record={currentRecord} 
                  updateRecord={updateCurrentRecord} 
                  uid={uid}
                />
              )}

{activeTab === 'new_visit' && (
                <NewVisitRegistrationForm 
                  ref={newVisitFormRef}
                  key={currentRecord.patientId}
                  patient={currentRecord}
                  onSaveVisit={async (visitData) => {
                    const updatedVisits = [...(currentRecord.visits || []), visitData];
                    const updatedRecord = {
                      ...currentRecord,
                      visits: updatedVisits,
                      lastModified: new Date().toISOString()
                    };
                    await updateCurrentRecord(updatedRecord);
                    setActiveTab('timeline');
                  }}
                />
              )}

            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8">
            <User className="w-16 h-16 mb-4 text-slate-300" />
            <p className="font-bold text-base">الرجاء اختيار مريض من القائمة الجانبية لعرض وتحديث ملفه الطبي</p>
          </div>
        )}

      </div>

      {/* 🟡 MODAL: ADD NEW PATIENT */}
      {isAddPatientOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4" dir="rtl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-indigo-950 text-base">تسجيل مريض جديد في النظام EMR</h3>
              <button onClick={() => setIsAddPatientOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewPatient} className="space-y-3 text-xs font-bold">
              <div>
                <label className="block text-slate-600 mb-1">اسم المريض الرباعي *</label>
                <input 
                  type="text" 
                  required
                  placeholder="مثال: أحمد محمد علي"
                  value={newPatientForm.name}
                  onChange={e => setNewPatientForm({ ...newPatientForm, name: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl p-2.5 outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 mb-1">تاريخ الميلاد</label>
                  <input 
                    type="date" 
                    value={newPatientForm.dob}
                    onChange={e => setNewPatientForm({ ...newPatientForm, dob: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-2.5 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">الجنس</label>
                  <select 
                    value={newPatientForm.gender}
                    onChange={e => setNewPatientForm({ ...newPatientForm, gender: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-2.5 outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="ذكر">ذكر</option>
                    <option value="أنثى">أنثى</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 mb-1">رقم الهاتف</label>
                <input 
                  type="tel" 
                  placeholder="010XXXXXXXX"
                  value={newPatientForm.phone}
                  onChange={e => setNewPatientForm({ ...newPatientForm, phone: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl p-2.5 outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-600 mb-1">التاريخ المرضي العام</label>
                <textarea 
                  rows={2}
                  placeholder="ملاحظات سريعة..."
                  value={newPatientForm.medical_history}
                  onChange={e => setNewPatientForm({ ...newPatientForm, medical_history: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl p-2.5 outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button 
                  type="button" 
                  onClick={() => setIsAddPatientOpen(false)}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold px-4 py-2 rounded-xl"
                >
                  إلغاء
                </button>
                <button 
                  type="submit" 
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2 rounded-xl shadow-md"
                >
                  حفظ وتسجيل
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Patient Info Modal */}
      {isEditPatientOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="bg-indigo-950 p-4 flex justify-between items-center text-white">
              <h2 className="font-black flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-indigo-400" /> تعديل بيانات المريض
              </h2>
              <button onClick={() => setIsEditPatientOpen(false)} className="hover:text-indigo-200 transition">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleEditPatientInfoSubmit} className="p-6 space-y-4 text-xs font-bold">
              <div>
                <label className="block text-slate-600 mb-1">اسم المريض (رباعي) *</label>
                <input 
                  type="text" 
                  required 
                  value={editPatientForm.name}
                  onChange={e => setEditPatientForm({ ...editPatientForm, name: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl p-2.5 outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1">تاريخ الميلاد / العمر</label>
                  <input 
                    type="text" 
                    placeholder="YYYY-MM-DD / 35 سنة"
                    value={editPatientForm.dob}
                    onChange={e => setEditPatientForm({ ...editPatientForm, dob: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-2.5 outline-none focus:ring-2 focus:ring-indigo-500 text-left font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">الجنس</label>
                  <select 
                    value={editPatientForm.gender}
                    onChange={e => setEditPatientForm({ ...editPatientForm, gender: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-2.5 outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="ذكر">ذكر</option>
                    <option value="أنثى">أنثى</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 mb-1">رقم الهاتف</label>
                <input 
                  type="tel" 
                  placeholder="010XXXXXXXX"
                  value={editPatientForm.phone}
                  onChange={e => setEditPatientForm({ ...editPatientForm, phone: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl p-2.5 outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button 
                  type="button" 
                  onClick={() => setIsEditPatientOpen(false)}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold px-4 py-2 rounded-xl"
                >
                  إلغاء
                </button>
                <button 
                  type="submit" 
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-5 py-2 rounded-xl shadow-md"
                >
                  حفظ التعديلات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};


const SCAN_CATEGORIES = {
  'الأشعة السينية (X-Ray)': [
    'اشعة عادية على القدم (اليمنى - اليسرى ) جانبى',
    'CHEST X-RAY'
  ],
  'الأشعة المقطعية (CT)': [
    'CT CHEST (WITH- WITHOUT) CONTRAST',
    'CT ENTERO',
    'CT STONE PROTOCOL',
    'CT ABD WITH CONTRAST',
    'CT ANGIOGRAPHY'
  ],
  'الموجات الصوتية (US)': [
    'US ABD & PELVIS',
    'US PELVIS',
    'US INGUINAL REGION',
    'US ABD WALL',
    'US ABD URGENT CASE'
  ],
  'أخرى': [
    'ECHO',
    'STRESS TEST'
  ]
};


// Tab for requesting labs and scans

// Tab for Active Medications
const ChronicMedicationsCard = ({ record, updateRecord }: { record: MedicalRecord, updateRecord: (rec: MedicalRecord) => void }) => {
  const [medQuery, setMedQuery] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [dose, setDose] = useState('');
  
  const doseInputRef = useRef<HTMLInputElement>(null);
  const medInputRef = useRef<HTMLInputElement>(null);
  
  useEffect(() => {
    if (medQuery.trim().length > 0) {
      searchDrugs(medQuery).then(res => {
        setSuggestions(res.slice(0, 8));
        setShowSuggestions(true);
        setSelectedIndex(-1);
      });
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
      setSelectedIndex(-1);
    }
  }, [medQuery]);

  const addMedication = async (name: string, doseText: string) => {
    if (!name.trim()) return;
    
    if (!suggestions.some(s => s.commercialNameEn.toLowerCase() === name.trim().toLowerCase())) {
      saveCustomDrug(name.trim()).catch(console.error);
    }

    const newMed: ActiveMedication = {
      id: `med-${Date.now()}`,
      drugName: name.trim(),
      dose: doseText.trim() || '',
      frequency: 'يومياً',
      startDate: new Date().toISOString().split('T')[0],
      status: 'active'
    };
    const updated = [...(record.activeMedications || []), newMed];
    updateRecord({ ...record, activeMedications: updated });
    
    setMedQuery('');
    setDose('');
    setSuggestions([]);
    setShowSuggestions(false);
    setSelectedIndex(-1);
    
    // Focus back to medication input to add another quickly
    setTimeout(() => {
      medInputRef.current?.focus();
    }, 50);
  };

  const removeMed = (idx: number) => {
    const updated = record.activeMedications?.filter((_, i) => i !== idx);
    updateRecord({ ...record, activeMedications: updated });
  };

  const toggleStatus = (idx: number) => {
    const updated = [...(record.activeMedications || [])];
    updated[idx] = { ...updated[idx], status: updated[idx].status === 'active' ? 'stopped' : 'active' };
    updateRecord({ ...record, activeMedications: updated });
  };

  const handleMedKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) {
      if (e.key === 'Enter' && medQuery.trim()) {
        e.preventDefault();
        doseInputRef.current?.focus();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev > 0 ? prev - 1 : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < suggestions.length) {
        setMedQuery(suggestions[selectedIndex].commercialNameEn);
        setShowSuggestions(false);
      }
      setTimeout(() => {
        doseInputRef.current?.focus();
      }, 50);
    }
  };

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4 col-span-1 md:col-span-2">
      <div className="flex justify-between items-center border-b border-slate-100 pb-2">
        <h3 className="text-sm font-black text-indigo-950 flex items-center gap-2">
          <Pill className="w-4 h-4 text-indigo-600" /> الأدوية المزمنة للمريض (Chronic Medications)
        </h3>
        <button 
          onClick={() => {
            setIsAdding(!isAdding);
            if (!isAdding) {
              setTimeout(() => medInputRef.current?.focus(), 50);
            }
          }}
          className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 transition"
        >
          {isAdding ? 'إلغاء' : '+ إضافة دواء'}
        </button>
      </div>

      {isAdding && (
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 relative mb-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 relative z-20">
            <div className="relative">
              <label className="text-[10px] font-bold text-slate-500 mb-1 block">اسم الدواء</label>
              <input
                ref={medInputRef}
                type="text"
                value={medQuery}
                onChange={e => setMedQuery(e.target.value)}
                onFocus={() => { if(medQuery) setShowSuggestions(true); }}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                onKeyDown={handleMedKeyDown}
                placeholder="ابحث عن الدواء... (اكتب أول حرف)"
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:border-indigo-500 outline-none font-bold shadow-inner"
              />
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-2xl z-[100] max-h-60 overflow-y-auto">
                  {suggestions.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      onMouseDown={(e) => {
                        // Use onMouseDown instead of onClick to prevent onBlur from firing first
                        e.preventDefault(); 
                        setMedQuery(s.commercialNameEn);
                        setShowSuggestions(false);
                        doseInputRef.current?.focus();
                      }}
                      className={`w-full text-right p-3 border-b border-slate-50 last:border-0 text-sm font-bold flex justify-between items-center transition ${i === selectedIndex ? 'bg-indigo-100 text-indigo-900' : 'hover:bg-indigo-50 text-indigo-900'}`}
                    >
                      <span>{s.commercialNameEn}</span>
                      <span className="text-[10px] text-slate-400 font-normal">{s.drugClass || s.dosageForm}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 mb-1 block">الجرعة (اختياري)</label>
              <input
                ref={doseInputRef}
                type="text"
                value={dose}
                onChange={e => setDose(e.target.value)}
                placeholder="مثال: قرص كل 12 ساعة (ثم اضغط Enter للحفظ)"
                onKeyDown={e => { if (e.key === 'Enter') addMedication(medQuery, dose); }}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:border-indigo-500 outline-none font-bold shadow-inner"
              />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <button
              onClick={() => addMedication(medQuery, dose)}
              disabled={!medQuery.trim()}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold px-4 py-2 rounded-xl text-xs transition shadow-sm"
            >
              حفظ الإضافة (Enter)
            </button>
          </div>
        </div>
      )}

      {(!record.activeMedications || record.activeMedications.length === 0) ? (
        <div className="text-center p-6 text-slate-400 font-bold text-sm bg-slate-50 rounded-xl border border-dashed border-slate-200">
          لا توجد أدوية مزمنة مسجلة حالياً.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {record.activeMedications.map((med, idx) => (
            <div key={med.id || idx} className={`p-2.5 rounded-lg border ${med.status === 'active' ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-50 border-slate-200 opacity-70'} relative group transition-all`}>
              <div className="flex justify-between items-start mb-1.5 pr-5">
                <h4 className="font-black text-[11px] text-indigo-950 flex-1 leading-tight">{med.drugName}</h4>
                <button 
                  onClick={() => removeMed(idx)}
                  className="text-slate-300 hover:text-rose-500 hover:bg-rose-50 p-0.5 rounded transition absolute right-1.5 top-1.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <p className="text-[10px] text-slate-500 font-bold mb-2 leading-tight">{med.dose || 'بدون جرعة'}</p>
              
              <div className="flex justify-between items-center mt-auto border-t border-slate-100 pt-1.5">
                <span className="text-[8px] font-mono text-slate-400">{med.startDate || '-'}</span>
                <button 
                  onClick={() => toggleStatus(idx)}
                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1 transition ${med.status === 'active' ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100' : 'text-rose-700 bg-rose-50 hover:bg-rose-100'}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${med.status === 'active' ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                  {med.status === 'active' ? 'نشط' : 'موقوف'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const LabsScansRequestTab = ({ record, updateRecord }: { record: MedicalRecord, updateRecord: (rec: MedicalRecord) => void }) => {
  const [innerTab, setInnerTab] = useState<'requests' | 'results'>('results');
  
  // Requests State
  const [labSearch, setLabSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('الأشعة السينية (X-Ray)');
  const requestedLabs = record.requestedLabs || [];
  const requestedScans = record.requestedScans || [];

  const filteredLabs = useMemo(() => {
    if (!labSearch.trim()) return [];
    return LAB_TESTS_REFERENCE.filter(t => t.name.toLowerCase().includes(labSearch.toLowerCase()));
  }, [labSearch]);

  const addLab = (labName: string) => {
    if (!labName.trim()) return;
    if (!requestedLabs.includes(labName)) updateRecord({ ...record, requestedLabs: [...requestedLabs, labName] });
    setLabSearch('');
  };
  const removeLab = (idx: number) => updateRecord({ ...record, requestedLabs: requestedLabs.filter((_, i) => i !== idx) });
  const addScan = (scanName: string) => {
    if (!scanName.trim()) return;
    if (!requestedScans.includes(scanName)) updateRecord({ ...record, requestedScans: [...requestedScans, scanName] });
  };
  const removeScan = (idx: number) => updateRecord({ ...record, requestedScans: requestedScans.filter((_, i) => i !== idx) });

  // Results State
  const results = record.labsAndScans || [];
  const [newRes, setNewRes] = useState({ date: new Date().toISOString().split('T')[0], testName: '', resultValue: '', unit: '', notes: '' });
  
  // Extract unique tests that have numeric results for charting
  const uniqueNumericTests = Array.from(new Set(results.filter(r => !isNaN(parseFloat(r.resultValue))).map(r => r.testName)));
  const [chartTest, setChartTest] = useState<string>(uniqueNumericTests[0] || '');

  useEffect(() => {
    if (!chartTest && uniqueNumericTests.length > 0) setChartTest(uniqueNumericTests[0]);
  }, [uniqueNumericTests, chartTest]);

  const handleAddResult = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRes.testName || !newRes.resultValue) return;
    const newEntry: LabScanRecord = {
      id: `RES-${Date.now()}`,
      date: newRes.date,
      testName: newRes.testName,
      category: 'lab',
      resultValue: newRes.resultValue,
      unit: newRes.unit,
      notes: newRes.notes
    };
    updateRecord({ ...record, labsAndScans: [...results, newEntry] });
    setNewRes({ date: new Date().toISOString().split('T')[0], testName: '', resultValue: '', unit: '', notes: '' });
  };

  const deleteResult = (id: string) => {
    updateRecord({ ...record, labsAndScans: results.filter(r => r.id !== id) });
  };

  const chartData = useMemo(() => {
    if (!chartTest) return [];
    return results
      .filter(r => r.testName === chartTest && !isNaN(parseFloat(r.resultValue)))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map(r => ({
        date: r.date.split('T')[0],
        value: parseFloat(r.resultValue)
      }));
  }, [results, chartTest]);

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap justify-between items-center border-b border-slate-200 pb-3 gap-3">
        <h3 className="text-lg font-black text-indigo-950 flex items-center gap-2">
          <Activity className="w-6 h-6 text-indigo-600" /> المعمل والأشعة
        </h3>
        <div className="flex bg-slate-100 p-1 rounded-xl">
          <button 
            onClick={() => setInnerTab('results')}
            className={`px-4 py-1.5 text-xs font-bold rounded-lg transition ${innerTab === 'results' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            النتائج والمقارنة
          </button>
          <button 
            onClick={() => setInnerTab('requests')}
            className={`px-4 py-1.5 text-xs font-bold rounded-lg transition ${innerTab === 'requests' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            طلب فحوصات جديدة
          </button>
        </div>
      </div>

      {innerTab === 'results' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Input Form */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm md:col-span-1">
              <h4 className="font-bold text-indigo-900 mb-4 border-b border-slate-100 pb-2">إضافة نتيجة تحليل</h4>
              <form onSubmit={handleAddResult} className="space-y-3 text-xs font-bold">
                <div>
                  <label className="block text-slate-600 mb-1">التاريخ</label>
                  <input type="date" value={newRes.date} onChange={e => setNewRes({...newRes, date: e.target.value})} className="w-full border border-slate-300 rounded-lg p-2 outline-none focus:border-indigo-500" required />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">اسم التحليل (مثال: HbA1c)</label>
                  <input type="text" value={newRes.testName} onChange={e => setNewRes({...newRes, testName: e.target.value})} className="w-full border border-slate-300 rounded-lg p-2 outline-none focus:border-indigo-500" required />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-600 mb-1">النتيجة</label>
                    <input type="text" value={newRes.resultValue} onChange={e => setNewRes({...newRes, resultValue: e.target.value})} className="w-full border border-slate-300 rounded-lg p-2 outline-none focus:border-indigo-500" required />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">الوحدة</label>
                    <input type="text" value={newRes.unit} onChange={e => setNewRes({...newRes, unit: e.target.value})} className="w-full border border-slate-300 rounded-lg p-2 outline-none focus:border-indigo-500" placeholder="مثال: mg/dL" />
                  </div>
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">ملاحظات</label>
                  <input type="text" value={newRes.notes} onChange={e => setNewRes({...newRes, notes: e.target.value})} className="w-full border border-slate-300 rounded-lg p-2 outline-none focus:border-indigo-500" />
                </div>
                <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-lg mt-2 transition">
                  حفظ النتيجة
                </button>
              </form>
            </div>

            {/* Chart & History */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm md:col-span-2 flex flex-col">
              <div className="flex justify-between items-center border-b border-slate-100 pb-2 mb-4">
                <h4 className="font-bold text-indigo-900">الرسم البياني وتتبع النتائج</h4>
                {uniqueNumericTests.length > 0 && (
                  <select 
                    value={chartTest} 
                    onChange={e => setChartTest(e.target.value)}
                    className="border border-slate-300 rounded-lg p-1 text-xs font-bold outline-none bg-slate-50"
                  >
                    {uniqueNumericTests.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                )}
              </div>
              
              {chartData.length > 0 ? (
                <div className="h-[200px] w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} dy={10} />
                      <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} dx={-10} domain={['auto', 'auto']} />
                      <Tooltip 
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', direction: 'rtl' }}
                        labelStyle={{ fontWeight: 'bold', color: '#1e293b', marginBottom: '4px' }}
                      />
                      <Line type="monotone" name={chartTest} dataKey="value" stroke="#4f46e5" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[200px] flex items-center justify-center text-slate-400 text-xs font-bold bg-slate-50 rounded-xl border border-slate-100">
                  لا توجد نتائج رقمية كافية لرسم منحنى التتبع.
                </div>
              )}

              <div className="mt-4 flex-1 overflow-y-auto">
                <h5 className="text-xs font-bold text-slate-500 mb-2">النتائج المسجلة:</h5>
                <div className="grid gap-2">
                  {results.map((r, i) => (
                    <div key={r.id || i} className="flex justify-between items-center p-2 bg-slate-50 rounded-lg border border-slate-100 text-xs font-bold">
                      <div className="flex items-center gap-3">
                        <span className="text-slate-400">{r.date.split('T')[0]}</span>
                        <span className="text-indigo-900">{r.testName}</span>
                        <span className="bg-white px-2 py-0.5 border border-slate-200 rounded text-slate-700">{r.resultValue} {r.unit}</span>
                      </div>
                      <button onClick={() => deleteResult(r.id)} className="text-rose-400 hover:text-rose-600">×</button>
                    </div>
                  ))}
                  {results.length === 0 && <span className="text-xs text-slate-400">لم يتم تسجيل أي نتائج بعد.</span>}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Labs Section (Right side in RTL) */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-[500px]">
            <div className="bg-indigo-50 p-4 border-b border-slate-200">
              <h4 className="font-bold text-indigo-900 flex items-center gap-2 text-sm">
                <Search className="w-5 h-5 text-indigo-500" /> إضافة تحليل طبي
              </h4>
              <p className="text-xs text-slate-500 mt-1">ابحث عن التحليل واضغط Enter لإضافته</p>
            </div>
            
            <div className="p-4 border-b border-slate-100 relative">
              <input 
                type="text" 
                value={labSearch}
                onChange={(e) => setLabSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && labSearch.trim()) {
                    e.preventDefault();
                    if (filteredLabs.length === 1) addLab(filteredLabs[0].name);
                    else addLab(labSearch.trim());
                  }
                }}
                placeholder="ابحث هنا... (مثال: CBC, Lipid Profile)"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow"
              />
              {labSearch && filteredLabs.length > 0 && (
                <div className="absolute top-full left-4 right-4 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-60 overflow-y-auto">
                  {filteredLabs.map((lab, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => addLab(lab.name)}
                      className="w-full text-right p-3 hover:bg-indigo-50 border-b last:border-b-0 border-slate-100 transition-colors flex flex-col"
                    >
                      <span className="font-bold text-slate-800 text-sm">{lab.name}</span>
                      <span className="text-[10px] text-slate-500">{lab.remarks || ''}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 bg-slate-50">
              <div className="flex flex-wrap gap-2">
                {requestedLabs.map((lab, idx) => (
                  <div key={idx} className="bg-white border-2 border-indigo-100 shadow-sm rounded-lg pr-3 pl-2 py-1.5 flex items-center gap-2 animate-in fade-in zoom-in duration-200">
                    <span className="font-bold text-indigo-900 text-sm">{lab}</span>
                    <button type="button" onClick={() => removeLab(idx)} className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-md p-1 transition">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {requestedLabs.length === 0 && (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 opacity-50 space-y-2 mt-10">
                    <FlaskConical className="w-12 h-12" />
                    <p className="font-bold text-sm">لم يتم طلب تحاليل</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Scans Section (Left side in RTL) */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-[500px]">
            <div className="bg-emerald-50 p-4 border-b border-slate-200">
              <h4 className="font-bold text-emerald-900 flex items-center gap-2 text-sm">
                <Activity className="w-5 h-5 text-emerald-500" /> طلب أشعة
              </h4>
              <p className="text-xs text-slate-500 mt-1">اختر نوع الأشعة لطلبها فوراً</p>
            </div>

            <div className="flex flex-1 overflow-hidden">
              <div className="w-1/3 border-l border-slate-100 bg-slate-50 p-2 space-y-1 overflow-y-auto">
                {Object.keys(SCAN_CATEGORIES).map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`w-full text-right px-3 py-3 rounded-lg text-xs font-bold transition-all ${activeCategory === cat ? 'bg-emerald-100 text-emerald-800 shadow-sm' : 'text-slate-600 hover:bg-slate-200'}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="w-2/3 p-2 overflow-y-auto bg-white">
                <div className="space-y-2">
                  {SCAN_CATEGORIES[activeCategory as keyof typeof SCAN_CATEGORIES].map((scan, idx) => {
                    const isSelected = requestedScans.includes(scan);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => isSelected ? removeScan(requestedScans.indexOf(scan)) : addScan(scan)}
                        className={`w-full text-right p-3 rounded-xl border-2 transition-all flex items-center justify-between group ${isSelected ? 'border-emerald-500 bg-emerald-50' : 'border-slate-100 hover:border-emerald-200 hover:bg-slate-50'}`}
                      >
                        <span className={`font-bold text-xs ${isSelected ? 'text-emerald-700' : 'text-slate-700'}`}>{scan}</span>
                        {isSelected ? (
                          <div className="bg-emerald-500 rounded-full p-0.5">
                            <CheckCircle className="w-3 h-3 text-white" />
                          </div>
                        ) : (
                          <div className="bg-slate-100 group-hover:bg-emerald-100 rounded-full p-0.5 transition">
                            <Plus className="w-3 h-3 text-slate-400 group-hover:text-emerald-600" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {requestedScans.length > 0 && (
              <div className="p-4 border-t border-slate-100 bg-slate-50">
                <div className="text-xs font-bold text-slate-500 mb-2">الأشعات المطلوبة:</div>
                <div className="flex flex-wrap gap-2">
                  {requestedScans.map((scan, idx) => (
                    <div key={idx} className="bg-white border-2 border-emerald-100 shadow-sm rounded-lg pr-3 pl-2 py-1.5 flex items-center gap-2 animate-in fade-in zoom-in duration-200">
                      <span className="font-bold text-emerald-900 text-xs">{scan}</span>
                      <button type="button" onClick={() => removeScan(idx)} className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-md p-1 transition">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}



const AttachmentsTab = ({ record, updateRecord, uid }: { record: MedicalRecord, updateRecord: (rec: MedicalRecord) => void, uid: string }) => {
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachments = record.attachments || [];

  const [viewingAttachment, setViewingAttachment] = useState<{url: string, type: string, name: string} | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    setIsUploading(true);
    const newAttachments = [...attachments];
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        let url = '';
        if (file.type.startsWith('image/')) {
          url = await compressImage(file, 1600, 1600, 0.7);
        } else {
          url = await fileToBase64(file);
        }
        
        const newAttachment = {
          id: `ATT-${Date.now()}-${i}`,
          name: file.name,
          type: file.type,
          url: url,
          date: new Date().toISOString(),
          size: file.size
        };

        newAttachments.push(newAttachment);
        
        // Save metadata and the file blob (base64) to the separate collection in backend/Firestore
        await saveAttachmentMetadata(uid, record.patientId, record.visits?.[0]?.id, newAttachment);

      } catch (err) {
        console.error("Failed to process file:", err);
      }
    }
    
    updateRecord({ ...record, attachments: newAttachments });
    setIsUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const confirmDelete = async (id: string) => {
    const newAttachments = attachments.filter(a => a.id !== id);
    updateRecord({ ...record, attachments: newAttachments });
    setDeleteConfirmId(null);
    try {
      await deleteAttachmentMetadata(uid, id);
    } catch (e) {
      console.error("Failed to delete attachment metadata", e);
    }
  };

  const saveEditName = (id: string) => {
    if (!editName.trim()) {
      setEditingId(null);
      return;
    }
    const newAttachments = attachments.map(a => 
      a.id === id ? { ...a, name: editName.trim() } : a
    );
    updateRecord({ ...record, attachments: newAttachments });
    setEditingId(null);
  };

  const totalSizeBytes = attachments.reduce((sum, att) => sum + (att.size || 0), 0);
  const totalSizeMB = (totalSizeBytes / (1024 * 1024)).toFixed(2);

  return (
    <div className="max-w-6xl mx-auto space-y-4 relative">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-200 pb-4 gap-4">
        <div>
          <h3 className="text-lg font-black text-indigo-950 flex items-center gap-2">
            <Paperclip className="w-6 h-6 text-indigo-600" /> المرفقات والوثائق الطبية
          </h3>
          <div className="flex items-center gap-3 mt-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-xs font-bold">
              <FileIcon className="w-3.5 h-3.5" />
              <span>{attachments.length} ملفات</span>
            </div>
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold ${totalSizeBytes > 50 * 1024 * 1024 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
              <Database className="w-3.5 h-3.5" />
              <span>المساحة: <span dir="ltr">{totalSizeMB} MB</span></span>
            </div>
          </div>
        </div>
        <button 
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-2 transition"
        >
          {isUploading ? 'جاري الرفع والضغط...' : '+ رفع ملف جديد (صورة أو PDF)'}
        </button>
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileUpload} 
          className="hidden" 
          multiple
          accept="image/*,.pdf"
        />
      </div>

      {attachments.length === 0 ? (
        <div className="bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center flex flex-col items-center justify-center">
          <UploadCloud className="w-16 h-16 text-slate-300 mb-4" />
          <h4 className="text-slate-500 font-bold text-lg mb-2">لا توجد مرفقات مسجلة</h4>
          <p className="text-slate-400 text-sm">يمكنك رفع صور الأشعة، نتائج التحاليل، أو التقارير الخارجية هنا لتكون متوفرة دائماً</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {attachments.map(att => (
            <div key={att.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col gap-3 group hover:border-indigo-300 transition relative">
              
              {deleteConfirmId === att.id ? (
                <div className="absolute inset-0 bg-white/95 backdrop-blur-sm rounded-xl p-4 flex flex-col items-center justify-center z-10 border-2 border-rose-200">
                  <p className="text-sm font-bold text-slate-800 mb-3">هل أنت متأكد من الحذف؟</p>
                  <div className="flex gap-2 w-full">
                    <button onClick={() => confirmDelete(att.id)} className="flex-1 bg-rose-600 text-white py-1.5 rounded-lg text-xs font-bold hover:bg-rose-700">نعم، احذف</button>
                    <button onClick={() => setDeleteConfirmId(null)} className="flex-1 bg-slate-200 text-slate-700 py-1.5 rounded-lg text-xs font-bold hover:bg-slate-300">إلغاء</button>
                  </div>
                </div>
              ) : null}

              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0">
                  {att.type.startsWith('image/') ? (
                    <ImageIcon className="w-5 h-5 text-indigo-600" />
                  ) : (
                    <FileIcon className="w-5 h-5 text-indigo-600" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  {editingId === att.id ? (
                    <div className="flex flex-col gap-1">
                      <input 
                        type="text" 
                        value={editName}
                        onChange={e => setEditName(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && saveEditName(att.id)}
                        autoFocus
                        className="text-xs font-bold text-slate-800 w-full border border-indigo-300 rounded px-1.5 py-0.5 outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                      <div className="flex gap-1">
                        <button onClick={() => saveEditName(att.id)} className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-bold">حفظ</button>
                        <button onClick={() => setEditingId(null)} className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-bold">إلغاء</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-1">
                        <h4 className="font-bold text-slate-800 text-sm truncate" title={att.name}>{att.name}</h4>
                        <button 
                          onClick={() => {
                            setEditName(att.name);
                            setEditingId(att.id);
                          }} 
                          className="text-slate-400 hover:text-indigo-600 p-0.5 transition shrink-0"
                          title="تعديل الاسم"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-1">
                        <span>{new Date(att.date).toLocaleDateString('ar-EG')}</span>
                        <span>•</span>
                        <span dir="ltr">{(att.size ? (att.size / 1024 / 1024).toFixed(2) : 0)} MB</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 mt-auto pt-3 border-t border-slate-100">
                <button 
                  onClick={() => setViewingAttachment({ url: att.url, type: att.type, name: att.name })}
                  className="flex-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold py-1.5 rounded-lg text-xs flex items-center justify-center gap-1.5 transition"
                >
                  <Eye className="w-4 h-4" /> عرض الملف
                </button>
                <button 
                  onClick={() => setDeleteConfirmId(att.id)}
                  className="bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold p-1.5 rounded-lg transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Inline Viewer Modal */}
      {viewingAttachment && (
        <div className="fixed inset-0 z-[100] bg-slate-900/90 flex flex-col" dir="ltr">
          <div className="flex justify-between items-center p-4 text-white bg-slate-900">
            <h3 className="font-bold truncate max-w-lg">{viewingAttachment.name}</h3>
            <div className="flex gap-4">
              <a href={viewingAttachment.url} download={viewingAttachment.name} className="flex items-center gap-2 hover:text-indigo-400 transition text-sm font-bold">
                <CloudDownload className="w-5 h-5" /> Download
              </a>
              <button onClick={() => setViewingAttachment(null)} className="hover:text-rose-400 transition p-1">
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-auto flex items-center justify-center p-4">
            {viewingAttachment.type.startsWith('image/') ? (
              <img src={viewingAttachment.url} alt={viewingAttachment.name} className="max-w-full max-h-full object-contain rounded-lg shadow-2xl" />
            ) : (
              <iframe src={viewingAttachment.url} className="w-full h-full bg-white rounded-lg shadow-2xl border-0" title={viewingAttachment.name}></iframe>
            )}
          </div>
        </div>
      )}
    </div>
  );
};




export interface NewVisitFormRef {
  submitAndProceed: () => Promise<void>;
}

const NewVisitRegistrationForm = React.forwardRef<NewVisitFormRef, {
  patient: MedicalRecord;
  onSaveVisit: (visit: VisitRecord) => Promise<void>;
}>(({ patient, onSaveVisit }, ref) => {

  
  const [notes, setNotes] = useState('');
  const [popularNotes, setPopularNotes] = useState<string[]>([]);
  
  const [leftTab, setLeftTab] = useState<'history' | 'templates'>('history');
  const [rxTemplates, setRxTemplates] = useState<PrescriptionTemplate[]>([]);
  
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);

  React.useImperativeHandle(ref, () => ({
    submitAndProceed: async () => {
      setIsSaving(true);
      const newVisit: VisitRecord = {
        id: `V-${Date.now()}`,
        date: new Date().toISOString(),
        complaints: [],
        diagnoses: [],
        notes,
        prescriptionText: '',
        prescriptions: prescriptionItems.length > 0 ? [{
          id: `RX-V-${Date.now()}`,
          date: new Date().toISOString(),
          items: prescriptionItems,
          notes: ''
        }] : [],
        vitals: {
          bloodPressure: vitals.bloodPressure,
          heartRate: vitals.heartRate,
          temperature: vitals.temperature,
          rbs: vitals.rbs,
          respiratoryRate: '',
          spO2: '',
          weight: '', height: ''
        }
      };

      if (notes.trim()) {
        recordVisitNote(notes.trim());
        setPopularNotes(getPopularVisitNotes());
      }
      await onSaveVisit(newVisit);
      setIsSaving(false);
    }
  }));

  const [newTemplateName, setNewTemplateName] = useState('');

  useEffect(() => {
    setPopularNotes(getPopularVisitNotes());
    setRxTemplates(getPrescriptionTemplates());
  }, []);

  const [prescriptionItems, setPrescriptionItems] = useState<PrescriptionItem[]>([]);
  const rxBuilderRef = useRef<PrescriptionBuilderRef>(null);
  const [vitals, setVitals] = useState({ bloodPressure: '', heartRate: '', temperature: '', rbs: '', weight: '', height: '' });

  const [isSaving, setIsSaving] = useState(false);
  const [isDraftLoaded, setIsDraftLoaded] = useState(true);
  const [isCalibrationOpen, setIsCalibrationOpen] = useState(false);

  // Load the initial editor state from the current server-provided patient history only.
  useEffect(() => {
    setIsDraftLoaded(true);
    setNotes('');
    setPrescriptionItems([]);
    setVitals({ bloodPressure: '', heartRate: '', temperature: '', rbs: '', weight: '', height: '' });

    // Auto-load chronic medications from the server-backed patient history.
    if (patient.visits && patient.visits.length > 0) {
      const chronicMeds = new Map<string, PrescriptionItem>();
      [...patient.visits]
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
        .forEach(v => {
          if (v.prescriptions && v.prescriptions.length > 0) {
            v.prescriptions[0].items?.forEach(item => {
              if (item.isChronic) {
                chronicMeds.set(item.drugName, {
                  ...item,
                  id: `RX-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`
                });
              } else if (chronicMeds.has(item.drugName)) {
                chronicMeds.delete(item.drugName);
              }
            });
          }
        });
      if (chronicMeds.size > 0) {
        setPrescriptionItems(Array.from(chronicMeds.values()));
      }
    }
  }, [patient.patientId, patient.visits]);

  // No client-side EMR draft persistence. The durable source is PostgreSQL.

  const pastMedications = useMemo(() => {
    const meds = new Map<string, PrescriptionItem>();
    if (patient.visits) {
      const sortedVisits = [...patient.visits].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      sortedVisits.forEach(v => {
        if (v.prescriptions && v.prescriptions.length > 0) {
          v.prescriptions[0].items?.forEach(item => {
            if (!meds.has(item.drugName)) {
              meds.set(item.drugName, item);
            }
          });
        }
      });
    }
    return Array.from(meds.values());
  }, [patient.visits]);

  const handleImportPastMed = (item: PrescriptionItem) => {
    if (prescriptionItems.some(i => i.drugName === item.drugName)) return;
    const newItem = { 
      ...item, 
      id: `RX-${Date.now()}-${Math.random().toString(36).substr(2, 5)}` 
    };
    setPrescriptionItems(prev => [...prev, newItem]);
  };

  const handleApplyTemplate = (template: PrescriptionTemplate) => {
    const newItems = template.items.map(item => ({
      ...item,
      id: `RX-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`
    }));
    
    setPrescriptionItems(prev => {
      const nonDuplicates = newItems.filter(newItem => !prev.some(i => i.drugName === newItem.drugName));
      return [...prev, ...nonDuplicates];
    });
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTemplateName.trim() || prescriptionItems.length === 0) return;
    
    const newTemplate: PrescriptionTemplate = {
      id: `TPL-${Date.now()}`,
      name: newTemplateName.trim(),
      items: prescriptionItems
    };
    
    savePrescriptionTemplate(newTemplate);
    setRxTemplates(getPrescriptionTemplates());
    setIsTemplateModalOpen(false);
    setNewTemplateName('');
  };

  const handleDeleteTemplate = (id: string) => {
    deletePrescriptionTemplate(id);
    setRxTemplates(getPrescriptionTemplates());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    const newVisit: VisitRecord = {
      id: `V-${Date.now()}`,
      patientId: patient.patientId,
      date: new Date().toISOString(),
      complaints: [],
      diagnoses: [],
      notes,
      prescriptionText: '',
      prescriptions: prescriptionItems.length > 0 ? [{
        id: `RX-V-${Date.now()}`,
        date: new Date().toISOString(),
        items: prescriptionItems,
        notes: ''
      }] : [],
      vitals: {
        bloodPressure: vitals.bloodPressure,
        heartRate: vitals.heartRate,
        temperature: vitals.temperature,
        rbs: vitals.rbs,
        respiratoryRate: '',
        spO2: '',
        weight: '', height: ''
      }
    };

    if (notes.trim()) {
      recordVisitNote(notes.trim());
      setPopularNotes(getPopularVisitNotes());
    }
    await onSaveVisit(newVisit);
    
    // Clear draft after successful save
    localStorage.removeItem(`emr_draft_${patient.patientId}`);
    
    setIsSaving(false);
  };

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 relative">
      
      {/* Column 1: History / Templates (3 cols) */}
      <div className="lg:col-span-3 space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm sticky top-6 lg:max-h-[85vh] flex flex-col overflow-hidden">
          
          <div className="flex border-b border-slate-100 shrink-0">
            <button 
              type="button"
              onClick={() => setLeftTab('history')}
              className={`flex-1 py-3 text-xs font-black transition border-b-2 ${leftTab === 'history' ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
            >
              التاريخ الدوائي
            </button>
            <button 
              type="button"
              onClick={() => setLeftTab('templates')}
              className={`flex-1 py-3 text-xs font-black transition border-b-2 ${leftTab === 'templates' ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
            >
              قوالب الروشتات
            </button>
          </div>

          <div className="overflow-y-auto flex-1 p-4 space-y-2 custom-scrollbar">
            {leftTab === 'history' ? (
              pastMedications.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4 font-bold">لا يوجد تاريخ دوائي سابق</p>
              ) : (
                pastMedications.map((item, idx) => {
                  const isAlreadyAdded = prescriptionItems.some(i => i.drugName === item.drugName);
                  return (
                    <div key={idx} className={`p-2.5 rounded-xl border flex flex-col gap-2 transition ${isAlreadyAdded ? 'bg-slate-50 border-slate-200 opacity-60' : 'bg-white border-slate-200 hover:border-indigo-300'}`}>
                      <div className="flex justify-between items-start gap-2">
                        <div className="text-xs font-bold text-slate-800 flex-1">
                          {item.isChronic && <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-500 ml-1.5 align-middle" title="دواء مزمن" />}
                          {item.drugName}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleImportPastMed(item)}
                          disabled={isAlreadyAdded}
                          className={`shrink-0 p-1 rounded-lg text-white transition ${isAlreadyAdded ? 'bg-slate-300' : 'bg-indigo-600 hover:bg-indigo-700 shadow-sm'}`}
                          title="إضافة للروشتة الحالية"
                        >
                          {isAlreadyAdded ? <CheckCircle className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      {item.dose && <div className="text-[10px] text-slate-500 truncate" title={item.dose}>{item.dose}</div>}
                    </div>
                  );
                })
              )
            ) : (
              rxTemplates.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4 font-bold">لا توجد قوالب محفوظة<br/><span className="text-[10px] mt-2 block font-normal">يمكنك حفظ الروشتة الحالية كقالب من الزر الأيسر</span></p>
              ) : (
                rxTemplates.map(tpl => (
                  <div key={tpl.id} className="p-3 bg-white rounded-xl border border-slate-200 hover:border-emerald-300 transition group flex flex-col gap-2 shadow-sm">
                    <div className="flex justify-between items-start gap-2">
                      <div className="font-bold text-sm text-slate-800 flex-1 truncate">{tpl.name}</div>
                      <button 
                        type="button"
                        onClick={() => handleDeleteTemplate(tpl.id)}
                        className="text-slate-400 hover:text-rose-600 p-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition"
                        title="حذف القالب"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-[10px] font-bold text-slate-500 bg-slate-50 px-2 py-1 rounded w-fit">
                      {tpl.items.length} أدوية
                    </div>
                    <button 
                      type="button"
                      onClick={() => handleApplyTemplate(tpl)}
                      className="mt-1 w-full py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-black rounded-lg transition"
                    >
                      استيراد القالب
                    </button>
                  </div>
                ))
              )
            )}
          </div>
        </div>
      </div>

      {/* Column 2: Prescription Builder (5 cols) */}
      <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="text-base font-black text-emerald-950 flex items-center gap-2 border-b border-slate-100 pb-3">
          <Stethoscope className="w-5 h-5 text-emerald-600" /> زيارة جديدة ({patient.patientName})
        </h3>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-bold">

          <div className="pt-2 border-t border-slate-100">
            <PrescriptionBuilder
              ref={rxBuilderRef}
              items={prescriptionItems}
              onChange={setPrescriptionItems}
              patient={patient}
              hideAddedItems={true}
            />
          </div>

          <div>
            <label className="block text-slate-700 mb-1">ملاحظات وتعليمات الطبيب (Notes)</label>
            <textarea
              rows={2}
              placeholder="ملاحظات المتابعة..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full border border-slate-300 rounded-xl p-3 outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {popularNotes.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {popularNotes.slice(0, 10).map((n, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setNotes(prev => prev ? `${prev}\n${n}` : n)}
                    className="text-[10px] bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded border border-emerald-200 transition"
                  >
                    {n}
                  </button>
                ))}
              </div>
            )}
          </div>

          
        </form>
      </div>

      {/* Column 3: Current Prescription (4 cols) */}
      <div className="lg:col-span-4 space-y-4 relative">
        <div className="bg-gradient-to-br from-slate-50 to-white p-5 rounded-2xl border border-slate-200 shadow-sm sticky top-6">
          <div className="bg-slate-50 px-3.5 py-2.5 flex items-center justify-between border-b border-slate-200 rounded-t-xl gap-2">
            <h4 className="text-xs font-black text-slate-800 flex items-center gap-1.5 truncate">
              <Clock className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              أدوية الروشتة الحالية ({prescriptionItems.length})
            </h4>
            
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsCalibrationOpen(true)}
                className="bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-black py-1.5 px-2 rounded-lg flex items-center gap-1 transition shadow-xs"
                title="معايرة أبعاد وهوامش الطباعة (175×245 مم)"
              >
                <Sliders className="w-3 h-3 text-indigo-600" /> معايرة
              </button>

              <button
                type="button"
                onClick={() => setIsTemplateModalOpen(true)}
                disabled={prescriptionItems.length === 0}
                className="bg-white hover:bg-slate-100 border border-slate-200 disabled:opacity-50 text-slate-700 text-[10px] font-black py-1.5 px-2 rounded-lg flex items-center gap-1 transition shadow-xs"
                title="حفظ كقالب جاهز"
              >
                <Bookmark className="w-3 h-3" /> حفظ كقالب
              </button>

              <button
                type="button"
                onClick={() => {
                  if (prescriptionItems.length > 0) {
                    printSingleVisitPrescription(patient, {
                      id: 'temp-rx-v',
                      date: new Date().toISOString(),
                      complaints: [],
                      diagnoses: [],
                      prescriptions: [{ id: 'temp-rx', date: new Date().toISOString(), items: prescriptionItems, notes: notes }]
                    } as any);
                  }
                }}
                disabled={prescriptionItems.length === 0}
                className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-[10px] font-black py-1.5 px-2.5 rounded-lg flex items-center gap-1.5 transition shadow-xs"
              >
                <Printer className="w-3 h-3" /> طباعة
              </button>
            </div>
          </div>
            
          <div className="divide-y divide-slate-100 bg-white border border-slate-200 border-t-0 rounded-b-xl overflow-hidden min-h-[300px]">
            {prescriptionItems.length === 0 ? (
               <div className="text-center text-slate-400 text-xs py-8 font-bold flex flex-col items-center gap-2">
                 الروشتة فارغة
               </div>
            ) : (
              prescriptionItems.map((item, index) => (
                <div key={item.id} className="p-3 bg-white hover:bg-slate-50/80 transition flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-100">
                        #{index + 1}
                      </span>
                      <span className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                        {item.isChronic && <span className="w-2 h-2 rounded-full bg-blue-500" title="دواء مزمن" />}
                        {item.drugName}
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs text-slate-700 space-y-0.5 pr-6">
                      {item.dose && (
                        <div className="flex items-baseline gap-1">
                          <span className="font-bold text-slate-400">الجرعة:</span> 
                          <span className="font-bold text-slate-900">{item.dose}</span>
                        </div>
                      )}
                      {item.duration && (
                        <div className="flex items-baseline gap-1">
                          <span className="font-bold text-slate-400">المدة:</span> 
                          <span className="font-medium text-slate-700">{item.duration}</span>
                        </div>
                      )}
                      {item.instructions && (
                        <div className="flex items-baseline gap-1">
                          <span className="font-bold text-slate-400">تعليمات:</span> 
                          <span className="font-medium text-indigo-700">{item.instructions}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => rxBuilderRef.current?.editItem(item)}
                      className="p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg transition"
                      title="تعديل الدواء"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrescriptionItems(prev => prev.filter(i => i.id !== item.id))}
                      className="p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition"
                      title="حذف الدواء"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Save Template Modal */}
      {isTemplateModalOpen && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4" dir="rtl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-slate-800 text-sm flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-indigo-600" /> حفظ كقالب روشتة جاهز
              </h3>
              <button type="button" onClick={() => setIsTemplateModalOpen(false)} className="text-slate-400 hover:text-rose-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <form onSubmit={handleSaveTemplate} className="space-y-4">
              <div>
                <label className="block text-slate-700 text-xs font-bold mb-2">اسم القالب (مثال: روشتة برد، روشتة قولون)</label>
                <input 
                  type="text" 
                  value={newTemplateName}
                  onChange={e => setNewTemplateName(e.target.value)}
                  placeholder="أدخل اسم القالب هنا..."
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                  autoFocus
                  required
                />
              </div>
              <div className="bg-indigo-50 p-3 rounded-lg flex items-start gap-2">
                <div className="bg-white p-1 rounded shadow-sm text-indigo-600 font-black text-[10px]">{prescriptionItems.length} أدوية</div>
                <p className="text-[10px] font-bold text-indigo-700 leading-relaxed">
                  سيتم حفظ جميع الأدوية المتواجدة حالياً في الروشتة بجرعاتها ومدتها لاستخدامها لاحقاً بضغطة زر.
                </p>
              </div>
              <div className="flex gap-2 pt-2">
                <button type="submit" disabled={!newTemplateName.trim()} className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-black py-2 rounded-xl text-xs transition">
                  حفظ القالب
                </button>
                <button type="button" onClick={() => setIsTemplateModalOpen(false)} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-black py-2 rounded-xl text-xs transition">
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Prescription Calibration Modal */}
      <PrescriptionCalibrationModal
        isOpen={isCalibrationOpen}
        onClose={() => setIsCalibrationOpen(false)}
        currentPatient={{
          name: patient.patientName,
          age: patient.age,
          gender: patient.gender
        }}
        currentItems={prescriptionItems}
        requestedLabs={patient.requestedLabs}
        requestedScans={patient.requestedScans}
      />

    </div>
  );
});

export const printPatientSummaryReport = (record: MedicalRecord) => {
  const html = `
    <div style="direction: rtl; font-family: Cairo, sans-serif; padding: 25px;">
      <h2 style="text-align: center; color: #1e1b4b; border-bottom: 2px solid #312e81; padding-bottom: 10px;">
        التقرير الطبي الشامل - EMR Medical Summary
      </h2>
      <div style="display: flex; justify-content: space-between; margin-top: 20px;">
        <div style="font-weight: bold;">اسم المريض: <span style="color: #4338ca;">${record.patientName}</span></div>
        ${record.age ? `<div>السن: ${record.age}</div>` : ''}
        ${record.gender ? `<div>النوع: ${record.gender}</div>` : ''}
      </div>
      <hr style="margin: 15px 0; border: none; border-top: 1px solid #ddd;" />

      
      <h3>التاريخ المرضي والأمراض المزمنة:</h3>
      <p style="font-size: 13px;">${record.medicalHistory || 'لا يوجد'}</p>
      <p style="font-size: 13px;">الأمراض المزمنة: ${(record.history?.chronicDiseases || []).join('، ') || 'لا يوجد'}</p>

      ${record.requestedLabs && record.requestedLabs.length > 0 ? `
      <h3 style="margin-top: 20px;">التحاليل المطلوبة:</h3>
      <ul style="font-size: 13px;">
        ${record.requestedLabs.map(lab => `<li>${lab}</li>`).join('')}
      </ul>` : ''}

      ${record.requestedScans && record.requestedScans.length > 0 ? `
      <h3 style="margin-top: 20px;">الأشعة المطلوبة:</h3>
      <ul style="font-size: 13px;">
        ${record.requestedScans.map(scan => `<li>${scan}</li>`).join('')}
      </ul>` : ''}

      <h3 style="margin-top: 20px;">الزيارات الطبية (${record.visits?.length || 0}):</h3>
      ${(record.visits || []).map((v, i) => `
        <div style="border: 1px solid #ccc; padding: 10px; border-radius: 8px; margin-bottom: 10px;">
          <div style="font-weight: bold; color: #1e1b4b;">زيارة بتاريخ: ${v.date?.split('T')[0] || ''}</div>
          <div>الشكوى: ${v.complaints?.join('، ') || 'غير محدد'}</div>
          <div>التشخيص: ${v.diagnoses?.join('، ') || 'غير محدد'}</div>
          ${v.prescriptionText ? `<div style="margin-top: 5px; font-family: monospace;">الروشتة:<br/>${v.prescriptionText.replace(/\n/g, '<br/>')}</div>` : ''}
        </div>
      `).join('')}
    </div>
  `;
  printHtmlContent(html);
};

const printSingleVisitPrescription = (record: MedicalRecord, visit: VisitRecord) => {
  let items: PrescriptionItem[] = [];
  let notes = visit.notes || '';
  if (visit.prescriptions && visit.prescriptions.length > 0) {
    items = visit.prescriptions[0].items || [];
    notes = visit.prescriptions[0].notes || notes;
  }

  printPrescriptionWithEngine({
    patient: {
      name: record.patientName,
      age: record.age || '',
      gender: record.gender
    },
    items,
    requestedLabs: record.requestedLabs || visit.prescriptions?.[0]?.requestedLabs || [],
    requestedScans: record.requestedScans || visit.prescriptions?.[0]?.requestedScans || [],
    notes,
    diagnoses: visit.diagnoses,
    onWarning: (msg) => alert(`⚠️ ${msg}`)
  });
};
