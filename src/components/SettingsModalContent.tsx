import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Building, 
  User, 
  FileText, 
  Layers, 
  Users, 
  Printer, 
  Volume2, 
  Beaker, 
  DollarSign, 
  ShieldCheck, 
  Database, 
  Download, 
  Sliders, 
  Search, 
  Save, 
  RotateCcw, 
  Check, 
  AlertTriangle, 
  CheckCircle, 
  Lock, 
  Unlock, 
  Phone, 
  Clock, 
  Sparkles, 
  QrCode, 
  Eye, 
  Play, 
  Trash2, 
  Plus, 
  RefreshCw, 
  Key, 
  Globe, 
  Percent, 
  ExternalLink,
  HelpCircle,
  TrendingUp,
  Activity,
  FileSpreadsheet,
  Pencil,
  X,
  Upload,
  Filter,
  Tag,
  ChevronDown,
  ChevronUp,
  FileUp,
  FileDown,
  Edit2,
  Pill
} from 'lucide-react';
import { 
  UnifiedClinicSettings, 
  DEFAULT_UNIFIED_SETTINGS, 
  loadSettingsFromDatabase, 
  saveSettingsToDatabase, 
  migrateLegacySettings 
} from '../services/settingsRegistry';
import { 
  PrescriptionCalibrationSettings, 
  STANDARD_10_MEDICATIONS, 
  printPrescriptionWithEngine,
  calculateMedicationLayout,
  generatePrescriptionHtml,
  DEFAULT_PRESCRIPTION_CALIBRATION
} from '../utils/prescriptionPrintEngine';
import { Patient } from '../types';
import { LabTestData, LAB_TESTS_REFERENCE } from './labTestsData';
import { normalizeArabicSearchText } from '../utils';
import { 
  importDrugsFromFile, 
  seedEssentialEgyptianDrugs, 
  clearAllDrugs, 
  deleteDrug, 
  getAllLoadedDrugs, 
  exportDrugsAsJSON, 
  exportDrugsAsCSV, 
  downloadSampleDrugTemplate, 
  saveCustomDrug, 
  getSqlDrugCount 
} from '../services/drugDb';
import { EgyptianDrug } from '../types/medical';

interface SettingsModalContentProps {
  customClinicName?: string;
  setCustomClinicName?: (v: string) => void;
  customClinicSub?: string;
  setCustomClinicSub?: (v: string) => void;
  googleSpreadsheetId?: string;
  setGoogleSpreadsheetId?: (v: string) => void;
  primaryPrices?: Record<string, number>;
  setPrimaryPrices?: (v: any) => void;
  secondaryPrices?: Record<string, number>;
  setSecondaryPrices?: (v: any) => void;
  statShowKashf?: boolean;
  setStatShowKashf?: (v: boolean) => void;
  statShowIstishara?: boolean;
  setStatShowIstishara?: (v: boolean) => void;
  statShowMotabaa?: boolean;
  setStatShowMotabaa?: (v: boolean) => void;
  statShowSonar?: boolean;
  setStatShowSonar?: (v: boolean) => void;
  statShowRasm?: boolean;
  setStatShowRasm?: (v: boolean) => void;
  statShowBoth?: boolean;
  setStatShowBoth?: (v: boolean) => void;
  buttonPolicies?: any;
  saveButtonPoliciesToStorage?: (v: any) => void;
  restrictFinishedSessions?: boolean;
  setRestrictFinishedSessions?: (v: boolean) => void;
  waitMediumThreshold?: number;
  setWaitMediumThreshold?: (v: number) => void;
  waitCriticalThreshold?: number;
  setWaitCriticalThreshold?: (v: number) => void;
  examLimitExam?: number;
  setExamLimitExam?: (v: number) => void;
  examLimitConsultation?: number;
  setExamLimitConsultation?: (v: number) => void;
  clinicPhone?: string;
  setClinicPhone?: (v: string) => void;
  clinicAddress?: string;
  setClinicAddress?: (v: string) => void;
  enableVoiceCall?: boolean;
  setEnableVoiceCall?: (v: boolean) => void;
  voiceTemplate?: string;
  setVoiceTemplate?: (v: string) => void;
  chimeSoundType?: string;
  setChimeSoundType?: (v: string) => void;
  exceededChimeSoundType?: string;
  setExceededChimeSoundType?: (v: string) => void;
  selectedVoiceURI?: string;
  setSelectedVoiceURI?: (v: string) => void;
  voicePitch?: number;
  setVoicePitch?: (v: number) => void;
  voiceRate?: number;
  setVoiceRate?: (v: number) => void;
  voiceVolume?: number;
  setVoiceVolume?: (v: number) => void;
  availableVoices?: any[];
  printQueueNoOnInvoice?: boolean;
  setPrintQueueNoOnInvoice?: (v: boolean) => void;
  hideDemoData?: boolean;
  setHideDemoData?: (v: boolean) => void;
  onSyncSettingsToAllDevices?: () => void;
  whatsappTemplate?: string;
  setWhatsappTemplate?: (v: string) => void;
  clinicExpenses?: number;
  setClinicExpenses?: (v: number) => void;
  clinicTarget?: number;
  setClinicTarget?: (v: number) => void;
  enableSoundAlerts?: boolean;
  setEnableSoundAlerts?: (v: boolean) => void;
  adminPassword?: string;
  setAdminPassword?: (v: string) => void;
  newAdminPasswordInput?: string;
  setNewAdminPasswordInput?: (v: string) => void;
  secretariatPassword?: string;
  setSecretariatPassword?: (v: string) => void;
  newSecretariatPasswordInput?: string;
  setNewSecretariatPasswordInput?: (v: string) => void;
  setIsAdminAuthorized?: (v: boolean) => void;
  setShowSettingsModal?: (v: boolean) => void;
  clinicTaxNumber?: string;
  setClinicTaxNumber?: (v: string) => void;
  clinicTaxPercentage?: number;
  setClinicTaxPercentage?: (v: number) => void;
  enableTaxOnBills?: boolean;
  setEnableTaxOnBills?: (v: boolean) => void;
  clinicBookingUrl?: string;
  setClinicBookingUrl?: (v: string) => void;
  clinicResetHour?: number;
  setClinicResetHour?: (v: number) => void;
  sec1Name?: string;
  setSec1Name?: (v: string) => void;
  sec1Chime?: string;
  setSec1Chime?: (v: string) => void;
  sec2Name?: string;
  setSec2Name?: (v: string) => void;
  sec2Chime?: string;
  setSec2Chime?: (v: string) => void;
  sec3Name?: string;
  setSec3Name?: (v: string) => void;
  sec3Chime?: string;
  setSec3Chime?: (v: string) => void;
  enableFloatingSummon?: boolean;
  setEnableFloatingSummon?: (v: boolean) => void;
  customLabName?: string;
  setCustomLabName?: (v: string) => void;
  labTestsCatalog?: any[];
  setLabTestsCatalog?: (v: any) => void;
  labViewPermission?: string;
  setLabViewPermission?: (v: any) => void;
  labEditPermission?: string;
  setLabEditPermission?: (v: any) => void;
  nursingServicesCatalog?: any[];
  setNursingServicesCatalog?: (v: any) => void;
  labDeletePermission?: string;
  setLabDeletePermission?: (v: any) => void;
  labModifyRecordPermission?: string;
  setLabModifyRecordPermission?: (v: any) => void;
  [key: string]: any;
}

type SettingsSectionKey = 
  | 'clinic'
  | 'doctor'
  | 'emr'
  | 'visits'
  | 'queue'
  | 'prescription'
  | 'printing'
  | 'voice'
  | 'laboratory'
  | 'accounting'
  | 'users'
  | 'system'
  | 'backup'
  | 'general';

interface SectionConfig {
  id: SettingsSectionKey;
  labelAr: string;
  labelEn: string;
  icon: React.ElementType;
  keywords: string[];
}

const SECTIONS: SectionConfig[] = [
  { id: 'clinic', labelAr: 'العيادة والبيانات الأساسية', labelEn: 'Clinic Information', icon: Building, keywords: ['عيادة', 'اسم', 'عنوان', 'تليفون', 'واتساب', 'لوجو', 'شعار', 'ساعات', 'مواعيد', 'clinic', 'name', 'phone', 'address', 'logo'] },
  { id: 'doctor', labelAr: 'بيانات واعتماد الطبيب', labelEn: 'Doctor Profile', icon: User, keywords: ['طبيب', 'دكتور', 'تخصص', 'مؤهلات', 'ألقاب', 'توقيع', 'نقابة', 'doctor', 'specialty', 'signature'] },
  { id: 'emr', labelAr: 'المرضى والملف الطبي', labelEn: 'Patient & EMR', icon: FileText, keywords: ['مرضى', 'ملف', 'ترتيب', 'عمر', 'تاريخ', 'emr', 'patient', 'records', 'sorting', 'age'] },
  { id: 'visits', labelAr: 'الزيارات والاستشارات', labelEn: 'Visits Settings', icon: Clock, keywords: ['زيارات', 'كشف', 'استشارة', 'متابعة', 'حفظ', 'visit', 'consultation', 'followup'] },
  { id: 'queue', labelAr: 'تنظيم الدور وشاشات العرض', labelEn: 'Queue & Display', icon: Users, keywords: ['دور', 'انتظار', 'شاشة', 'تلفزيون', 'استدعاء', 'طابور', 'queue', 'waiting', 'tv', 'display'] },
  { id: 'prescription', labelAr: 'محرك وقواعد الروشتة', labelEn: 'Prescription Engine', icon: Layers, keywords: ['روشتة', 'أدوية', 'علاج', 'تشخيص', 'خط', 'عربي', 'prescription', 'drugs', 'rx', 'medications'] },
  { id: 'printing', labelAr: 'الطباعة والمعايرة المليمترية', labelEn: 'Printing & Calibration', icon: Printer, keywords: ['طباعة', 'طابعة', 'معايرة', 'مقاس', 'ورق', '175', '245', 'a5', 'a4', 'هوامش', 'print', 'printer', 'calibration', 'margins', 'paper'] },
  { id: 'voice', labelAr: 'النداء الصوتي والتنبيهات', labelEn: 'Voice Calling', icon: Volume2, keywords: ['صوت', 'نداء', 'نطق', 'جرس', 'تنبيه', 'سرعة', 'voice', 'sound', 'audio', 'calling', 'chime', 'tts'] },
  { id: 'laboratory', labelAr: 'إعدادات معمل التحاليل والأسعار', labelEn: 'Laboratory Settings', icon: Beaker, keywords: ['معمل', 'تحاليل', 'اسعار', 'فحوصات', 'laboratory', 'tests', 'prices', 'lab', 'مختبر', 'عينات', 'دم', 'بول', 'براز', 'فهرس', 'دليل'] },
  { id: 'accounting', labelAr: 'الحسابات والتسعير والضرائب', labelEn: 'Accounting & Pricing', icon: DollarSign, keywords: ['حسابات', 'أسعار', 'كشف', 'سونار', 'رسم', 'مصروفات', 'إيراد', 'ضرائب', 'accounting', 'prices', 'tax', 'expenses', 'revenue'] },
  { id: 'users', labelAr: 'المستخدمون والصلاحيات', labelEn: 'Users & Permissions', icon: ShieldCheck, keywords: ['مستخدمين', 'كلمة مرور', 'صلاحيات', 'سكرتارية', 'مدير', 'users', 'password', 'roles', 'permissions', 'admin'] },
  { id: 'system', labelAr: 'النظام وصحة قاعدة البيانات', labelEn: 'Database & System', icon: Database, keywords: ['نظام', 'قاعدة بيانات', 'بوستجريس', 'خادم', 'سيرفر', 'صحة', 'database', 'postgres', 'server', 'system', 'status'] },
  { id: 'backup', labelAr: 'النسخ الاحتياطي والاستعادة', labelEn: 'Backup & Restore', icon: Download, keywords: ['نسخ', 'احتياطي', 'استعادة', 'تصدير', 'استيراد', 'backup', 'restore', 'export', 'import'] },
  { id: 'general', labelAr: 'الإعدادات العامة والمظهر', labelEn: 'General & Appearance', icon: Sliders, keywords: ['عام', 'لغة', 'مظهر', 'ثيم', 'واتساب', 'تنبيهات', 'general', 'theme', 'language', 'whatsapp'] }
];

export const SettingsModalContent: React.FC<SettingsModalContentProps> = (props) => {
  const [activeTab, setActiveTab] = useState<SettingsSectionKey>('clinic');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Settings in-memory state
  const [settings, setSettings] = useState<UnifiedClinicSettings>(() => {
    // Initial bootstrap combining defaults with any passed props
    const initial = JSON.parse(JSON.stringify(DEFAULT_UNIFIED_SETTINGS));
    if (props.customClinicName) initial.clinic.name = props.customClinicName;
    if (props.clinicAddress) initial.clinic.address = props.clinicAddress;
    if (props.clinicPhone) initial.clinic.telephone = props.clinicPhone;
    if (props.primaryPrices) initial.accounting.primaryPrices = { ...props.primaryPrices };
    if (props.secondaryPrices) initial.accounting.secondaryPrices = { ...props.secondaryPrices };
    if (props.waitCriticalThreshold) initial.queue.waitCriticalThreshold = props.waitCriticalThreshold;
    if (props.waitMediumThreshold) initial.queue.waitMediumThreshold = props.waitMediumThreshold;
    if (props.enableVoiceCall !== undefined) initial.voice.enabled = props.enableVoiceCall;
    if (props.voiceTemplate) initial.voice.callTextFormat = props.voiceTemplate;
    if (props.customLabName) initial.laboratory.labName = props.customLabName;
    if (Array.isArray(props.labTestsCatalog) && props.labTestsCatalog.length > 0) {
      initial.laboratory.testsCatalog = props.labTestsCatalog;
    }
    if (props.labViewPermission) initial.laboratory.viewPermission = props.labViewPermission;
    if (props.labEditPermission) initial.laboratory.editPermission = props.labEditPermission;
    if (props.labDeletePermission) initial.laboratory.deletePermission = props.labDeletePermission;
    return initial;
  });

  // Laboratory section dynamic table states
  const [labSubTab, setLabSubTab] = useState<'catalog' | 'general' | 'tools'>('catalog');
  const [labTestSearchQuery, setLabTestSearchQuery] = useState<string>('');
  const [labCategoryFilter, setLabCategoryFilter] = useState<'all' | 'blood' | 'urine' | 'stool' | 'culture' | 'hormones' | 'other'>('all');
  
  // Add new test form state
  const [newTestName, setNewTestName] = useState<string>('');
  const [newTestPrice, setNewTestPrice] = useState<string>('');
  const [newTestRemarks, setNewTestRemarks] = useState<string>('');
  const [isAddTestOpen, setIsAddTestOpen] = useState<boolean>(false);
  
  // Inline edit state
  const [editingTestNo, setEditingTestNo] = useState<number | null>(null);
  const [editingTestName, setEditingTestName] = useState<string>('');
  const [editingTestPrice, setEditingTestPrice] = useState<string>('');
  const [editingTestRemarks, setEditingTestRemarks] = useState<string>('');
  
  // Bulk adjustment state
  const [bulkPercent, setBulkPercent] = useState<number>(10);
  const [labActionMessage, setLabActionMessage] = useState<string | null>(null);
  const labImportInputRef = useRef<HTMLInputElement | null>(null);

  // Track initial state to detect dirty edits
  const [initialSettingsSnapshot, setInitialSettingsSnapshot] = useState<string>('');

  // System health state
  const [systemHealth, setSystemHealth] = useState<any>(null);
  const [healthChecking, setHealthChecking] = useState(false);

  // Admin password change inputs
  const [adminPassOld, setAdminPassOld] = useState('');
  const [adminPassNew, setAdminPassNew] = useState('');
  const [secPassNew, setSecPassNew] = useState('');
  const [restorePassInput, setRestorePassInput] = useState('');
  const [restoreFileJson, setRestoreFileJson] = useState<any>(null);
  const [isExportingBackup, setIsExportingBackup] = useState(false);

  // Export a verified PostgreSQL-backed backup through the server API.
  // The browser never builds the backup from local state or caches.
  const handleExportFullBackup = async () => {
    if (isExportingBackup) return;
    setIsExportingBackup(true);
    try {
      const response = await fetch('/api/backup/export-all', {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.verified || payload?.source !== 'PostgreSQL') {
        const message = payload?.error || 'فشل إنشاء النسخة الاحتياطية من PostgreSQL';
        throw new Error(message);
      }

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const datePart = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      link.href = url;
      link.download = `clinic_backup_${datePart}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      alert(`✅ تم إنشاء النسخة الاحتياطية من PostgreSQL بنجاح\nعدد السجلات: ${payload.documentsCount ?? 0}`);
    } catch (error: any) {
      console.error('Full backup export failed:', error);
      alert(`❌ لم يتم إنشاء النسخة الاحتياطية: ${error?.message || 'خطأ غير معروف'}`);
    } finally {
      setIsExportingBackup(false);
    }
  };

  // Drugs Database Management State
  const [drugsList, setDrugsList] = useState<EgyptianDrug[]>([]);
  const [drugsTotalCount, setDrugsTotalCount] = useState<number>(0);
  const [isDrugsLoading, setIsDrugsLoading] = useState(false);
  const [drugSearch, setDrugSearch] = useState('');
  const [drugCategoryFilter, setDrugCategoryFilter] = useState('all');
  const [drugPage, setDrugPage] = useState(1);
  const [isImportingDrugs, setIsImportingDrugs] = useState(false);
  const [drugImportProgress, setDrugImportProgress] = useState<{ done: number; total: number } | null>(null);
  const [drugActionMsg, setDrugActionMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [isAddDrugModalOpen, setIsAddDrugModalOpen] = useState(false);
  const [newDrugForm, setNewDrugForm] = useState({
    commercialNameEn: '',
    commercialNameAr: '',
    scientificName: '',
    dosageForm: 'tablet',
    route: 'Oral',
    drugClass: '',
    manufacturer: '',
    price: '',
    instructions: ''
  });
  const drugFileInputRef = useRef<HTMLInputElement | null>(null);

  // Refresh drugs list and counts
  const refreshDrugsData = async () => {
    setIsDrugsLoading(true);
    try {
      const all = await getAllLoadedDrugs();
      setDrugsList(all);
      const sqlRes = await getSqlDrugCount();
      setDrugsTotalCount(Math.max(all.length, sqlRes.count));
    } catch (e) {
      console.warn('Error refreshing drugs:', e);
    } finally {
      setIsDrugsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'prescription') {
      refreshDrugsData();
    }
  }, [activeTab]);

  // Handle drug file upload
  const handleDrugFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImportingDrugs(true);
    setDrugImportProgress({ done: 0, total: 100 });
    setDrugActionMsg({ text: `جاري قراءة واستيراد ملف الأدوية (${file.name})... يرجى الانتظار`, type: 'info' });

    try {
      const count = await importDrugsFromFile(file, (done, total) => {
        setDrugImportProgress({ done, total });
      });

      setDrugActionMsg({ 
        text: `تم استيراد ${count.toLocaleString()} دواء بنجاح وحفظها بقاعدة بيانات الخادم والذاكرة المحلية!`, 
        type: 'success' 
      });
      await refreshDrugsData();
    } catch (err: any) {
      setDrugActionMsg({ 
        text: `خطأ أثناء الاستيراد: ${err?.message || 'تعذر استكمال العملية'}`, 
        type: 'error' 
      });
    } finally {
      setIsImportingDrugs(false);
      setDrugImportProgress(null);
      if (drugFileInputRef.current) drugFileInputRef.current.value = '';
    }
  };

  // Seed default Egyptian formulary
  const handleSeedEssentialDrugs = async () => {
    if (!window.confirm('هل تريد تحميل قاعدة الأدوية الأساسية المصرية (120+ صنف علاجي شائع في العيادات)؟')) return;
    setIsDrugsLoading(true);
    try {
      const count = await seedEssentialEgyptianDrugs();
      setDrugActionMsg({ 
        text: `تم تحميل ${count} دواء مصري أساسي بنجاح وتثبيتها في الروشتة!`, 
        type: 'success' 
      });
      await refreshDrugsData();
    } catch (err: any) {
      setDrugActionMsg({ text: `خطأ: ${err?.message}`, type: 'error' });
    } finally {
      setIsDrugsLoading(false);
    }
  };

  // Clear all drugs
  const handleClearAllDrugs = async () => {
    if (!window.confirm('تحذير: هل أنت متأكد من تفريغ ومسح كافة الأدوية من قاعدة البيانات؟')) return;
    setIsDrugsLoading(true);
    try {
      await clearAllDrugs();
      setDrugActionMsg({ text: 'تم تفريغ قاعدة بيانات الأدوية بنجاح.', type: 'info' });
      await refreshDrugsData();
    } catch (err: any) {
      setDrugActionMsg({ text: `خطأ: ${err?.message}`, type: 'error' });
    } finally {
      setIsDrugsLoading(false);
    }
  };

  // Delete single drug
  const handleDeleteSingleDrug = async (drugName: string) => {
    if (!window.confirm(`هل أنت متأكد من حذف دواء "${drugName}"؟`)) return;
    try {
      await deleteDrug(drugName);
      setDrugActionMsg({ text: `تم حذف "${drugName}" بنجاح`, type: 'info' });
      await refreshDrugsData();
    } catch (err: any) {
      setDrugActionMsg({ text: `تعذر الحذف: ${err?.message}`, type: 'error' });
    }
  };

  // Save new custom drug
  const handleSaveNewDrug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDrugForm.commercialNameEn.trim()) {
      alert('يرجى كتابة الاسم التجاري للدواء');
      return;
    }
    try {
      const customItem: EgyptianDrug = {
        commercialNameEn: newDrugForm.commercialNameEn.trim(),
        commercialNameAr: newDrugForm.commercialNameAr.trim() || undefined,
        scientificName: newDrugForm.scientificName.trim() || undefined,
        dosageForm: newDrugForm.dosageForm || 'tablet',
        route: newDrugForm.route || 'Oral',
        drugClass: newDrugForm.drugClass.trim() || undefined,
        manufacturer: newDrugForm.manufacturer.trim() || undefined,
        price: newDrugForm.price ? String(newDrugForm.price) : undefined,
        instructions: newDrugForm.instructions.trim() || undefined
      };
      await saveCustomDrug(customItem.commercialNameEn);
      setDrugActionMsg({ text: `تم إضافة دواء "${customItem.commercialNameEn}" بنجاح إلى قاعدة الروشتة`, type: 'success' });
      setIsAddDrugModalOpen(false);
      setNewDrugForm({
        commercialNameEn: '',
        commercialNameAr: '',
        scientificName: '',
        dosageForm: 'tablet',
        route: 'Oral',
        drugClass: '',
        manufacturer: '',
        price: '',
        instructions: ''
      });
      await refreshDrugsData();
    } catch (err: any) {
      alert(`خطأ: ${err?.message}`);
    }
  };

  // Load from PostgreSQL API on mount
  useEffect(() => {
    let isMounted = true;
    async function fetchDatabaseSettings() {
      setIsLoading(true);
      try {
        const loaded = await loadSettingsFromDatabase();
        if (isMounted) {
          setSettings(loaded);
          setInitialSettingsSnapshot(JSON.stringify(loaded));
        }
      } catch (err: any) {
        console.error('Settings load error:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    fetchDatabaseSettings();
    return () => { isMounted = false; };
  }, []);

  // Fetch health check info when navigating to system tab
  useEffect(() => {
    if (activeTab === 'system' || activeTab === 'backup') {
      refreshSystemHealth();
    }
  }, [activeTab]);

  async function refreshSystemHealth() {
    setHealthChecking(true);
    try {
      const res = await fetch('/api/system/health');
      if (res.ok) {
        const data = await res.json();
        setSystemHealth(data);
      }
    } catch (e) {
      console.warn('Health check error:', e);
    } finally {
      setHealthChecking(false);
    }
  }

  // Dirty state calculation
  const isDirty = useMemo(() => {
    if (!initialSettingsSnapshot) return false;
    return JSON.stringify(settings) !== initialSettingsSnapshot;
  }, [settings, initialSettingsSnapshot]);

  // Filtered drugs calculation
  const filteredDrugs = useMemo(() => {
    let list = drugsList;
    if (drugCategoryFilter !== 'all') {
      const cat = drugCategoryFilter.toLowerCase();
      list = list.filter(d => {
        const form = (d.dosageForm || '').toLowerCase();
        const route = (d.route || '').toLowerCase();
        const dClass = (d.drugClass || '').toLowerCase();
        if (cat === 'tablet') return form.includes('tab') || form.includes('cap') || form.includes('قرص') || form.includes('كبسول');
        if (cat === 'syrup') return form.includes('syr') || form.includes('susp') || form.includes('شراب');
        if (cat === 'injection') return form.includes('inj') || form.includes('vial') || form.includes('amp') || form.includes('حقن');
        if (cat === 'topical') return form.includes('cream') || form.includes('oint') || form.includes('gel') || form.includes('مرهم') || form.includes('كريم');
        if (cat === 'drops') return form.includes('drop') || form.includes('قطر');
        if (cat === 'cardio') return dClass.includes('cardio') || dClass.includes('hypertens') || dClass.includes('heart');
        if (cat === 'antibiotic') return dClass.includes('anti') || dClass.includes('cepha') || dClass.includes('penicil');
        return true;
      });
    }
    if (drugSearch.trim()) {
      const q = drugSearch.toLowerCase().trim();
      const normQ = normalizeArabicSearchText(q);
      list = list.filter(d => {
        const en = (d.commercialNameEn || '').toLowerCase();
        const ar = normalizeArabicSearchText(d.commercialNameAr || '');
        const sc = (d.scientificName || '').toLowerCase();
        const cls = (d.drugClass || '').toLowerCase();
        return en.includes(q) || ar.includes(normQ) || sc.includes(q) || cls.includes(q);
      });
    }
    return list;
  }, [drugsList, drugCategoryFilter, drugSearch]);

  const DRUGS_PER_PAGE = 25;
  const totalDrugPages = Math.ceil(filteredDrugs.length / DRUGS_PER_PAGE) || 1;
  const paginatedDrugs = useMemo(() => {
    const start = (drugPage - 1) * DRUGS_PER_PAGE;
    return filteredDrugs.slice(start, start + DRUGS_PER_PAGE);
  }, [filteredDrugs, drugPage]);

  // Filter sections by search query
  const filteredSections = useMemo(() => {
    if (!searchQuery.trim()) return SECTIONS;
    const q = searchQuery.toLowerCase().trim();
    return SECTIONS.filter(s => 
      s.labelAr.toLowerCase().includes(q) ||
      s.labelEn.toLowerCase().includes(q) ||
      s.keywords.some(k => k.includes(q))
    );
  }, [searchQuery]);

  // Deep update helper
  const updateSection = <K extends keyof UnifiedClinicSettings>(
    section: K, 
    patch: Partial<UnifiedClinicSettings[K]>
  ) => {
    setSettings(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        ...patch
      }
    }));
  };

  // Sync to parent App.tsx props
  const syncToAppProps = (newSettings: UnifiedClinicSettings) => {
    try {
      if (props.setCustomClinicName) props.setCustomClinicName(newSettings.clinic.name);
      if (props.setClinicAddress) props.setClinicAddress(newSettings.clinic.address);
      if (props.setClinicPhone) props.setClinicPhone(newSettings.clinic.telephone);
      if (props.setPrimaryPrices) props.setPrimaryPrices(newSettings.accounting.primaryPrices);
      if (props.setSecondaryPrices) props.setSecondaryPrices(newSettings.accounting.secondaryPrices);
      if (props.setClinicTaxNumber) props.setClinicTaxNumber(newSettings.accounting.taxNumber);
      if (props.setClinicTaxPercentage) props.setClinicTaxPercentage(newSettings.accounting.taxPercentage);
      if (props.setEnableTaxOnBills) props.setEnableTaxOnBills(newSettings.accounting.enableTaxOnBills);
      if (props.setClinicExpenses) props.setClinicExpenses(newSettings.accounting.fixedMonthlyExpenses);
      if (props.setClinicTarget) props.setClinicTarget(newSettings.accounting.monthlyTargetRevenue);
      if (props.setPrintQueueNoOnInvoice) props.setPrintQueueNoOnInvoice(newSettings.accounting.printQueueNoOnInvoice);
      if (props.setWaitCriticalThreshold) props.setWaitCriticalThreshold(newSettings.queue.waitCriticalThreshold);
      if (props.setWaitMediumThreshold) props.setWaitMediumThreshold(newSettings.queue.waitMediumThreshold);
      if (props.setExamLimitExam) props.setExamLimitExam(newSettings.queue.examLimitExam);
      if (props.setExamLimitConsultation) props.setExamLimitConsultation(newSettings.queue.examLimitConsultation);
      if (props.setEnableVoiceCall) props.setEnableVoiceCall(newSettings.voice.enabled);
      if (props.setVoiceTemplate) props.setVoiceTemplate(newSettings.voice.callTextFormat);
      if (props.setSelectedVoiceURI) props.setSelectedVoiceURI(newSettings.voice.voiceURI);
      if (props.setVoicePitch) props.setVoicePitch(newSettings.voice.pitch);
      if (props.setVoiceRate) props.setVoiceRate(newSettings.voice.rate);
      if (props.setVoiceVolume) props.setVoiceVolume(newSettings.voice.volume);
      if (props.setChimeSoundType) props.setChimeSoundType(newSettings.voice.chimeSound);
      if (props.setExceededChimeSoundType) props.setExceededChimeSoundType(newSettings.voice.exceededChimeSound);
      if (props.setCustomLabName) props.setCustomLabName(newSettings.laboratory.labName);
      if (props.setLabTestsCatalog) props.setLabTestsCatalog(newSettings.laboratory.testsCatalog);
      if (props.setLabViewPermission) props.setLabViewPermission(newSettings.laboratory.viewPermission);
      if (props.setLabEditPermission) props.setLabEditPermission(newSettings.laboratory.editPermission);
      if (props.setLabDeletePermission) props.setLabDeletePermission(newSettings.laboratory.deletePermission);
      if (props.setWhatsappTemplate) props.setWhatsappTemplate(newSettings.general.whatsappTemplate);
      if (props.setHideDemoData) props.setHideDemoData(newSettings.general.hideDemoData);
      if (props.setEnableSoundAlerts) props.setEnableSoundAlerts(newSettings.general.enableSoundAlerts);
    } catch (e) {
      console.warn('Sync to app props notice:', e);
    }
  };

  // Lab Catalog Filter logic
  const filteredLabTests = useMemo(() => {
    const catalog = settings.laboratory.testsCatalog || [];
    let list = catalog;

    if (labCategoryFilter !== 'all') {
      list = list.filter(t => {
        const remarks = (t.remarks || '').toLowerCase();
        const name = (t.name || '').toLowerCase();
        if (labCategoryFilter === 'blood') {
          return remarks.includes('serum') || remarks.includes('edta') || remarks.includes('blood') || remarks.includes('citrate') || name.includes('دم') || name.includes('سيروم');
        }
        if (labCategoryFilter === 'urine') {
          return remarks.includes('urine') || name.includes('بول') || remarks.includes('بول');
        }
        if (labCategoryFilter === 'stool') {
          return remarks.includes('stool') || name.includes('براز') || remarks.includes('براز');
        }
        if (labCategoryFilter === 'culture') {
          return name.toLowerCase().includes('culture') || name.includes('مزرعة') || remarks.includes('swab') || remarks.includes('مسحة');
        }
        if (labCategoryFilter === 'hormones') {
          return name.includes('HCG') || name.includes('AMH') || name.includes('ACTH') || name.includes('Anti') || name.includes('هرمون') || name.includes('غدة') || name.includes('TSH') || name.includes('FSH') || name.includes('LH') || name.includes('PRL');
        }
        if (labCategoryFilter === 'other') {
          return !remarks.includes('serum') && !remarks.includes('edta') && !remarks.includes('blood') && !remarks.includes('urine') && !remarks.includes('stool') && !name.toLowerCase().includes('culture');
        }
        return true;
      });
    }

    if (labTestSearchQuery.trim()) {
      const q = normalizeArabicSearchText(labTestSearchQuery.trim().toLowerCase());
      list = list.filter(t => {
        const normName = normalizeArabicSearchText(t.name || '').toLowerCase();
        const normRemarks = normalizeArabicSearchText(t.remarks || '').toLowerCase();
        const noStr = String(t.no);
        const priceStr = String(t.price);
        return normName.includes(q) || normRemarks.includes(q) || noStr.includes(q) || priceStr.includes(q);
      });
    }

    return list;
  }, [settings.laboratory.testsCatalog, labCategoryFilter, labTestSearchQuery]);

  // Lab Catalog Metrics
  const labMetrics = useMemo(() => {
    const catalog = settings.laboratory.testsCatalog || [];
    const count = catalog.length;
    const avgPrice = count > 0 ? Math.round(catalog.reduce((acc, t) => acc + (Number(t.price) || 0), 0) / count) : 0;
    const maxPrice = count > 0 ? Math.max(...catalog.map(t => Number(t.price) || 0)) : 0;
    const minPrice = count > 0 ? Math.min(...catalog.map(t => Number(t.price) || 0)) : 0;
    return { count, avgPrice, maxPrice, minPrice };
  }, [settings.laboratory.testsCatalog]);

  const showLabToast = (msg: string) => {
    setLabActionMessage(msg);
    setTimeout(() => setLabActionMessage(null), 3500);
  };

  const handleAddLabTest = () => {
    if (!newTestName.trim()) {
      alert('يرجى إدخال اسم التحليل');
      return;
    }
    const priceNum = Number(newTestPrice);
    if (isNaN(priceNum) || priceNum < 0) {
      alert('يرجى إدخال سعر صحيح للتحليل');
      return;
    }

    const currentCatalog = settings.laboratory.testsCatalog || [];
    const nextNo = currentCatalog.length > 0 ? Math.max(...currentCatalog.map(t => t.no || 0)) + 1 : 1;
    
    const newTest: LabTestData = {
      no: nextNo,
      name: newTestName.trim(),
      price: priceNum,
      remarks: newTestRemarks.trim() || undefined
    };

    const updated = [newTest, ...currentCatalog];
    updateSection('laboratory', { testsCatalog: updated });
    setNewTestName('');
    setNewTestPrice('');
    setNewTestRemarks('');
    setIsAddTestOpen(false);
    showLabToast(`تم إضافة التحليل "${newTest.name}" بنجاح بسعر ${newTest.price} ج.م`);
  };

  const handleStartEditTest = (test: LabTestData) => {
    setEditingTestNo(test.no);
    setEditingTestName(test.name);
    setEditingTestPrice(String(test.price));
    setEditingTestRemarks(test.remarks || '');
  };

  const handleSaveEditTest = () => {
    if (editingTestNo === null) return;
    if (!editingTestName.trim()) {
      alert('اسم التحليل لا يمكن أن يكون فارغاً');
      return;
    }
    const priceNum = Number(editingTestPrice);
    if (isNaN(priceNum) || priceNum < 0) {
      alert('يرجى إدخال سعر صحيح');
      return;
    }

    const currentCatalog = settings.laboratory.testsCatalog || [];
    const updated = currentCatalog.map(t => {
      if (t.no === editingTestNo) {
        return {
          ...t,
          name: editingTestName.trim(),
          price: priceNum,
          remarks: editingTestRemarks.trim() || undefined
        };
      }
      return t;
    });

    updateSection('laboratory', { testsCatalog: updated });
    setEditingTestNo(null);
    showLabToast('تم تعديل بيانات وسعر التحليل بنجاح');
  };

  const handleCancelEditTest = () => {
    setEditingTestNo(null);
  };

  const handleDeleteLabTest = (test: LabTestData) => {
    if (confirm(`هل أنت متأكد من حذف التحليل "${test.name}" (كود #${test.no}) من دليل المعمل؟`)) {
      const currentCatalog = settings.laboratory.testsCatalog || [];
      const updated = currentCatalog.filter(t => t.no !== test.no);
      updateSection('laboratory', { testsCatalog: updated });
      showLabToast(`تم حذف التحليل "${test.name}" من الدليل`);
    }
  };

  const handleBulkPriceAdjust = (percent: number) => {
    if (!percent || isNaN(percent)) return;
    if (confirm(`هل أنت متأكد من تعديل جميع أسعار التحاليل بنسبة ${percent > 0 ? `+${percent}%` : `${percent}%`}؟ (يمكنك الضغط على زر الحفظ بالأعلى لتثبيت التغييرات في الخادم المركزي)`)) {
      const currentCatalog = settings.laboratory.testsCatalog || [];
      const updated = currentCatalog.map(t => {
        const newPrice = Math.max(5, Math.round((t.price * (1 + percent / 100)) / 5) * 5);
        return { ...t, price: newPrice };
      });
      updateSection('laboratory', { testsCatalog: updated });
      showLabToast(`تم تطبيق تعديل الأسعار بنسبة ${percent}% على جميع الفحوصات`);
    }
  };

  const handleResetLabCatalog = () => {
    if (confirm('⚠️ تحذير: هل أنت متأكد من استعادة دليل التحاليل الافتراضي بالكامل (176+ فحص طبي بالأسعار الرسمية)؟ سيتم استبدال الكتالوج الحالي.')) {
      updateSection('laboratory', { testsCatalog: [...LAB_TESTS_REFERENCE] });
      showLabToast('تمت استعادة دليل التحاليل الافتراضي الأصلي بنجاح');
    }
  };

  const handleExportLabJson = () => {
    const catalog = settings.laboratory.testsCatalog || [];
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(catalog, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `lab_tests_catalog_${new Date().toISOString().substring(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleExportLabCsv = () => {
    const catalog = settings.laboratory.testsCatalog || [];
    let csvContent = "\uFEFFالكود,اسم التحليل,السعر (ج.م),نوع العينة والملاحظات\n";
    catalog.forEach(t => {
      const cleanName = (t.name || '').replace(/"/g, '""');
      const cleanRemarks = (t.remarks || '').replace(/"/g, '""');
      csvContent += `${t.no},"${cleanName}",${t.price},"${cleanRemarks}"\n`;
    });
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `lab_tests_catalog_${new Date().toISOString().substring(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleImportLabJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (Array.isArray(json) && json.length > 0 && json.every(item => item.name && typeof item.price === 'number')) {
          updateSection('laboratory', { testsCatalog: json });
          showLabToast(`تم استيراد ${json.length} تحليل بنجاح من الملف`);
        } else {
          alert('الملف غير متوافق. يجب أن يحتوي على مصفوفة تحاليل صالحة بصيغة JSON.');
        }
      } catch (err: any) {
        alert('خطأ في قراءة ملف JSON: ' + err.message);
      }
    };
    reader.readAsText(file);
    if (labImportInputRef.current) labImportInputRef.current.value = '';
  };

  // Save changes to PostgreSQL
  const handleSave = async () => {
    setIsSaving(true);
    setErrorMessage(null);
    setSaveSuccessMessage(null);
    try {
      const ok = await saveSettingsToDatabase(settings);
      if (ok) {
        setInitialSettingsSnapshot(JSON.stringify(settings));
        syncToAppProps(settings);
        setSaveSuccessMessage('تم حفظ الإعدادات بنجاح في قاعدة بيانات PostgreSQL المركزية');
        setTimeout(() => setSaveSuccessMessage(null), 4000);
      } else {
        setErrorMessage('تعذر حفظ الإعدادات في الخادم. يرجى التحقق من اتصال الشبكة.');
      }
    } catch (e: any) {
      setErrorMessage(e.message || 'حدث خطأ أثناء الحفظ');
    } finally {
      setIsSaving(false);
    }
  };

  // Reset current section to default
  const handleResetSection = (sec: SettingsSectionKey) => {
    if (confirm(`هل أنت متأكد من استعادة القيم الافتراضية لقسم "${SECTIONS.find(s => s.id === sec)?.labelAr}"؟ (لن يتم تثبيت التغيير إلا بعد الضغط على حفظ)`)) {
      setSettings(prev => ({
        ...prev,
        [sec]: JSON.parse(JSON.stringify(DEFAULT_UNIFIED_SETTINGS[sec]))
      }));
    }
  };

  // Voice Test Function
  const handleTestVoice = () => {
    if (!('speechSynthesis' in window)) {
      alert('متصفحك لا يدعم تحويل النص إلى صوت (Web Speech API)');
      return;
    }
    window.speechSynthesis.cancel();
    const text = settings.voice.callTextFormat.replace('{name}', 'أحمد محمد علي');
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = settings.voice.language || 'ar-SA';
    utterance.rate = settings.voice.rate || 0.95;
    utterance.pitch = settings.voice.pitch || 1.0;
    utterance.volume = settings.voice.volume || 1.0;
    
    if (settings.voice.voiceURI) {
      const voices = window.speechSynthesis.getVoices();
      const v = voices.find(voice => voice.voiceURI === settings.voice.voiceURI);
      if (v) utterance.voice = v;
    }
    window.speechSynthesis.speak(utterance);
  };

  // Test Print Function
  const handleTestPrint = () => {
    const dummyPatient: Patient = {
      id: 'test-patient-001',
      name: 'أحمد محمود عبد الرحمن',
      age: '45 سنة',
      gender: 'ذكر',
      phone: '01000000000',
      registrationTime: new Date().toISOString(),
      status: 'بالانتظار',
      primaryService: 'كشف',
      primaryServiceValue: 120,
      secondaryService: 'لا يوجد',
      secondaryServiceValue: 0
    };

    printPrescriptionWithEngine({
      patient: dummyPatient,
      items: STANDARD_10_MEDICATIONS,
      calibration: settings.printing.calibration,
      requestedLabs: ['CBC', 'Lipid Profile', 'HbA1c'],
      requestedScans: ['Abdominal Ultrasound']
    });
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 text-slate-800 font-sans select-none overflow-hidden" dir="rtl">
      
      {/* Top Header Bar */}
      <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-rose-700 flex items-center justify-center shadow-lg shadow-rose-900/30">
            <Sliders className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-black tracking-tight flex items-center gap-2">
              <span>مركز الإعدادات الموحد</span>
              <span className="text-[10px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 px-2 py-0.5 rounded-full">
                PostgreSQL Architecture
              </span>
            </h2>
            <p className="text-[11px] text-slate-400">
              إدارة وضبط منظومة العيادة الطبية الشاملة ومحرك الروشتة والأدوار
            </p>
          </div>
        </div>

        {/* Search Input in Header */}
        <div className="flex items-center gap-3 w-72 max-w-xs">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
            <input
              type="text"
              placeholder="ابحث في الإعدادات... (طابعة، نداء، أسعار)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg pr-9 pl-3 py-1.5 text-xs text-slate-100 placeholder-slate-400 outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 transition"
            />
          </div>
        </div>
      </div>

      {/* Notifications / Alerts Bar */}
      {saveSuccessMessage && (
        <div className="bg-emerald-600 text-white px-4 py-2 text-xs font-bold flex items-center justify-between shrink-0 animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4" />
            <span>{saveSuccessMessage}</span>
          </div>
          <button onClick={() => setSaveSuccessMessage(null)} className="text-white hover:text-emerald-100 text-xs">✕</button>
        </div>
      )}

      {errorMessage && (
        <div className="bg-rose-600 text-white px-4 py-2 text-xs font-bold flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-white hover:text-rose-100 text-xs">✕</button>
        </div>
      )}

      {/* Main Layout: Sidebar Navigation + Content Area */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        
        {/* Sidebar Tabs */}
        <div className="w-64 bg-slate-100/80 border-l border-slate-200 flex flex-col shrink-0 overflow-y-auto p-2 space-y-1">
          <div className="px-2 py-1 text-[10px] font-black text-slate-400 uppercase tracking-wider">
            أقسام الإعدادات
          </div>
          {filteredSections.map(sec => {
            const Icon = sec.icon;
            const isActive = activeTab === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveTab(sec.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-bold transition text-right cursor-pointer ${
                  isActive 
                    ? 'bg-rose-700 text-white shadow-sm shadow-rose-700/20' 
                    : 'text-slate-700 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                <div className="flex-1 min-w-0">
                  <div className="truncate">{sec.labelAr}</div>
                  <div className={`text-[9px] font-medium truncate ${isActive ? 'text-rose-200' : 'text-slate-400'}`}>{sec.labelEn}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Main Content Area */}
        <div className="flex-1 bg-slate-50 overflow-y-auto p-6 flex flex-col">
          {isLoading ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 space-y-3">
              <RefreshCw className="w-8 h-8 animate-spin text-rose-600" />
              <p className="text-sm font-bold">جاري تحميل إعدادات العيادة من خادم PostgreSQL...</p>
            </div>
          ) : (
            <div className="max-w-4xl w-full mx-auto space-y-6 pb-12">
              
              {/* Section Header with Reset Button */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div>
                  <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                    <span>{SECTIONS.find(s => s.id === activeTab)?.labelAr}</span>
                    <span className="text-xs font-normal text-slate-500">({SECTIONS.find(s => s.id === activeTab)?.labelEn})</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    قم بتعديل المعاملات المطلوبة ثم اضغط حفظ لتطبيق التحديثات فوراً.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleResetSection(activeTab)}
                    className="flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-rose-700 bg-white hover:bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg transition"
                    title="استعادة القيم الافتراضية لهذا القسم فقط"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                    <span>استعادة الافتراضي</span>
                  </button>
                </div>
              </div>

              {/* ========================================== */}
              {/* A. CLINIC INFORMATION                      */}
              {/* ========================================== */}
              {activeTab === 'clinic' && (
                <div className="space-y-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <Building className="w-4 h-4 text-rose-600" />
                      <span>الهوية واسم العيادة</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1 md:col-span-2">
                        <label className="block text-xs font-bold text-slate-700">عنوان العيادة الرئيسي (الظاهر بأعلى النظام والتقارير)</label>
                        <input
                          type="text"
                          value={settings.clinic.name}
                          onChange={(e) => updateSection('clinic', { name: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">اسم العيادة بالعربية</label>
                        <input
                          type="text"
                          value={settings.clinic.nameAr}
                          onChange={(e) => updateSection('clinic', { nameAr: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">اسم العيادة بالإنجليزية</label>
                        <input
                          type="text"
                          value={settings.clinic.nameEn}
                          onChange={(e) => updateSection('clinic', { nameEn: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                          dir="ltr"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">التخصص الطبي الرئيسي</label>
                        <input
                          type="text"
                          value={settings.clinic.specialty}
                          onChange={(e) => updateSection('clinic', { specialty: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">مواعيد وساعات العمل</label>
                        <input
                          type="text"
                          value={settings.clinic.workingHours}
                          onChange={(e) => updateSection('clinic', { workingHours: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <Phone className="w-4 h-4 text-rose-600" />
                      <span>بيانات التواصل والموقع الجغرافي</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1 md:col-span-2">
                        <label className="block text-xs font-bold text-slate-700">عنوان المقر والشارع</label>
                        <input
                          type="text"
                          value={settings.clinic.address}
                          onChange={(e) => updateSection('clinic', { address: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">هاتف العيادة الأرضي</label>
                        <input
                          type="text"
                          value={settings.clinic.telephone}
                          onChange={(e) => updateSection('clinic', { telephone: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">رقم المحمول / الواتساب</label>
                        <input
                          type="text"
                          value={settings.clinic.mobile}
                          onChange={(e) => updateSection('clinic', { mobile: e.target.value, whatsapp: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">البريد الإلكتروني</label>
                        <input
                          type="email"
                          value={settings.clinic.email}
                          onChange={(e) => updateSection('clinic', { email: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                          dir="ltr"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">صفحة فيسبوك أو الموقع الإلكتروني</label>
                        <input
                          type="text"
                          value={settings.clinic.website}
                          onChange={(e) => updateSection('clinic', { website: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                          dir="ltr"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================== */}
              {/* B. DOCTOR PROFILE                          */}
              {/* ========================================== */}
              {activeTab === 'doctor' && (
                <div className="space-y-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <User className="w-4 h-4 text-rose-600" />
                      <span>بيانات الطبيب المعالج والاعتمادات</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">اسم الطبيب بالعربية</label>
                        <input
                          type="text"
                          value={settings.doctor.nameAr}
                          onChange={(e) => updateSection('doctor', { nameAr: e.target.value, name: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">اسم الطبيب بالإنجليزية</label>
                        <input
                          type="text"
                          value={settings.doctor.nameEn}
                          onChange={(e) => updateSection('doctor', { nameEn: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                          dir="ltr"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">التخصص والدرجة العلمية</label>
                        <input
                          type="text"
                          value={settings.doctor.specialty}
                          onChange={(e) => updateSection('doctor', { specialty: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">رقم القيد بنقابة الأطباء / الترخيص</label>
                        <input
                          type="text"
                          value={settings.doctor.registrationNumber}
                          onChange={(e) => updateSection('doctor', { registrationNumber: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                        />
                      </div>
                      <div className="space-y-1 md:col-span-2">
                        <label className="block text-xs font-bold text-slate-700">المؤهلات والزمالات العلمية (تظهر بأسفل الروشتات والتقارير)</label>
                        <textarea
                          rows={2}
                          value={settings.doctor.qualifications}
                          onChange={(e) => updateSection('doctor', { qualifications: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================== */}
              {/* C. PATIENT & EMR                           */}
              {/* ========================================== */}
              {activeTab === 'emr' && (
                <div className="space-y-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <FileText className="w-4 h-4 text-rose-600" />
                      <span>قواعد عرض وسجلات المرضى (EMR)</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">الترتيب الافتراضي للمرضى في القائمة</label>
                        <select
                          value={settings.emr.defaultSorting}
                          onChange={(e) => updateSection('emr', { defaultSorting: e.target.value as any })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        >
                          <option value="registrationTime">حسب وقت التسجيل (الأسبقية)</option>
                          <option value="name">أبجدياً حسب اسم المريض</option>
                          <option value="status">حسب حالة الكشف الحالية</option>
                          <option value="age">حسب الفئة العمرية</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">تنسيق كود ومعرف المريض (Patient ID)</label>
                        <select
                          value={settings.emr.patientIdFormat}
                          onChange={(e) => updateSection('emr', { patientIdFormat: e.target.value as any })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        >
                          <option value="auto-increment">ترقيم متسلسل تلقائي (001, 002...)</option>
                          <option value="timestamp-hash">معرف فريد زمني آمن</option>
                          <option value="date-prefix">تاريخ التسجيل + رقم تسلسلي</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">طريقة حساب العمر الافتراضية</label>
                        <select
                          value={settings.emr.defaultAgeCalculation}
                          onChange={(e) => updateSection('emr', { defaultAgeCalculation: e.target.value as any })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        >
                          <option value="dob-exact">حساب دقيق من تاريخ الميلاد (سنة + شهر)</option>
                          <option value="manual-input">إدخال العمر يدوياً مباشرة</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">الفاصل الزمني للحفظ التلقائي للسجل الطبي (ثوانٍ)</label>
                        <input
                          type="number"
                          value={settings.emr.autoSaveIntervalSeconds}
                          onChange={(e) => updateSection('emr', { autoSaveIntervalSeconds: Number(e.target.value) })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                      </div>
                      <div className="md:col-span-2 pt-2 border-t border-slate-100 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-slate-800">حظر تعديل الجلسات والكشوفات المكتملة</div>
                          <div className="text-[11px] text-slate-500">منع تعديل تفاصيل الكشف بعد طباعة الروشتة وخروج المريض إلا بإذن المدير</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={settings.emr.restrictFinishedSessions}
                          onChange={(e) => updateSection('emr', { restrictFinishedSessions: e.target.checked })}
                          className="w-4 h-4 text-rose-600 rounded cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================== */}
              {/* D. VISITS SETTINGS                         */}
              {/* ========================================== */}
              {activeTab === 'visits' && (
                <div className="space-y-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <Clock className="w-4 h-4 text-rose-600" />
                      <span>قواعد وسياسات الزيارات والاستشارات</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">نوع الزيارة الافتراضي عند التسجيل</label>
                        <select
                          value={settings.visits.defaultVisitType}
                          onChange={(e) => updateSection('visits', { defaultVisitType: e.target.value as any })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        >
                          <option value="كشف">كشف جديد</option>
                          <option value="استشارة">استشارة</option>
                          <option value="متابعة">متابعة دورية</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">مدة صلاحية الاستشارة المجانية (أيام)</label>
                        <input
                          type="number"
                          value={settings.visits.defaultConsultationSettings.freeConsultationDays}
                          onChange={(e) => updateSection('visits', {
                            defaultConsultationSettings: {
                              ...settings.visits.defaultConsultationSettings,
                              freeConsultationDays: Number(e.target.value)
                            }
                          })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">سلوك الحفظ في شاشة الكشف</label>
                        <select
                          value={settings.visits.autoSaveBehavior}
                          onChange={(e) => updateSection('visits', { autoSaveBehavior: e.target.value as any })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        >
                          <option value="immediate">حفظ فوري متزامن مع كل إدخال</option>
                          <option value="debounced">حفظ هادئ بعد توقف الكتابة (Debounced)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">إنهاء الجلسة تلقائياً عند طباعة الروشتة</label>
                        <select
                          value={settings.visits.autoCloseVisitOnPrint ? 'yes' : 'no'}
                          onChange={(e) => updateSection('visits', { autoCloseVisitOnPrint: e.target.value === 'yes' })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        >
                          <option value="no">البقاء في شاشة المريض حتى يضغط الطبيب إنهاء</option>
                          <option value="yes">إغلاق ونقل المريض إلى "خارج العيادة" فور الطباعة</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================== */}
              {/* E. QUEUE & TV DISPLAY                      */}
              {/* ========================================== */}
              {activeTab === 'queue' && (
                <div className="space-y-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <Users className="w-4 h-4 text-rose-600" />
                      <span>قواعد الدور وأوقات الانتظار والكشف</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">رقم بداية الدور اليومي</label>
                        <input
                          type="number"
                          value={settings.queue.startingNumber}
                          onChange={(e) => updateSection('queue', { startingNumber: Number(e.target.value) })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">ساعة إعادة تصفير الدور تلقائياً (صباحاً)</label>
                        <input
                          type="number"
                          value={settings.queue.morningResetHour}
                          onChange={(e) => updateSection('queue', { morningResetHour: Number(e.target.value) })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">الحد التحذيري المتوسط لزمن الانتظار (دقيقة)</label>
                        <input
                          type="number"
                          value={settings.queue.waitMediumThreshold}
                          onChange={(e) => updateSection('queue', { waitMediumThreshold: Number(e.target.value) })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">الحد الحرج لزمن الانتظار المفرط (دقيقة)</label>
                        <input
                          type="number"
                          value={settings.queue.waitCriticalThreshold}
                          onChange={(e) => updateSection('queue', { waitCriticalThreshold: Number(e.target.value) })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">الحد الأقصى لزمن الكشف الجديد داخل الغرفة (دقيقة)</label>
                        <input
                          type="number"
                          value={settings.queue.examLimitExam}
                          onChange={(e) => updateSection('queue', { examLimitExam: Number(e.target.value) })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">الحد الأقصى لزمن الاستشارة والمتابعة (دقيقة)</label>
                        <input
                          type="number"
                          value={settings.queue.examLimitConsultation}
                          onChange={(e) => updateSection('queue', { examLimitConsultation: Number(e.target.value) })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* TV Screen Settings */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <h4 className="text-xs font-black text-rose-900 flex items-center justify-between border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-2">
                        <QrCode className="w-4 h-4 text-rose-600" />
                        <span>شاشة عرض الدور لصالة الانتظار (TV Calling Screen)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => window.open(window.location.origin + '?mode=display', '_blank')}
                        className="text-[10px] font-black text-rose-700 hover:text-rose-900 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>فتح شاشة التلفزيون في نافذة مستقلة</span>
                      </button>
                    </h4>
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">شريط الأخبار والترحيب المتحرك على شاشة التلفزيون</label>
                        <input
                          type="text"
                          value={settings.queue.tvMarqueeText}
                          onChange={(e) => updateSection('queue', { tvMarqueeText: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                      </div>
                      <div className="flex items-center justify-between pt-2">
                        <div>
                          <div className="text-xs font-bold text-slate-800">إظهار زر الاستدعاء العائم السريع للطبيب</div>
                          <div className="text-[11px] text-slate-500">زر عائم في أسفل يمين الشاشة لاستدعاء الحالة التالية بنقرة واحدة</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={settings.queue.enableFloatingSummon}
                          onChange={(e) => updateSection('queue', { enableFloatingSummon: e.target.checked })}
                          className="w-4 h-4 text-rose-600 rounded cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================== */}
              {/* F. PRESCRIPTION ENGINE & DRUG DATABASE     */}
              {/* ========================================== */}
              {activeTab === 'prescription' && (
                <div className="space-y-6">
                  {/* Notification Message */}
                  {drugActionMsg && (
                    <div className={`p-4 rounded-xl border flex items-center justify-between text-xs font-bold ${
                      drugActionMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
                      drugActionMsg.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-800' :
                      'bg-sky-50 border-sky-200 text-sky-800'
                    }`}>
                      <div className="flex items-center gap-2">
                        {drugActionMsg.type === 'success' ? <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" /> :
                         drugActionMsg.type === 'error' ? <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" /> :
                         <Sparkles className="w-5 h-5 text-sky-600 shrink-0" />}
                        <span>{drugActionMsg.text}</span>
                      </div>
                      <button 
                        type="button" 
                        onClick={() => setDrugActionMsg(null)} 
                        className="text-slate-400 hover:text-slate-600 p-1"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* 1. Prescription Rules Configuration */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <Layers className="w-4 h-4 text-rose-600" />
                      <span>قواعد ومنطق محرك كتابة الروشتة</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">الحد الأقصى للأصناف العلاجية في الروشتة الواحدة</label>
                        <input
                          type="number"
                          value={settings.prescription.maxMedications}
                          onChange={(e) => updateSection('prescription', { maxMedications: Number(e.target.value) })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                          max={15}
                          min={5}
                        />
                        <span className="text-[10px] text-slate-500">المعيار الذهبي المعتمد: 10 أصناف بحد أقصى</span>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">تنسيق عرض وتفاصيل الدواء</label>
                        <select
                          value={settings.prescription.drugDisplayFormat}
                          onChange={(e) => updateSection('prescription', { drugDisplayFormat: e.target.value as any })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        >
                          <option value="full-details">كامل التفاصيل (الاسم التجاري + الشكل + الجرعة + التعليمات)</option>
                          <option value="name-form-dose">الاسم والشكل والجرعة فقط</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">حجم خط كتابة الأدوية الأساسي (pt)</label>
                        <input
                          type="number"
                          step="0.5"
                          value={settings.prescription.fontSize}
                          onChange={(e) => updateSection('prescription', { fontSize: Number(e.target.value) })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">المسافة والتباعد بين الأسطر (Line Spacing)</label>
                        <input
                          type="number"
                          step="0.05"
                          value={settings.prescription.lineSpacing}
                          onChange={(e) => updateSection('prescription', { lineSpacing: Number(e.target.value) })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2. Drug Database Management & Upload Center */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-5">
                    {/* Header stats & sync info */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                      <div>
                        <h4 className="text-sm font-black text-rose-900 flex items-center gap-2">
                          <Pill className="w-5 h-5 text-rose-600" />
                          <span>إدارة ورفع قاعدة بيانات الأدوية للروشتة (Medications Database Hub)</span>
                        </h4>
                        <p className="text-[11px] font-medium text-slate-500 mt-1">
                          قاعدة أدوية الروشتة متزامنة مع خادم PostgreSQL وقاعدة البيانات المحلية المتصفحة (IndexedDB)
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                          <span className="text-[11px] font-bold text-rose-700">إجمالي الأدوية المسجلة:</span>
                          <span className="text-sm font-black text-rose-900 bg-white px-2 py-0.5 rounded border border-rose-200">
                            {drugsTotalCount.toLocaleString()} صنف
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={refreshDrugsData}
                          disabled={isDrugsLoading}
                          className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors"
                          title="تحديث البيانات"
                        >
                          <RefreshCw className={`w-4 h-4 ${isDrugsLoading ? 'animate-spin' : ''}`} />
                        </button>
                      </div>
                    </div>

                    {/* Import / Upload Dropzone */}
                    <div className="bg-gradient-to-br from-rose-50/60 to-slate-50 p-5 rounded-xl border-2 border-dashed border-rose-300 flex flex-col items-center justify-center text-center relative">
                      <input
                        type="file"
                        ref={drugFileInputRef}
                        onChange={handleDrugFileUpload}
                        accept=".csv, .json, .txt, text/csv, application/json"
                        className="hidden"
                        id="drug-file-upload-input"
                        disabled={isImportingDrugs}
                      />
                      
                      <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mb-2">
                        <Upload className="w-6 h-6" />
                      </div>
                      
                      <h5 className="text-xs font-black text-slate-800">
                        رفع ملف قاعدة بيانات الأدوية (CSV أو JSON أو TXT)
                      </h5>
                      <p className="text-[11px] text-slate-500 max-w-lg mt-1 mb-3">
                        يدعم ملفات الأدوية الضخمة (17,000+ صنف) مع التقسيم التلقائي إلى دفعات والحفظ التلقائي على السيرفر و IndexedDB.
                      </p>

                      {/* Progress Bar when importing */}
                      {isImportingDrugs && drugImportProgress && (
                        <div className="w-full max-w-md my-2 bg-white p-3 rounded-lg border border-rose-200 shadow-xs">
                          <div className="flex justify-between text-xs font-bold text-rose-800 mb-1">
                            <span>جاري معالجة وحفظ الأدوية...</span>
                            <span>{Math.round((drugImportProgress.done / (drugImportProgress.total || 1)) * 100)}% ({drugImportProgress.done.toLocaleString()} / {drugImportProgress.total.toLocaleString()})</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                            <div 
                              className="bg-rose-600 h-2.5 rounded-full transition-all duration-200"
                              style={{ width: `${Math.min(100, Math.round((drugImportProgress.done / (drugImportProgress.total || 1)) * 100))}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <label
                          htmlFor="drug-file-upload-input"
                          className={`cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs transition-all ${isImportingDrugs ? 'opacity-50 pointer-events-none' : ''}`}
                        >
                          <FileUp className="w-4 h-4" />
                          <span>اختيار ملف الأدوية ورفعه الآن</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => downloadSampleDrugTemplate()}
                          className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-bold transition-all shadow-xs"
                        >
                          <Download className="w-3.5 h-3.5 text-slate-500" />
                          <span>تحميل قالب CSV فارغ</span>
                        </button>
                      </div>
                    </div>

                    {/* Quick Tools & Seed Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSeedEssentialDrugs}
                          disabled={isDrugsLoading || isImportingDrugs}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold transition-colors"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                          <span>تحميل قاعدة الأدوية المصرية الأساسية (120+ صنف)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setIsAddDrugModalOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-xs font-bold transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5 text-rose-600" />
                          <span>إضافة دواء جديد يدوياً</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => exportDrugsAsJSON(drugsList)}
                          disabled={drugsList.length === 0}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-bold transition-colors"
                        >
                          <FileDown className="w-3.5 h-3.5 text-slate-500" />
                          <span>تصدير JSON</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => exportDrugsAsCSV(drugsList)}
                          disabled={drugsList.length === 0}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-bold transition-colors"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                          <span>تصدير CSV</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleClearAllDrugs}
                          disabled={drugsList.length === 0 || isDrugsLoading}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                          <span>تفريغ الأدوية</span>
                        </button>
                      </div>
                    </div>

                    {/* Search & Category Filter */}
                    <div className="space-y-3 pt-2">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <div className="relative flex-1">
                          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={drugSearch}
                            onChange={(e) => {
                              setDrugSearch(e.target.value);
                              setDrugPage(1);
                            }}
                            placeholder="بحث في الأدوية بالاسم التجاري (En/Ar)، المادة الفعالة، التصنيف..."
                            className="w-full pl-3 pr-9 py-2 bg-slate-50 focus:bg-white border border-slate-200 rounded-lg text-xs font-bold outline-none focus:border-rose-500"
                          />
                          {drugSearch && (
                            <button
                              type="button"
                              onClick={() => { setDrugSearch(''); setDrugPage(1); }}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Category Pills */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[
                          { id: 'all', label: 'كافة الأصناف' },
                          { id: 'tablet', label: '💊 أقراص وكبسولات' },
                          { id: 'syrup', label: '🧪 أشربة ومعلقات' },
                          { id: 'injection', label: '💉 حقن وفيال' },
                          { id: 'topical', label: '🧴 مراهم وكريمات' },
                          { id: 'drops', label: '💧 قطرات وبخاخات' },
                          { id: 'antibiotic', label: '🦠 مضادات حيوية' },
                          { id: 'cardio', label: '❤️ أدوية القلب والضغط' }
                        ].map(cat => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setDrugCategoryFilter(cat.id);
                              setDrugPage(1);
                            }}
                            className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all ${
                              drugCategoryFilter === cat.id
                                ? 'bg-rose-600 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Drugs Explorer Table */}
                    <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                      <div className="overflow-x-auto max-h-96">
                        <table className="w-full text-right text-xs">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold sticky top-0 z-10">
                            <tr>
                              <th className="p-2.5 w-12 text-center">#</th>
                              <th className="p-2.5">الاسم التجاري (Trade Name)</th>
                              <th className="p-2.5">الاسم بالعربي</th>
                              <th className="p-2.5">المادة الفعالة (Active Ingredient)</th>
                              <th className="p-2.5">الشكل والمسار</th>
                              <th className="p-2.5">التصنيف</th>
                              <th className="p-2.5">السعر (ج.م)</th>
                              <th className="p-2.5 text-center">إجراءات</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {paginatedDrugs.length === 0 ? (
                              <tr>
                                <td colSpan={8} className="p-8 text-center text-slate-400 font-medium">
                                  {drugSearch ? 'لا توجد أدوية مطابقة للبحث' : 'لا توجد أدوية مسجلة حالياً. يمكنك رفع ملف CSV/JSON أو تحميل الأدوية المصرية الأساسية.'}
                                </td>
                              </tr>
                            ) : (
                              paginatedDrugs.map((drug, idx) => {
                                const globalIdx = (drugPage - 1) * DRUGS_PER_PAGE + idx + 1;
                                return (
                                  <tr key={`${drug.commercialNameEn}-${idx}`} className="hover:bg-rose-50/40 transition-colors">
                                    <td className="p-2.5 text-center text-slate-400 font-mono text-[11px]">{globalIdx}</td>
                                    <td className="p-2.5 font-bold text-slate-800" dir="ltr">{drug.commercialNameEn}</td>
                                    <td className="p-2.5 font-bold text-rose-900">{drug.commercialNameAr || '—'}</td>
                                    <td className="p-2.5 text-slate-600 font-mono text-[11px]" dir="ltr">{drug.scientificName || '—'}</td>
                                    <td className="p-2.5">
                                      <span className="inline-block bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px] font-bold">
                                        {drug.dosageForm || 'tablet'} / {drug.route || 'Oral'}
                                      </span>
                                    </td>
                                    <td className="p-2.5 text-slate-500 text-[11px]">{drug.drugClass || '—'}</td>
                                    <td className="p-2.5 font-bold text-slate-700">
                                      {drug.price ? `${drug.price} ج.م` : '—'}
                                    </td>
                                    <td className="p-2.5 text-center">
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteSingleDrug(drug.commercialNameEn)}
                                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                                        title="حذف هذا الدواء"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>

                      {/* Pagination Bar */}
                      {totalDrugPages > 1 && (
                        <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs font-bold text-slate-600">
                          <div>
                            عرض صفحة {drugPage} من {totalDrugPages} (إجمالي النتائج: {filteredDrugs.length.toLocaleString()})
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setDrugPage(p => Math.max(1, p - 1))}
                              disabled={drugPage === 1}
                              className="px-2.5 py-1 bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-40"
                            >
                              السابق
                            </button>
                            <span className="px-2">{drugPage} / {totalDrugPages}</span>
                            <button
                              type="button"
                              onClick={() => setDrugPage(p => Math.min(totalDrugPages, p + 1))}
                              disabled={drugPage === totalDrugPages}
                              className="px-2.5 py-1 bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-40"
                            >
                              التالي
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Add Custom Drug Modal */}
                  {isAddDrugModalOpen && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                          <h4 className="text-sm font-black text-rose-900 flex items-center gap-2">
                            <Plus className="w-5 h-5 text-rose-600" />
                            <span>إضافة دواء جديد إلى قاعدة الروشتة</span>
                          </h4>
                          <button
                            type="button"
                            onClick={() => setIsAddDrugModalOpen(false)}
                            className="text-slate-400 hover:text-slate-600 p-1"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>

                        <form onSubmit={handleSaveNewDrug} className="space-y-3 text-xs">
                          <div className="space-y-1">
                            <label className="block font-bold text-slate-700">الاسم التجاري بالإنجليزية (مطلوب) *</label>
                            <input
                              type="text"
                              required
                              value={newDrugForm.commercialNameEn}
                              onChange={(e) => setNewDrugForm({ ...newDrugForm, commercialNameEn: e.target.value })}
                              placeholder="e.g. Panadol Extra 500mg"
                              className="w-full p-2.5 border border-slate-300 rounded-lg font-bold bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                              dir="ltr"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="block font-bold text-slate-700">الاسم بالعربي</label>
                              <input
                                type="text"
                                value={newDrugForm.commercialNameAr}
                                onChange={(e) => setNewDrugForm({ ...newDrugForm, commercialNameAr: e.target.value })}
                                placeholder="بنادول اكسترا"
                                className="w-full p-2.5 border border-slate-300 rounded-lg font-bold bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block font-bold text-slate-700">المادة الفعالة</label>
                              <input
                                type="text"
                                value={newDrugForm.scientificName}
                                onChange={(e) => setNewDrugForm({ ...newDrugForm, scientificName: e.target.value })}
                                placeholder="Paracetamol + Caffeine"
                                className="w-full p-2.5 border border-slate-300 rounded-lg font-bold bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                                dir="ltr"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <label className="block font-bold text-slate-700">الشكل الصيدلي</label>
                              <select
                                value={newDrugForm.dosageForm}
                                onChange={(e) => setNewDrugForm({ ...newDrugForm, dosageForm: e.target.value })}
                                className="w-full p-2.5 border border-slate-300 rounded-lg font-bold bg-slate-50 focus:bg-white outline-none"
                              >
                                <option value="tablet">أقراص (Tablet)</option>
                                <option value="capsule">كبسولات (Capsule)</option>
                                <option value="syrup">شراب (Syrup)</option>
                                <option value="suspension">معلق (Suspension)</option>
                                <option value="injection">حقن (Injection)</option>
                                <option value="cream">كريم (Cream)</option>
                                <option value="ointment">مرهم (Ointment)</option>
                                <option value="drops">قطرة (Drops)</option>
                                <option value="spray">بخاخ (Spray)</option>
                                <option value="suppository">لبوس (Suppository)</option>
                                <option value="sachet">فوار (Sachet)</option>
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label className="block font-bold text-slate-700">مسار الدواء</label>
                              <input
                                type="text"
                                value={newDrugForm.route}
                                onChange={(e) => setNewDrugForm({ ...newDrugForm, route: e.target.value })}
                                placeholder="Oral, IV, IM, Topical"
                                className="w-full p-2.5 border border-slate-300 rounded-lg font-bold bg-slate-50 focus:bg-white outline-none"
                                dir="ltr"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block font-bold text-slate-700">السعر (ج.م)</label>
                              <input
                                type="number"
                                step="0.5"
                                value={newDrugForm.price}
                                onChange={(e) => setNewDrugForm({ ...newDrugForm, price: e.target.value })}
                                placeholder="50"
                                className="w-full p-2.5 border border-slate-300 rounded-lg font-bold bg-slate-50 focus:bg-white outline-none"
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="block font-bold text-slate-700">التصنيف الطبي (Class)</label>
                            <input
                              type="text"
                              value={newDrugForm.drugClass}
                              onChange={(e) => setNewDrugForm({ ...newDrugForm, drugClass: e.target.value })}
                              placeholder="Analgesic, Antibiotic, Antihypertensive..."
                              className="w-full p-2.5 border border-slate-300 rounded-lg font-bold bg-slate-50 focus:bg-white outline-none"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block font-bold text-slate-700">إرشادات وتوجيهات افتراضية للجرعة</label>
                            <input
                              type="text"
                              value={newDrugForm.instructions}
                              onChange={(e) => setNewDrugForm({ ...newDrugForm, instructions: e.target.value })}
                              placeholder="قرص واحد بعد الأكل 3 مرات يومياً"
                              className="w-full p-2.5 border border-slate-300 rounded-lg font-bold bg-slate-50 focus:bg-white outline-none"
                            />
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => setIsAddDrugModalOpen(false)}
                              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold"
                            >
                              إلغاء
                            </button>
                            <button
                              type="submit"
                              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold flex items-center gap-1.5 shadow-xs"
                            >
                              <Check className="w-4 h-4" />
                              <span>حفظ وإضافة الدواء</span>
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ========================================== */}
              {/* G. PRINTING & CALIBRATION                  */}
              {/* ========================================== */}
              {activeTab === 'printing' && (
                <div className="space-y-5">
                  
                  {/* Preset Paper Sizes */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <h4 className="text-xs font-black text-rose-900 flex items-center gap-2">
                        <Printer className="w-4 h-4 text-rose-600" />
                        <span>أبعاد وقوالب ورق الطباعة السريعة</span>
                      </h4>
                      <div className="text-xs font-bold text-slate-500">
                        الأبعاد الحالية: <strong className="text-rose-900 font-mono">{settings.printing.calibration.pageWidth} × {settings.printing.calibration.pageHeight} مم</strong>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          const cal = { ...settings.printing.calibration, pageWidth: 175, pageHeight: 245, medicationStartX: 12, medicationStartY: 45, medicationWidth: 152, footerStartY: 220 };
                          updateSection('printing', { paperWidth: 175, paperHeight: 245, calibration: cal });
                        }}
                        className={`p-3.5 rounded-xl border-2 text-right transition cursor-pointer ${
                          settings.printing.calibration.pageWidth === 175 && settings.printing.calibration.pageHeight === 245
                            ? 'border-rose-600 bg-rose-50/50'
                            : 'border-slate-200 hover:border-slate-300 bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-900">المقاس الذهبي للعيادات</span>
                          <span className="text-[10px] font-black font-mono bg-rose-600 text-white px-1.5 py-0.5 rounded">175×245 مم</span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1">النمط القياسي المعتمد لورق الروشتات الجاهزة والمطبوعة مسبقاً</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const cal = { ...settings.printing.calibration, pageWidth: 148, pageHeight: 210, medicationStartX: 10, medicationStartY: 40, medicationWidth: 128, footerStartY: 190 };
                          updateSection('printing', { paperWidth: 148, paperHeight: 210, calibration: cal });
                        }}
                        className={`p-3.5 rounded-xl border-2 text-right transition cursor-pointer ${
                          settings.printing.calibration.pageWidth === 148 && settings.printing.calibration.pageHeight === 210
                            ? 'border-rose-600 bg-rose-50/50'
                            : 'border-slate-200 hover:border-slate-300 bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-900">مقاس نصف صفحة (A5)</span>
                          <span className="text-[10px] font-black font-mono bg-slate-800 text-white px-1.5 py-0.5 rounded">148×210 مم</span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1">مناسب للطابعات المكتبية الصغيرة ودفاتر الروشتات A5</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const cal = { ...settings.printing.calibration, pageWidth: 210, pageHeight: 297, medicationStartX: 15, medicationStartY: 55, medicationWidth: 180, footerStartY: 270 };
                          updateSection('printing', { paperWidth: 210, paperHeight: 297, calibration: cal });
                        }}
                        className={`p-3.5 rounded-xl border-2 text-right transition cursor-pointer ${
                          settings.printing.calibration.pageWidth === 210 && settings.printing.calibration.pageHeight === 297
                            ? 'border-rose-600 bg-rose-50/50'
                            : 'border-slate-200 hover:border-slate-300 bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-900">مقاس كامل (A4)</span>
                          <span className="text-[10px] font-black font-mono bg-slate-800 text-white px-1.5 py-0.5 rounded">210×297 مم</span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1">للتقارير الطبية الكاملة وورق التصوير القياسي A4</p>
                      </button>
                    </div>
                  </div>

                  {/* Pre-printed Stationery Calibration Controls */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <h4 className="text-xs font-black text-rose-900 flex items-center gap-2">
                        <Sliders className="w-4 h-4 text-rose-600" />
                        <span>المعايرة المليمترية الدقيقة (Prescription Coordinate Calibration)</span>
                      </h4>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleTestPrint}
                          className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-black px-3.5 py-1.5 rounded-lg transition flex items-center gap-1.5 shadow-sm"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>طباعة تجريبية حقيقية 🖨️</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">بداية كتابة الأدوية Y (مم)</label>
                        <input
                          type="number"
                          value={settings.printing.calibration.medicationStartY}
                          onChange={(e) => updateSection('printing', {
                            calibration: { ...settings.printing.calibration, medicationStartY: Number(e.target.value) }
                          })}
                          className="w-full font-mono font-bold border border-slate-300 rounded p-2 bg-slate-50 focus:bg-white outline-none"
                        />
                        <span className="text-[10px] text-slate-500">الافتراضي: 45 مم</span>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">نهاية منطقة الأدوية Y (مم)</label>
                        <input
                          type="number"
                          value={settings.printing.calibration.footerStartY}
                          onChange={(e) => updateSection('printing', {
                            calibration: { ...settings.printing.calibration, footerStartY: Number(e.target.value) }
                          })}
                          className="w-full font-mono font-bold border border-slate-300 rounded p-2 bg-slate-50 focus:bg-white outline-none"
                        />
                        <span className="text-[10px] text-slate-500">الافتراضي: 220 مم</span>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">بداية هامش الأدوية X (مم)</label>
                        <input
                          type="number"
                          value={settings.printing.calibration.medicationStartX}
                          onChange={(e) => updateSection('printing', {
                            calibration: { ...settings.printing.calibration, medicationStartX: Number(e.target.value) }
                          })}
                          className="w-full font-mono font-bold border border-slate-300 rounded p-2 bg-slate-50 focus:bg-white outline-none"
                        />
                        <span className="text-[10px] text-slate-500">الافتراضي: 12 مم</span>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">عرض منطقة الأدوية (مم)</label>
                        <input
                          type="number"
                          value={settings.printing.calibration.medicationWidth}
                          onChange={(e) => updateSection('printing', {
                            calibration: { ...settings.printing.calibration, medicationWidth: Number(e.target.value) }
                          })}
                          className="w-full font-mono font-bold border border-slate-300 rounded p-2 bg-slate-50 focus:bg-white outline-none"
                        />
                        <span className="text-[10px] text-slate-500">الافتراضي: 152 مم</span>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">إحداثيات اسم المريض (X/Y مم)</label>
                        <div className="flex gap-1">
                          <input
                            type="number"
                            placeholder="X"
                            value={settings.printing.calibration.patientNameX}
                            onChange={(e) => updateSection('printing', {
                              calibration: { ...settings.printing.calibration, patientNameX: Number(e.target.value) }
                            })}
                            className="w-1/2 font-mono font-bold border border-slate-300 rounded p-2 bg-slate-50 focus:bg-white outline-none"
                          />
                          <input
                            type="number"
                            placeholder="Y"
                            value={settings.printing.calibration.patientNameY}
                            onChange={(e) => updateSection('printing', {
                              calibration: { ...settings.printing.calibration, patientNameY: Number(e.target.value) }
                            })}
                            className="w-1/2 font-mono font-bold border border-slate-300 rounded p-2 bg-slate-50 focus:bg-white outline-none"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">إحداثيات تاريخ الكشف (X/Y مم)</label>
                        <div className="flex gap-1">
                          <input
                            type="number"
                            placeholder="X"
                            value={settings.printing.calibration.patientDateX}
                            onChange={(e) => updateSection('printing', {
                              calibration: { ...settings.printing.calibration, patientDateX: Number(e.target.value) }
                            })}
                            className="w-1/2 font-mono font-bold border border-slate-300 rounded p-2 bg-slate-50 focus:bg-white outline-none"
                          />
                          <input
                            type="number"
                            placeholder="Y"
                            value={settings.printing.calibration.patientDateY}
                            onChange={(e) => updateSection('printing', {
                              calibration: { ...settings.printing.calibration, patientDateY: Number(e.target.value) }
                            })}
                            className="w-1/2 font-mono font-bold border border-slate-300 rounded p-2 bg-slate-50 focus:bg-white outline-none"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">إحداثيات سن المريض (X/Y مم)</label>
                        <div className="flex gap-1">
                          <input
                            type="number"
                            placeholder="X"
                            value={settings.printing.calibration.patientAgeX}
                            onChange={(e) => updateSection('printing', {
                              calibration: { ...settings.printing.calibration, patientAgeX: Number(e.target.value) }
                            })}
                            className="w-1/2 font-mono font-bold border border-slate-300 rounded p-2 bg-slate-50 focus:bg-white outline-none"
                          />
                          <input
                            type="number"
                            placeholder="Y"
                            value={settings.printing.calibration.patientAgeY}
                            onChange={(e) => updateSection('printing', {
                              calibration: { ...settings.printing.calibration, patientAgeY: Number(e.target.value) }
                            })}
                            className="w-1/2 font-mono font-bold border border-slate-300 rounded p-2 bg-slate-50 focus:bg-white outline-none"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">نمط القالب المطبوع</label>
                        <select
                          value={settings.printing.calibration.templateType}
                          onChange={(e) => updateSection('printing', {
                            calibration: { ...settings.printing.calibration, templateType: e.target.value as any }
                          })}
                          className="w-full font-bold border border-slate-300 rounded p-2 bg-slate-50 focus:bg-white outline-none"
                        >
                          <option value="pre-printed">ورق جاهز مطبوع مسبقاً (طباعة نصوص فقط)</option>
                          <option value="blank">ورق أبيض كامل (طباعة الترويسة والإطار)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================== */}
              {/* H. VOICE CALLING                           */}
              {/* ========================================== */}
              {activeTab === 'voice' && (
                <div className="space-y-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <h4 className="text-xs font-black text-rose-900 flex items-center gap-2">
                        <Volume2 className="w-4 h-4 text-rose-600" />
                        <span>محرك النداء الصوتي والمناداة التلقائية</span>
                      </h4>
                      <button
                        type="button"
                        onClick={handleTestVoice}
                        className="bg-rose-700 hover:bg-rose-800 text-white text-xs font-black px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 shadow-sm"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>تجربة نداء صوتي الآن 🔊</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="md:col-span-2 flex items-center justify-between bg-slate-50 p-3 rounded-lg border border-slate-200">
                        <div>
                          <div className="text-xs font-bold text-slate-900">تفعيل المناداة الصوتية بالاسم ورقم الدور</div>
                          <div className="text-[11px] text-slate-500">نطق اسم المريض تلقائياً عند استدعائه لغرفة الكشف</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={settings.voice.enabled}
                          onChange={(e) => updateSection('voice', { enabled: e.target.checked })}
                          className="w-5 h-5 text-rose-600 rounded cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1 md:col-span-2">
                        <label className="block text-xs font-bold text-slate-700">صيغة وقالب نص النداء الصوتي</label>
                        <input
                          type="text"
                          value={settings.voice.callTextFormat}
                          onChange={(e) => updateSection('voice', { callTextFormat: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white focus:border-rose-500 outline-none"
                          placeholder="المريض {name}، تفضل"
                        />
                        <span className="text-[10px] text-slate-500">استخدم الرمز <strong>{'{name}'}</strong> ليوضع مكانه اسم المريض</span>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">سرعة النطق (Speed Rate)</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min="0.7"
                            max="1.3"
                            step="0.05"
                            value={settings.voice.rate}
                            onChange={(e) => updateSection('voice', { rate: Number(e.target.value) })}
                            className="flex-1 accent-rose-600"
                          />
                          <span className="text-xs font-mono font-bold w-12 text-center">{settings.voice.rate}x</span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">درجة الصوت (Pitch)</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min="0.6"
                            max="1.4"
                            step="0.05"
                            value={settings.voice.pitch}
                            onChange={(e) => updateSection('voice', { pitch: Number(e.target.value) })}
                            className="flex-1 accent-rose-600"
                          />
                          <span className="text-xs font-mono font-bold w-12 text-center">{settings.voice.pitch}</span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">عدد مرات تكرار النداء</label>
                        <select
                          value={settings.voice.repeatCount}
                          onChange={(e) => updateSection('voice', { repeatCount: Number(e.target.value) })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        >
                          <option value={1}>مرة واحدة (سريع)</option>
                          <option value={2}>مرتان متتاليتان</option>
                          <option value={3}>ثلاث مرات</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">نغمة التنبيه الصوتي قبل النداء (Chime)</label>
                        <select
                          value={settings.voice.chimeSound}
                          onChange={(e) => updateSection('voice', { chimeSound: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        >
                          <option value="bell-ding">جرس عيادة كلاسيكي (Ding)</option>
                          <option value="harp">قيثارة هادئة (Soft Harp)</option>
                          <option value="radar-alert">نغمة مطار واضحة</option>
                          <option value="none">بدون نغمة (صوت فقط)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================== */}
              {/* I. LABORATORY SETTINGS                     */}
              {/* ========================================== */}
              {activeTab === 'laboratory' && (
                <div className="space-y-5">
                  {/* Action Notification Toast */}
                  {labActionMessage && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center justify-between animate-fadeIn">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{labActionMessage}</span>
                      </div>
                      <span className="text-[10px] text-emerald-600 bg-emerald-100 px-2 py-0.5 rounded-full">تحديث فوري بالذاكرة</span>
                    </div>
                  )}

                  {/* Laboratory Sub-Navigation */}
                  <div className="flex items-center justify-between bg-slate-100 p-1.5 rounded-xl border border-slate-200">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setLabSubTab('catalog')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                          labSubTab === 'catalog'
                            ? 'bg-rose-700 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                        }`}
                      >
                        <Beaker className="w-3.5 h-3.5" />
                        <span>دليل الفحوصات والأسعار</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                          labSubTab === 'catalog' ? 'bg-rose-800 text-rose-100' : 'bg-slate-200 text-slate-700'
                        }`}>
                          {settings.laboratory.testsCatalog?.length || 0}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLabSubTab('general')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                          labSubTab === 'general'
                            ? 'bg-rose-700 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                        }`}
                      >
                        <Building className="w-3.5 h-3.5" />
                        <span>الهوية والصلاحيات</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLabSubTab('tools')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                          labSubTab === 'tools'
                            ? 'bg-rose-700 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>تعديل جماعي واستيراد/تصدير</span>
                      </button>
                    </div>

                    {labSubTab === 'catalog' && (
                      <button
                        type="button"
                        onClick={() => setIsAddTestOpen(!isAddTestOpen)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all"
                      >
                        {isAddTestOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        <span>{isAddTestOpen ? 'إغلاق النموذج' : '+ إضافة فحص جديد'}</span>
                      </button>
                    )}
                  </div>

                  {/* 1. SUBTAB: TESTS CATALOG & DYNAMIC PRICING TABLE */}
                  {labSubTab === 'catalog' && (
                    <div className="space-y-4">
                      {/* Summary Metrics Bar */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs flex flex-col">
                          <span className="text-[11px] font-bold text-slate-500">إجمالي الفحوصات</span>
                          <span className="text-lg font-black text-rose-900 mt-0.5">{labMetrics.count} <span className="text-xs font-normal text-slate-500">فحص طبي</span></span>
                        </div>
                        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs flex flex-col">
                          <span className="text-[11px] font-bold text-slate-500">متوسط سعر الفحص</span>
                          <span className="text-lg font-black text-slate-800 mt-0.5">{labMetrics.avgPrice} <span className="text-xs font-normal text-slate-500">ج.م</span></span>
                        </div>
                        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs flex flex-col">
                          <span className="text-[11px] font-bold text-slate-500">أعلى سعر فحص</span>
                          <span className="text-lg font-black text-emerald-700 mt-0.5">{labMetrics.maxPrice} <span className="text-xs font-normal text-slate-500">ج.م</span></span>
                        </div>
                        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs flex flex-col">
                          <span className="text-[11px] font-bold text-slate-500">أقل سعر فحص</span>
                          <span className="text-lg font-black text-blue-700 mt-0.5">{labMetrics.minPrice} <span className="text-xs font-normal text-slate-500">ج.م</span></span>
                        </div>
                      </div>

                      {/* Add New Test Expandable Box */}
                      {isAddTestOpen && (
                        <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl p-4 shadow-xs space-y-3 animate-fadeIn">
                          <div className="flex items-center justify-between border-b border-emerald-200/60 pb-2">
                            <h5 className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                              <Plus className="w-4 h-4 text-emerald-600" />
                              <span>إضافة فحص مخبري جديد إلى دليل المعمل</span>
                            </h5>
                            <span className="text-[11px] text-emerald-700 font-bold">كود الفحص المقترح: #{((settings.laboratory.testsCatalog?.length || 0) + 1)}</span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <label className="block text-[11px] font-bold text-slate-700">اسم الفحص أو التحليل <span className="text-rose-600">*</span></label>
                              <input
                                type="text"
                                placeholder="مثال: HbA1c (سكر تراكمي)"
                                value={newTestName}
                                onChange={(e) => setNewTestName(e.target.value)}
                                className="w-full text-xs font-bold border border-emerald-300 rounded-lg p-2 bg-white focus:ring-2 focus:ring-emerald-400 outline-none"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="block text-[11px] font-bold text-slate-700">السعر المقابل (ج.م) <span className="text-rose-600">*</span></label>
                              <input
                                type="number"
                                placeholder="مثال: 120"
                                value={newTestPrice}
                                onChange={(e) => setNewTestPrice(e.target.value)}
                                className="w-full text-xs font-bold border border-emerald-300 rounded-lg p-2 bg-white focus:ring-2 focus:ring-emerald-400 outline-none"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="block text-[11px] font-bold text-slate-700">نوع العينة / شروط التحضير (اختياري)</label>
                              <input
                                type="text"
                                placeholder="مثال: edta / صيام 8 ساعات"
                                value={newTestRemarks}
                                onChange={(e) => setNewTestRemarks(e.target.value)}
                                className="w-full text-xs font-bold border border-emerald-300 rounded-lg p-2 bg-white focus:ring-2 focus:ring-emerald-400 outline-none"
                              />
                            </div>
                          </div>

                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setIsAddTestOpen(false)}
                              className="px-3 py-1.5 border border-slate-300 bg-white text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 transition-all"
                            >
                              إلغاء
                            </button>
                            <button
                              type="button"
                              onClick={handleAddLabTest}
                              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>حفظ وإضافة الفحص للدليل</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Search & Category Filter Controls */}
                      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="relative flex-1">
                            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                            <input
                              type="text"
                              value={labTestSearchQuery}
                              onChange={(e) => setLabTestSearchQuery(e.target.value)}
                              placeholder="بحث باسم التحليل، الكود، نوع العينة، أو السعر..."
                              className="w-full text-xs font-bold pr-9 pl-8 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:border-rose-500 outline-none transition-all"
                            />
                            {labTestSearchQuery && (
                              <button
                                type="button"
                                onClick={() => setLabTestSearchQuery('')}
                                className="absolute left-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Category Badges Filter */}
                        <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-100 text-xs">
                          <span className="text-[11px] font-bold text-slate-500 ml-1">التصنيف:</span>
                          {[
                            { id: 'all', label: 'الكل' },
                            { id: 'blood', label: 'دم وسيروم' },
                            { id: 'urine', label: 'بول' },
                            { id: 'stool', label: 'براز' },
                            { id: 'culture', label: 'مزارع' },
                            { id: 'hormones', label: 'هرمونات ومناعة' },
                            { id: 'other', label: 'أخرى' }
                          ].map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setLabCategoryFilter(cat.id as any)}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                                labCategoryFilter === cat.id
                                  ? 'bg-rose-100 text-rose-800 border border-rose-300 shadow-2xs'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-transparent'
                              }`}
                            >
                              {cat.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Dynamic Table */}
                      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                        <div className="max-h-[480px] overflow-y-auto divide-y divide-slate-100">
                          <table className="w-full text-right border-collapse">
                            <thead className="bg-slate-50 text-[11px] font-black text-slate-700 sticky top-0 z-10 border-b border-slate-200 shadow-2xs">
                              <tr>
                                <th className="p-3 w-16 text-center">الكود</th>
                                <th className="p-3">اسم الفحص المخبري</th>
                                <th className="p-3">نوع العينة / الملاحظات</th>
                                <th className="p-3 w-32 text-center">السعر المقابل</th>
                                <th className="p-3 w-28 text-center">الإجراءات</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                              {filteredLabTests.length === 0 ? (
                                <tr>
                                  <td colSpan={5} className="p-8 text-center text-slate-400 font-bold">
                                    <Beaker className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                                    <span>لا توجد تحاليل مطابقة للبحث أو التصنيف المحدد.</span>
                                    {labTestSearchQuery && (
                                      <button
                                        type="button"
                                        onClick={() => { setLabTestSearchQuery(''); setLabCategoryFilter('all'); }}
                                        className="block mx-auto mt-2 text-rose-600 hover:underline text-[11px]"
                                      >
                                        إلغاء الفلتر وعرض جميع التحاليل
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              ) : (
                                filteredLabTests.map((test) => {
                                  const isEditing = editingTestNo === test.no;
                                  return (
                                    <tr 
                                      key={test.no}
                                      className={`transition-colors ${
                                        isEditing 
                                          ? 'bg-amber-50/70 border-y-2 border-amber-300' 
                                          : 'hover:bg-slate-50/80'
                                      }`}
                                    >
                                      {/* Code */}
                                      <td className="p-3 text-center font-mono font-bold text-slate-400">
                                        #{test.no}
                                      </td>

                                      {/* Test Name */}
                                      <td className="p-3 font-bold text-slate-800">
                                        {isEditing ? (
                                          <input
                                            type="text"
                                            value={editingTestName}
                                            onChange={(e) => setEditingTestName(e.target.value)}
                                            className="w-full text-xs font-bold border border-amber-400 rounded-md p-1.5 bg-white outline-none focus:ring-2 focus:ring-amber-400"
                                            autoFocus
                                          />
                                        ) : (
                                          <div className="flex items-center gap-2">
                                            <span>{test.name}</span>
                                          </div>
                                        )}
                                      </td>

                                      {/* Sample Type / Remarks */}
                                      <td className="p-3 text-slate-600">
                                        {isEditing ? (
                                          <input
                                            type="text"
                                            value={editingTestRemarks}
                                            onChange={(e) => setEditingTestRemarks(e.target.value)}
                                            placeholder="العينة / الشروط"
                                            className="w-full text-xs font-bold border border-amber-400 rounded-md p-1.5 bg-white outline-none focus:ring-2 focus:ring-amber-400"
                                          />
                                        ) : (
                                          test.remarks ? (
                                            <span className="inline-block px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[11px] font-medium border border-slate-200">
                                              {test.remarks}
                                            </span>
                                          ) : (
                                            <span className="text-slate-300 text-[11px]">-</span>
                                          )
                                        )}
                                      </td>

                                      {/* Price */}
                                      <td className="p-3 text-center">
                                        {isEditing ? (
                                          <div className="flex items-center justify-center gap-1">
                                            <input
                                              type="number"
                                              value={editingTestPrice}
                                              onChange={(e) => setEditingTestPrice(e.target.value)}
                                              className="w-20 text-xs font-bold text-center border border-amber-400 rounded-md p-1.5 bg-white outline-none focus:ring-2 focus:ring-amber-400"
                                            />
                                            <span className="text-[10px] text-slate-500 font-bold">ج.م</span>
                                          </div>
                                        ) : (
                                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-black bg-rose-50 text-rose-700 border border-rose-200">
                                            {test.price} ج.م
                                          </span>
                                        )}
                                      </td>

                                      {/* Actions */}
                                      <td className="p-3 text-center">
                                        {isEditing ? (
                                          <div className="flex items-center justify-center gap-1">
                                            <button
                                              type="button"
                                              onClick={handleSaveEditTest}
                                              title="حفظ التعديل"
                                              className="p-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md transition-all shadow-2xs"
                                            >
                                              <Check className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={handleCancelEditTest}
                                              title="إلغاء"
                                              className="p-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-md transition-all"
                                            >
                                              <X className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        ) : (
                                          <div className="flex items-center justify-center gap-1">
                                            <button
                                              type="button"
                                              onClick={() => handleStartEditTest(test)}
                                              title="تعديل السعر والبيانات"
                                              className="p-1.5 bg-slate-100 hover:bg-amber-100 hover:text-amber-800 text-slate-600 rounded-md transition-all border border-slate-200"
                                            >
                                              <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => handleDeleteLabTest(test)}
                                              title="حذف من الدليل"
                                              className="p-1.5 bg-slate-100 hover:bg-rose-100 hover:text-rose-700 text-slate-600 rounded-md transition-all border border-slate-200"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>

                        {/* Table Footer Count Indicator */}
                        <div className="bg-slate-50 p-2.5 border-t border-slate-200 text-[11px] font-bold text-slate-500 flex items-center justify-between">
                          <span>عرض {filteredLabTests.length} من إجمالي {settings.laboratory.testsCatalog?.length || 0} فحص مخبري</span>
                          <span className="text-slate-400">مزامنة تلقائية مع شاشات المعمل والفوترة وقاعدة البيانات</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 2. SUBTAB: GENERAL SETTINGS, LAB NAME & PERMISSIONS */}
                  {labSubTab === 'general' && (
                    <div className="space-y-4">
                      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                        <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                          <Building className="w-4 h-4 text-rose-600" />
                          <span>بيانات وهوية معمل التحاليل</span>
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-slate-700">اسم المعمل المعتمد في التقارير والإيصالات</label>
                            <input
                              type="text"
                              value={settings.laboratory.labName}
                              onChange={(e) => updateSection('laboratory', { labName: e.target.value })}
                              placeholder="معمل المبرة التخصصي للتحاليل الطبية"
                              className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-slate-700">نسبة الشراكة / التكلفة التشغيلية للمعمل (%)</label>
                            <input
                              type="number"
                              value={settings.laboratory.mabarraSharePercentage}
                              onChange={(e) => updateSection('laboratory', { mabarraSharePercentage: Number(e.target.value) })}
                              className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                            />
                            <span className="text-[10px] text-slate-500">لحساب التكاليف وصافي أرباح الخدمات المعملية تلقائياً</span>
                          </div>
                          <div className="space-y-1 md:col-span-2">
                            <label className="block text-xs font-bold text-slate-700">ترويسة تقارير نتائج التحاليل المخبرية</label>
                            <input
                              type="text"
                              value={settings.laboratory.reportHeader}
                              onChange={(e) => updateSection('laboratory', { reportHeader: e.target.value })}
                              placeholder="تقرير نتائج الفحوصات والتحاليل المخبرية المعتمدة"
                              className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Permissions Section */}
                      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                        <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                          <ShieldCheck className="w-4 h-4 text-rose-600" />
                          <span>صلاحيات الوصول وسجلات المعمل</span>
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-slate-700">صلاحية استعراض سجلات المعمل</label>
                            <select
                              value={settings.laboratory.viewPermission || 'all'}
                              onChange={(e) => updateSection('laboratory', { viewPermission: e.target.value as any })}
                              className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                            >
                              <option value="all">متاح للجميع (الطبيب والسكرتارية والمعمل)</option>
                              <option value="doctor-and-lab">الطبيب ومسؤول المعمل فقط</option>
                              <option value="admin-only">المدير والطبيب فقط</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-slate-700">صلاحية تعديل النتائج والتحاليل</label>
                            <select
                              value={settings.laboratory.editPermission || 'doctor-and-lab'}
                              onChange={(e) => updateSection('laboratory', { editPermission: e.target.value as any })}
                              className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                            >
                              <option value="doctor-and-lab">الطبيب وفني المعمل المعتمد</option>
                              <option value="admin-only">المدير العام فقط</option>
                              <option value="all">الجميع</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-slate-700">صلاحية حذف سجلات وتحاليل المرضى</label>
                            <select
                              value={settings.laboratory.deletePermission || 'admin-only'}
                              onChange={(e) => updateSection('laboratory', { deletePermission: e.target.value as any })}
                              className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                            >
                              <option value="admin-only">المدير العام فقط (حماية مشددة)</option>
                              <option value="doctor-and-lab">الطبيب والمعمل</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 3. SUBTAB: BULK TOOLS, IMPORT & EXPORT */}
                  {labSubTab === 'tools' && (
                    <div className="space-y-4">
                      {/* Bulk Price Adjustment Box */}
                      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                        <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                          <Percent className="w-4 h-4 text-rose-600" />
                          <span>التعديل الجماعي لأسعار التحاليل بنسبة مئوية (%)</span>
                        </h4>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          يتيح لك هذا الخيار تطبيق زيادة أو خفض سريع على جميع أسعار الفحوصات المخبرية دفعة واحدة مع التقريب التلقائي لأقرب 5 جنيهات.
                        </p>
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              value={bulkPercent}
                              onChange={(e) => setBulkPercent(Number(e.target.value))}
                              className="w-24 text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none text-center"
                            />
                            <span className="text-xs font-bold text-slate-600">%</span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {[5, 10, 15, 20, -10].map((pct) => (
                              <button
                                key={pct}
                                type="button"
                                onClick={() => setBulkPercent(pct)}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                                  bulkPercent === pct 
                                    ? 'bg-rose-50 border-rose-300 text-rose-800' 
                                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                {pct > 0 ? `+${pct}%` : `${pct}%`}
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleBulkPriceAdjust(bulkPercent)}
                            className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all mr-auto"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>تطبيق التعديل على جميع التحاليل ({settings.laboratory.testsCatalog?.length || 0})</span>
                          </button>
                        </div>
                      </div>

                      {/* Export & Import Box */}
                      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                        <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                          <FileSpreadsheet className="w-4 h-4 text-rose-600" />
                          <span>النسخ الاحتياطي وتصدير واستيراد دليل التحاليل</span>
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <button
                            type="button"
                            onClick={handleExportLabJson}
                            className="p-3.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 flex flex-col items-center justify-center gap-2 transition-all"
                          >
                            <Download className="w-5 h-5 text-blue-600" />
                            <span>تصدير دليل التحاليل (JSON)</span>
                            <span className="text-[10px] text-slate-400 font-normal">نسخة احتياطية برمجية شاملة</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleExportLabCsv}
                            className="p-3.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 flex flex-col items-center justify-center gap-2 transition-all"
                          >
                            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                            <span>تصدير كملف إكسل (CSV)</span>
                            <span className="text-[10px] text-slate-400 font-normal">متوافق مع Microsoft Excel</span>
                          </button>

                          <div>
                            <input
                              type="file"
                              ref={labImportInputRef}
                              accept=".json"
                              onChange={handleImportLabJson}
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => labImportInputRef.current?.click()}
                              className="w-full h-full p-3.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 flex flex-col items-center justify-center gap-2 transition-all"
                            >
                              <Upload className="w-5 h-5 text-purple-600" />
                              <span>استيراد دليل تحاليل (JSON)</span>
                              <span className="text-[10px] text-slate-400 font-normal">تحميل قائمة مخصصة من ملف</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Factory Reset Catalog */}
                      <div className="bg-rose-50/50 p-5 rounded-xl border border-rose-200/80 shadow-xs space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <h5 className="text-xs font-black text-rose-900 flex items-center gap-2">
                              <RotateCcw className="w-4 h-4 text-rose-600" />
                              <span>استعادة الدليل الطبي الافتراضي الكامل</span>
                            </h5>
                            <p className="text-[11px] text-rose-700 mt-1">
                              إعادة تعيين قائمة الفحوصات والأسعار المعتمدة الأصلية (176+ فحص طبي شامل لجميع التخصصات).
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handleResetLabCatalog}
                            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition-all shadow-xs shrink-0"
                          >
                            استعادة الدليل الأصلي
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ========================================== */}
              {/* J. ACCOUNTING & PRICING                    */}
              {/* ========================================== */}
              {activeTab === 'accounting' && (
                <div className="space-y-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <DollarSign className="w-4 h-4 text-rose-600" />
                      <span>قائمة أسعار الخدمات الطبية الأساسية والإضافية</span>
                    </h4>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {Object.entries(settings.accounting.primaryPrices).map(([name, price]) => (
                        <div key={name} className="space-y-1 bg-slate-50 p-3 rounded-lg border border-slate-200">
                          <label className="block text-xs font-bold text-slate-800">{name} (ج.م)</label>
                          <input
                            type="number"
                            value={price}
                            onChange={(e) => updateSection('accounting', {
                              primaryPrices: {
                                ...settings.accounting.primaryPrices,
                                [name]: Number(e.target.value)
                              }
                            })}
                            className="w-full font-mono text-sm font-black border border-slate-300 rounded p-2 bg-white focus:border-rose-500 outline-none"
                          />
                        </div>
                      ))}
                    </div>

                    <h5 className="text-xs font-bold text-slate-700 pt-2 border-t border-slate-100">أسعار الخدمات الإضافية والفحوصات</h5>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {Object.entries(settings.accounting.secondaryPrices).map(([name, price]) => (
                        <div key={name} className="space-y-1 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                          <label className="block text-[11px] font-bold text-slate-800">{name}</label>
                          <input
                            type="number"
                            value={price}
                            onChange={(e) => updateSection('accounting', {
                              secondaryPrices: {
                                ...settings.accounting.secondaryPrices,
                                [name]: Number(e.target.value)
                              }
                            })}
                            className="w-full font-mono text-xs font-bold border border-slate-300 rounded p-1.5 bg-white focus:border-rose-500 outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <Percent className="w-4 h-4 text-rose-600" />
                      <span>الأهداف المالية والضرائب والمصروفات الشهرية</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">المصروفات الشهرية الثابتة التقديرية (ج.م)</label>
                        <input
                          type="number"
                          value={settings.accounting.fixedMonthlyExpenses}
                          onChange={(e) => updateSection('accounting', { fixedMonthlyExpenses: Number(e.target.value) })}
                          className="w-full font-mono text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">المستهدف الشهري للإيرادات (Target ج.م)</label>
                        <input
                          type="number"
                          value={settings.accounting.monthlyTargetRevenue}
                          onChange={(e) => updateSection('accounting', { monthlyTargetRevenue: Number(e.target.value) })}
                          className="w-full font-mono text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">الرقم الضريبي / السجل التجاري</label>
                        <input
                          type="text"
                          value={settings.accounting.taxNumber}
                          onChange={(e) => updateSection('accounting', { taxNumber: e.target.value })}
                          className="w-full font-mono text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================== */}
              {/* K. USERS & PERMISSIONS                     */}
              {/* ========================================== */}
              {activeTab === 'users' && (
                <div className="space-y-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <ShieldCheck className="w-4 h-4 text-rose-600" />
                      <span>حسابات المرور والصلاحيات</span>
                    </h4>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Admin Password */}
                      <div className="bg-rose-50/50 p-4 rounded-xl border border-rose-200 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-black text-rose-900">
                          <Lock className="w-4 h-4 text-rose-600" />
                          <span>كلمة مرور المدير والطبيب (Admin Password)</span>
                        </div>
                        <p className="text-[11px] text-slate-600">تستخدم للوصول إلى التحليلات المالية والإعدادات المتقدمة وحذف السجلات</p>
                        <input
                          type="password"
                          placeholder="أدخل كلمة المرور الجديدة"
                          value={adminPassNew}
                          onChange={(e) => setAdminPassNew(e.target.value)}
                          className="w-full text-xs font-bold border border-slate-300 rounded p-2 bg-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!adminPassNew.trim()) return alert('يرجى كتابة كلمة المرور الجديدة أولاً');
                            updateSection('users', { adminPasswordHash: adminPassNew.trim() });
                            if (props.setAdminPassword) props.setAdminPassword(adminPassNew.trim());
                            alert('تم تحديث كلمة مرور المدير بنجاح، اضغط حفظ لتأكيدها في قاعدة البيانات.');
                            setAdminPassNew('');
                          }}
                          className="w-full bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold py-2 rounded transition"
                        >
                          تحديث كلمة مرور المدير 🔐
                        </button>
                      </div>

                      {/* Secretariat Password */}
                      <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-200 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-black text-indigo-900">
                          <Key className="w-4 h-4 text-indigo-600" />
                          <span>كلمة مرور السكرتارية والاستقبال</span>
                        </div>
                        <p className="text-[11px] text-slate-600">تستخدم لتسجيل المرضى والحضور وإدارة صالة الانتظار اليومية</p>
                        <input
                          type="password"
                          placeholder="أدخل كلمة المرور الجديدة"
                          value={secPassNew}
                          onChange={(e) => setSecPassNew(e.target.value)}
                          className="w-full text-xs font-bold border border-slate-300 rounded p-2 bg-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!secPassNew.trim()) return alert('يرجى كتابة كلمة المرور الجديدة أولاً');
                            updateSection('users', { secretariatPasswordHash: secPassNew.trim() });
                            if (props.setSecretariatPassword) props.setSecretariatPassword(secPassNew.trim());
                            alert('تم تحديث كلمة مرور السكرتارية بنجاح، اضغط حفظ لتأكيدها.');
                            setSecPassNew('');
                          }}
                          className="w-full bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold py-2 rounded transition"
                        >
                          تحديث كلمة مرور السكرتارية 🔑
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================== */}
              {/* L. DATABASE & SYSTEM HEALTH                */}
              {/* ========================================== */}
              {activeTab === 'system' && (
                <div className="space-y-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <h4 className="text-xs font-black text-rose-900 flex items-center gap-2">
                        <Database className="w-4 h-4 text-rose-600" />
                        <span>حالة وصحة قاعدة البيانات والخادم المركزي</span>
                      </h4>
                      <button
                        type="button"
                        onClick={refreshSystemHealth}
                        disabled={healthChecking}
                        className="text-xs font-bold text-slate-700 hover:text-rose-700 bg-slate-100 px-3 py-1.5 rounded-lg flex items-center gap-1 transition"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${healthChecking ? 'animate-spin' : ''}`} />
                        <span>فحص الاتصال الفوري</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-black text-emerald-900">
                          <CheckCircle className="w-4 h-4 text-emerald-600" />
                          <span>قاعدة بيانات PostgreSQL</span>
                        </div>
                        <div className="text-sm font-black text-emerald-800 font-mono">
                          {systemHealth?.database?.status || 'متصلة ونشطة (Connected)'}
                        </div>
                        <div className="text-[10px] text-emerald-700">Cloud SQL Server-Side Persistence</div>
                      </div>

                      <div className="bg-sky-50 border border-sky-200 p-4 rounded-xl space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-black text-sky-900">
                          <Activity className="w-4 h-4 text-sky-600" />
                          <span>إجمالي المستندات المحفوظة</span>
                        </div>
                        <div className="text-sm font-black text-sky-800 font-mono">
                          {systemHealth?.database?.totalDocuments ? systemHealth.database.totalDocuments.toLocaleString('ar-EG') : 'نشط'} سجل
                        </div>
                        <div className="text-[10px] text-sky-700">شامل السجلات الطبية والروشتات</div>
                      </div>

                      <div className="bg-slate-100 border border-slate-200 p-4 rounded-xl space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-black text-slate-800">
                          <ShieldCheck className="w-4 h-4 text-slate-600" />
                          <span>إصدار النظام والـ Architecture</span>
                        </div>
                        <div className="text-sm font-black text-slate-800 font-mono">v2026.1.0-pro</div>
                        <div className="text-[10px] text-slate-500">Security Encrypted & High Availability</div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-slate-800">تنظيف الذاكرة المؤقتة (Cache Cleaner)</div>
                        <div className="text-[11px] text-slate-500">تحديث الذاكرة المؤقتة وإعادة مزامنة واجهة المستخدم مع خادم البيانات دون أي فقد للمعلومات</div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch('/api/system/clear-cache', { method: 'POST' });
                          alert('تم تنظيف الذاكرة المؤقتة وإعادة تحديث الاتصال بنجاح.');
                        }}
                        className="bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition"
                      >
                        تنظيف الكاش 🧹
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================== */}
              {/* M. BACKUP & RESTORE                        */}
              {/* ========================================== */}
              {activeTab === 'backup' && (
                <div className="space-y-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <Download className="w-4 h-4 text-rose-600" />
                      <span>النسخ الاحتياطي الكامل لقاعدة البيانات (PostgreSQL Complete Backup)</span>
                    </h4>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Export Section */}
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                        <h5 className="text-xs font-black text-slate-900 flex items-center gap-2">
                          <Download className="w-4 h-4 text-rose-600" />
                          <span>تصدير نسخة احتياطية شاملة (Export)</span>
                        </h5>
                        <p className="text-[11px] text-slate-600">
                          إنشاء وتحميل ملف JSON متكامل يحتوي على جميع سجلات المرضى والروشتات والحسابات والإعدادات.
                        </p>
                        <button
                          type="button"
                          onClick={handleExportFullBackup}
                          disabled={isExportingBackup}
                          className="w-full bg-rose-700 hover:bg-rose-800 disabled:bg-slate-400 disabled:cursor-wait text-white text-xs font-bold py-2.5 px-4 rounded-lg transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>{isExportingBackup ? 'جاري إنشاء النسخة الاحتياطية...' : 'تحميل النسخة الاحتياطية الكاملة الآن 💾'}</span>
                        </button>
                      </div>

                      {/* Restore Section */}
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                        <h5 className="text-xs font-black text-slate-900 flex items-center gap-2">
                          <RefreshCw className="w-4 h-4 text-indigo-600" />
                          <span>استعادة قاعدة البيانات من ملف (Restore)</span>
                        </h5>
                        <p className="text-[11px] text-slate-600">
                          استيراد واستعادة ملف النسخة الاحتياطية (يتطلب إذن المشرف وكلمة مرور المدير).
                        </p>
                        <input
                          type="file"
                          accept=".json"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onload = (event) => {
                                try {
                                  const parsed = JSON.parse(event.target?.result as string);
                                  setRestoreFileJson(parsed);
                                  alert(`تم تجهيز ملف النسخة الاحتياطية بنجاح (${Object.keys(parsed.collections || {}).length} مجموعات بيانات). أدخل كلمة مرور المدير واضغط تأكيد الاستعادة.`);
                                } catch (err) {
                                  alert('الملف المحدد غير صالح أو تالف.');
                                }
                              };
                              reader.readAsText(file);
                            }
                          }}
                          className="text-xs text-slate-700 file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:text-xs file:font-bold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700 cursor-pointer"
                        />
                        {restoreFileJson && (
                          <div className="space-y-2 pt-2">
                            <input
                              type="password"
                              placeholder="أدخل كلمة مرور المدير للتأكيد"
                              value={restorePassInput}
                              onChange={(e) => setRestorePassInput(e.target.value)}
                              className="w-full text-xs font-bold border border-slate-300 rounded p-2 bg-white outline-none"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                if (!restorePassInput.trim()) return alert('كلمة مرور المدير مطلوبة للاستعادة');
                                if (!confirm('⚠️ تحذير: استعادة النسخة الاحتياطية ستحدث البيانات الموجودة. هل أنت متأكد من المتابعة؟')) return;
                                try {
                                  const res = await fetch('/api/backup/restore-all', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ backupData: restoreFileJson, adminAuth: restorePassInput })
                                  });
                                  const result = await res.json();
                                  if (result.success) {
                                    alert(`✅ ${result.message} (تمت استعادة ${result.restoredDocsCount} مستند)`);
                                    window.location.reload();
                                  } else {
                                    alert(`خطأ: ${result.error}`);
                                  }
                                } catch (e: any) {
                                  alert(`فشل الاستعادة: ${e.message}`);
                                }
                              }}
                              className="w-full bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold py-2 rounded transition"
                            >
                              تأكيد استعادة قاعدة البيانات ⚠️
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================== */}
              {/* N. GENERAL & APPEARANCE                    */}
              {/* ========================================== */}
              {activeTab === 'general' && (
                <div className="space-y-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                    <h4 className="text-xs font-black text-rose-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <Sliders className="w-4 h-4 text-rose-600" />
                      <span>المظهر والتفضيلات العامة</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">لغة واجهة المستخدم الأساسية</label>
                        <select
                          value={settings.general.language}
                          onChange={(e) => updateSection('general', { language: e.target.value as any })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        >
                          <option value="ar">العربية (Arabic - RTL)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">الشاشة الافتراضية عند فتح التطبيق</label>
                        <select
                          value={settings.general.defaultLandingPage}
                          onChange={(e) => updateSection('general', { defaultLandingPage: e.target.value as any })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        >
                          <option value="queue">سجل الدور والانتظار اليومي</option>
                          <option value="emr">الملف الطبي والكشوفات (EMR)</option>
                          <option value="analytics">لوحة التحليلات المالية</option>
                          <option value="lab">معمل التحاليل</option>
                        </select>
                      </div>
                      <div className="space-y-1 md:col-span-2">
                        <label className="block text-xs font-bold text-slate-700">قالب رسائل الواتساب للتذكير والمتابعة</label>
                        <textarea
                          rows={3}
                          value={settings.general.whatsappTemplate}
                          onChange={(e) => updateSection('general', { whatsappTemplate: e.target.value })}
                          className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-slate-50 focus:bg-white outline-none"
                        />
                        <span className="text-[10px] text-slate-500">العلامات المتاحة: <strong>{'{name}'}</strong>، <strong>{'{clinic}'}</strong></span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </div>
          )}
        </div>
      </div>

      {/* Persistent Bottom Action Bar */}
      <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex items-center justify-between shrink-0 shadow-lg">
        <div className="flex items-center gap-3">
          {isDirty ? (
            <div className="flex items-center gap-2 text-xs font-black text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg animate-pulse">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>لديك تغييرات غير محفوظة! اضغط حفظ لتثبيتها في PostgreSQL.</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              <span>جميع الإعدادات متزامنة ومحفوظة بالكامل في خادم PostgreSQL.</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {props.setShowSettingsModal && (
            <button
              type="button"
              onClick={() => {
                if (isDirty) {
                  if (!confirm('لديك تعديلات غير محفوظة. هل أنت متأكد من الإغلاق دون حفظ؟')) return;
                }
                props.setShowSettingsModal(false);
              }}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2 px-4 rounded-lg text-xs transition cursor-pointer"
            >
              إغلاق
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="bg-rose-700 hover:bg-rose-800 text-white font-black py-2 px-6 rounded-lg text-xs transition cursor-pointer flex items-center gap-2 shadow-sm active:scale-95 disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>جاري الحفظ في PostgreSQL...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>حفظ التغييرات في قاعدة البيانات 💾</span>
              </>
            )}
          </button>
        </div>
      </div>

    </div>
  );
};
