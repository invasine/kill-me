/**
 * Centralized Settings Registry & Schema
 * Unified Single Source of Truth for all clinic configuration
 * Backed permanently by PostgreSQL (via /api/db/clinic_settings/global)
 */

import { PrescriptionCalibrationSettings, DEFAULT_PRESCRIPTION_CALIBRATION, savePrescriptionCalibration } from '../utils/prescriptionPrintEngine';
import { LabTestData, LAB_TESTS_REFERENCE } from '../components/labTestsData';

export interface UnifiedClinicSettings {
  // A. Clinic Information
  clinic: {
    name: string;
    nameAr: string;
    nameEn: string;
    doctorName: string;
    specialty: string;
    address: string;
    telephone: string;
    mobile: string;
    whatsapp: string;
    email: string;
    website: string;
    facebook: string;
    workingHours: string;
    logoUrl?: string;
  };

  // B. Doctor Information
  doctor: {
    name: string;
    nameAr: string;
    nameEn: string;
    specialty: string;
    qualifications: string;
    titles: string;
    registrationNumber: string;
    signatureUrl?: string;
  };

  // C. Patient & EMR Settings
  emr: {
    defaultSorting: 'registrationTime' | 'name' | 'age' | 'status';
    patientIdFormat: 'auto-increment' | 'timestamp-hash' | 'date-prefix';
    visitNumberFormat: 'daily-seq' | 'total-seq';
    defaultPatientDisplay: 'grid' | 'table' | 'compact';
    defaultAgeCalculation: 'dob-exact' | 'manual-input';
    dateFormat: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'DD-MM-YYYY';
    timeFormat: '12h' | '24h';
    restrictFinishedSessions: boolean;
    autoSaveIntervalSeconds: number;
  };

  // D. Visits Settings
  visits: {
    defaultVisitType: 'كشف' | 'استشارة' | 'متابعة';
    visitNumbering: 'daily' | 'yearly' | 'cumulative';
    defaultConsultationSettings: {
      freeConsultationDays: number;
      allowFollowupAfterExamDays: number;
    };
    defaultStatus: 'بالانتظار' | 'فى غرفة الكشف' | 'خارج العيادة';
    autoSaveBehavior: 'immediate' | 'debounced' | 'manual';
    autoCloseVisitOnPrint: boolean;
  };

  // E. Queue & Screen Settings
  queue: {
    numberFormat: 'numeric' | 'alpha-numeric' | 'prefixed';
    startingNumber: number;
    resetBehavior: 'daily-midnight' | 'morning-shift' | 'manual';
    morningResetHour: number; // e.g. 5 AM
    waitMediumThreshold: number; // minutes
    waitCriticalThreshold: number; // minutes
    examLimitExam: number; // minutes
    examLimitConsultation: number; // minutes
    displayDurationSeconds: number;
    tvMarqueeText: string;
    enableTvChime: boolean;
    enableFloatingSummon: boolean;
  };

  // F. Prescription Settings
  prescription: {
    enabled: boolean;
    maxMedications: number; // Standard 10
    medicationOrder: 'chronological' | 'alphabetical' | 'manual';
    drugDisplayFormat: 'name-only' | 'name-form-dose' | 'full-details';
    diagnosisDisplayFormat: 'inline' | 'bullet' | 'header';
    instructionsFormat: 'arabic-standard' | 'latin-standard' | 'bilingual';
    arabicRtl: boolean;
    englishDrugNames: boolean;
    fontSize: number; // pt
    lineSpacing: number; // ratio
    showPatientAge: boolean;
    showPatientGender: boolean;
    showVisitDate: boolean;
  };

  // G. Printing & Calibration
  printing: {
    printerName: string;
    paperWidth: number; // mm (175)
    paperHeight: number; // mm (245)
    orientation: 'portrait' | 'landscape';
    scale: number; // 100%
    fitToPage: boolean; // false
    xOffset: number; // mm
    yOffset: number; // mm
    calibration: PrescriptionCalibrationSettings;
  };

  // H. Voice Calling Settings
  voice: {
    enabled: boolean;
    voiceURI: string;
    language: string;
    rate: number;
    pitch: number;
    volume: number;
    repeatCount: number;
    delayBetweenCallsMs: number;
    autoCallOnExamine: boolean;
    callTextFormat: string; // e.g., "المريض {name}، تفضل"
    chimeSound: string;
    exceededChimeSound: string;
    enableChime: boolean;
  };

  // I. Laboratory Settings
  laboratory: {
    labName: string;
    labCode: string;
    mabarraSharePercentage: number; // %
    reportHeader: string;
    defaultReferenceBehavior: 'gender-age-specific' | 'general';
    resultDisplay: 'table' | 'card' | 'grouped';
    autoPrintBarcode: boolean;
    viewPermission: 'all' | 'doctor-and-lab' | 'admin-only';
    editPermission: 'doctor-and-lab' | 'admin-only';
    deletePermission: 'admin-only';
    testsCatalog: LabTestData[];
  };

  // J. Accounting & Pricing Settings
  accounting: {
    currency: string;
    receiptPrefix: string;
    primaryPrices: Record<string, number>;
    secondaryPrices: Record<string, number>;
    taxNumber: string;
    taxPercentage: number;
    enableTaxOnBills: boolean;
    fixedMonthlyExpenses: number;
    monthlyTargetRevenue: number;
    printQueueNoOnInvoice: boolean;
    expenseCategories: string[];
    incomeCategories: string[];
  };

  // K. Users & Permissions
  users: {
    adminPasswordHash: string;
    secretariatPasswordHash: string;
    sec1Name: string;
    sec1Chime: string;
    sec2Name: string;
    sec2Chime: string;
    sec3Name: string;
    sec3Chime: string;
    allowSecretariatDeletePatient: boolean;
    allowSecretariatEditFinancials: boolean;
    allowSecretariatExportExcel: boolean;
  };

  // L. Database / System Settings
  system: {
    appVersion: string;
    systemTitle: string;
    enableGeminiIntelligence: boolean;
    sseSyncEnabled: boolean;
  };

  // M. Backup Settings
  backup: {
    lastBackupDate?: string;
    autoBackupDaily: boolean;
    backupStorage: 'postgres' | 'download-json';
  };

  // N. General Settings
  general: {
    language: 'ar' | 'en';
    theme: 'light' | 'dark' | 'emerald';
    dateFormat: 'YYYY-MM-DD';
    defaultLandingPage: 'queue' | 'emr' | 'analytics' | 'lab';
    enableSoundAlerts: boolean;
    hideDemoData: boolean;
    whatsappTemplate: string;
  };
}

export const DEFAULT_UNIFIED_SETTINGS: UnifiedClinicSettings = {
  clinic: {
    name: 'عيادة دكتور محمد حسني خضر | سجل المتابعة والانتظار اليومي الذكي',
    nameAr: 'عيادة الدكتور محمد حسني خضر',
    nameEn: 'Dr. Mohamed Hosny Khedr Clinic',
    doctorName: 'د. محمد حسني خضر',
    specialty: 'استشاري الباطنة والجهاز الهضمي والكبد',
    address: 'الشارع الرئيسي أمام البيارة',
    telephone: '0450000000',
    mobile: '01000000000',
    whatsapp: '01000000000',
    email: 'clinic@example.com',
    website: '',
    facebook: '',
    workingHours: 'يومياً من 3:00 م حتى 10:00 م عدا الجمعة',
    logoUrl: ''
  },
  doctor: {
    name: 'د. محمد حسني خضر',
    nameAr: 'د. محمد حسني خضر',
    nameEn: 'Dr. Mohamed Hosny Khedr',
    specialty: 'استشاري الباطنة والجهاز الهضمي والمناظير والكبد',
    qualifications: 'دكتوراه الباطنة العامة والمناظير - زميل الجمعية الأوروبية لأمراض الجهاز الهضمي',
    titles: 'استشاري أول الباطنة والمناظير',
    registrationNumber: '14528',
    signatureUrl: ''
  },
  emr: {
    defaultSorting: 'registrationTime',
    patientIdFormat: 'auto-increment',
    visitNumberFormat: 'daily-seq',
    defaultPatientDisplay: 'grid',
    defaultAgeCalculation: 'dob-exact',
    dateFormat: 'YYYY-MM-DD',
    timeFormat: '12h',
    restrictFinishedSessions: false,
    autoSaveIntervalSeconds: 30
  },
  visits: {
    defaultVisitType: 'كشف',
    visitNumbering: 'daily',
    defaultConsultationSettings: {
      freeConsultationDays: 14,
      allowFollowupAfterExamDays: 30
    },
    defaultStatus: 'بالانتظار',
    autoSaveBehavior: 'immediate',
    autoCloseVisitOnPrint: false
  },
  queue: {
    numberFormat: 'numeric',
    startingNumber: 1,
    resetBehavior: 'morning-shift',
    morningResetHour: 5,
    waitMediumThreshold: 20,
    waitCriticalThreshold: 45,
    examLimitExam: 15,
    examLimitConsultation: 10,
    displayDurationSeconds: 15,
    tvMarqueeText: 'أهلاً بكم في عيادة الدكتور محمد حسني خضر - نرجو من السادة المرضى الالتزام برقم الدور الظاهر على الشاشة',
    enableTvChime: true,
    enableFloatingSummon: true
  },
  prescription: {
    enabled: true,
    maxMedications: 10,
    medicationOrder: 'manual',
    drugDisplayFormat: 'full-details',
    diagnosisDisplayFormat: 'inline',
    instructionsFormat: 'arabic-standard',
    arabicRtl: true,
    englishDrugNames: true,
    fontSize: 11.5,
    lineSpacing: 1.22,
    showPatientAge: true,
    showPatientGender: true,
    showVisitDate: true
  },
  printing: {
    printerName: 'الافتراضية للنظام',
    paperWidth: 175,
    paperHeight: 245,
    orientation: 'portrait',
    scale: 100,
    fitToPage: false,
    xOffset: 0,
    yOffset: 0,
    calibration: { ...DEFAULT_PRESCRIPTION_CALIBRATION }
  },
  voice: {
    enabled: true,
    voiceURI: '',
    language: 'ar-SA',
    rate: 0.95,
    pitch: 1.0,
    volume: 1.0,
    repeatCount: 1,
    delayBetweenCallsMs: 1500,
    autoCallOnExamine: false,
    callTextFormat: 'المريض {name}، تفضل',
    chimeSound: 'bell-ding',
    exceededChimeSound: 'radar-alert',
    enableChime: true
  },
  laboratory: {
    labName: 'معمل المبرة التخصصي للتحاليل الطبية',
    labCode: 'MABARRA-01',
    mabarraSharePercentage: 50,
    reportHeader: 'معمل المبرة التخصصي - دقة وسرعة في النتائج المخبرية',
    defaultReferenceBehavior: 'gender-age-specific',
    resultDisplay: 'table',
    autoPrintBarcode: false,
    viewPermission: 'all',
    editPermission: 'doctor-and-lab',
    deletePermission: 'admin-only',
    testsCatalog: [...LAB_TESTS_REFERENCE]
  },
  accounting: {
    currency: 'ج.م',
    receiptPrefix: 'REC-',
    primaryPrices: {
      'كشف': 120,
      'استشارة': 50,
      'متابعة': 80
    },
    secondaryPrices: {
      'سونار': 30,
      'رسم قلب': 50,
      'الاثنين معا': 80,
      'لا يوجد': 0
    },
    taxNumber: '',
    taxPercentage: 0,
    enableTaxOnBills: false,
    fixedMonthlyExpenses: 3500,
    monthlyTargetRevenue: 25000,
    printQueueNoOnInvoice: true,
    expenseCategories: ['مستهلكات طبية', 'رواتب', 'ضيافة', 'صيانة', 'إيجار وخدمات', 'أخرى'],
    incomeCategories: ['كشف عيادة', 'استشارات ومتابعات', 'فحوصات وخدمات إضافية', 'تحاليل معملية', 'خدمات تمريضية']
  },
  users: {
    adminPasswordHash: 'admin',
    secretariatPasswordHash: '1234',
    sec1Name: 'أ. أسماء عبد العزيز',
    sec1Chime: 'chime-soft',
    sec2Name: 'أ. منى أحمد',
    sec2Chime: 'chime-harp',
    sec3Name: 'أ. فاطمة محمد',
    sec3Chime: 'chime-bell',
    allowSecretariatDeletePatient: false,
    allowSecretariatEditFinancials: true,
    allowSecretariatExportExcel: true
  },
  system: {
    appVersion: '2026.1.0-pro',
    systemTitle: 'Clinic Management Pro ERP',
    enableGeminiIntelligence: true,
    sseSyncEnabled: true
  },
  backup: {
    lastBackupDate: undefined,
    autoBackupDaily: true,
    backupStorage: 'postgres'
  },
  general: {
    language: 'ar',
    theme: 'light',
    dateFormat: 'YYYY-MM-DD',
    defaultLandingPage: 'queue',
    enableSoundAlerts: true,
    hideDemoData: false,
    whatsappTemplate: 'مرحباً {name}، نود تذكيركم بموعدكم أو استشارتكم في {clinic}، نتمنى لكم دوام الصحة والعافية.'
  }
};

/**
 * Maps legacy flat or nested settings safely into UnifiedClinicSettings
 */
export function migrateLegacySettings(raw: any): UnifiedClinicSettings {
  if (!raw || typeof raw !== 'object') {
    return JSON.parse(JSON.stringify(DEFAULT_UNIFIED_SETTINGS));
  }

  const base: UnifiedClinicSettings = JSON.parse(JSON.stringify(DEFAULT_UNIFIED_SETTINGS));

  // If already structured with sections
  if (raw.clinic && typeof raw.clinic === 'object') {
    Object.assign(base.clinic, raw.clinic);
  }
  if (raw.doctor && typeof raw.doctor === 'object') {
    Object.assign(base.doctor, raw.doctor);
  }
  if (raw.emr && typeof raw.emr === 'object') {
    Object.assign(base.emr, raw.emr);
  }
  if (raw.visits && typeof raw.visits === 'object') {
    Object.assign(base.visits, raw.visits);
  }
  if (raw.queue && typeof raw.queue === 'object') {
    Object.assign(base.queue, raw.queue);
  }
  if (raw.prescription && typeof raw.prescription === 'object') {
    Object.assign(base.prescription, raw.prescription);
  }
  if (raw.printing && typeof raw.printing === 'object') {
    Object.assign(base.printing, raw.printing);
    if (raw.printing.calibration) {
      Object.assign(base.printing.calibration, raw.printing.calibration);
    }
  }
  if (raw.voice && typeof raw.voice === 'object') {
    Object.assign(base.voice, raw.voice);
  }
  if (raw.laboratory && typeof raw.laboratory === 'object') {
    Object.assign(base.laboratory, raw.laboratory);
  }
  if (raw.accounting && typeof raw.accounting === 'object') {
    Object.assign(base.accounting, raw.accounting);
  }
  if (raw.users && typeof raw.users === 'object') {
    Object.assign(base.users, raw.users);
  }
  if (raw.general && typeof raw.general === 'object') {
    Object.assign(base.general, raw.general);
  }

  // Handle legacy flat keys if present
  if (raw.customClinicName) base.clinic.name = raw.customClinicName;
  if (raw.clinicAddress) base.clinic.address = raw.clinicAddress;
  if (raw.clinicPhone) base.clinic.telephone = raw.clinicPhone;
  if (raw.customDoctorName) base.doctor.name = raw.customDoctorName;

  if (raw.waitCriticalThreshold !== undefined) base.queue.waitCriticalThreshold = Number(raw.waitCriticalThreshold);
  if (raw.waitMediumThreshold !== undefined) base.queue.waitMediumThreshold = Number(raw.waitMediumThreshold);
  if (raw.examLimitExam !== undefined) base.queue.examLimitExam = Number(raw.examLimitExam);
  if (raw.examLimitConsultation !== undefined) base.queue.examLimitConsultation = Number(raw.examLimitConsultation);

  if (raw.enableVoiceCall !== undefined) base.voice.enabled = Boolean(raw.enableVoiceCall);
  if (raw.voiceTemplate) base.voice.callTextFormat = raw.voiceTemplate;
  if (raw.selectedVoiceURI) base.voice.voiceURI = raw.selectedVoiceURI;
  if (raw.voicePitch !== undefined) base.voice.pitch = Number(raw.voicePitch);
  if (raw.voiceRate !== undefined) base.voice.rate = Number(raw.voiceRate);
  if (raw.voiceVolume !== undefined) base.voice.volume = Number(raw.voiceVolume);
  if (raw.chimeSoundType) base.voice.chimeSound = raw.chimeSoundType;
  if (raw.exceededChimeSoundType) base.voice.exceededChimeSound = raw.exceededChimeSoundType;

  if (raw.primaryPrices && typeof raw.primaryPrices === 'object') {
    base.accounting.primaryPrices = { ...base.accounting.primaryPrices, ...raw.primaryPrices };
  }
  if (raw.secondaryPrices && typeof raw.secondaryPrices === 'object') {
    base.accounting.secondaryPrices = { ...base.accounting.secondaryPrices, ...raw.secondaryPrices };
  }
  if (raw.clinicTaxNumber) base.accounting.taxNumber = raw.clinicTaxNumber;
  if (raw.clinicTaxPercentage !== undefined) base.accounting.taxPercentage = Number(raw.clinicTaxPercentage);
  if (raw.enableTaxOnBills !== undefined) base.accounting.enableTaxOnBills = Boolean(raw.enableTaxOnBills);
  if (raw.clinicExpenses !== undefined) base.accounting.fixedMonthlyExpenses = Number(raw.clinicExpenses);
  if (raw.clinicTarget !== undefined) base.accounting.monthlyTargetRevenue = Number(raw.clinicTarget);
  if (raw.printQueueNoOnInvoice !== undefined) base.accounting.printQueueNoOnInvoice = Boolean(raw.printQueueNoOnInvoice);

  if (raw.customLabName) base.laboratory.labName = raw.customLabName;
  if (raw.mabarraSharePercentage !== undefined) base.laboratory.mabarraSharePercentage = Number(raw.mabarraSharePercentage);
  if (Array.isArray(raw.labTestsCatalog) && raw.labTestsCatalog.length > 0) {
    base.laboratory.testsCatalog = raw.labTestsCatalog;
  } else if (Array.isArray(raw.laboratory?.testsCatalog) && raw.laboratory.testsCatalog.length > 0) {
    base.laboratory.testsCatalog = raw.laboratory.testsCatalog;
  }

  if (raw.adminPassword) base.users.adminPasswordHash = raw.adminPassword;
  if (raw.secretariatPassword) base.users.secretariatPasswordHash = raw.secretariatPassword;
  if (raw.sec1Name) base.users.sec1Name = raw.sec1Name;
  if (raw.sec2Name) base.users.sec2Name = raw.sec2Name;
  if (raw.sec3Name) base.users.sec3Name = raw.sec3Name;

  if (raw.whatsappTemplate) base.general.whatsappTemplate = raw.whatsappTemplate;
  if (raw.hideDemoData !== undefined) base.general.hideDemoData = Boolean(raw.hideDemoData);
  if (raw.enableSoundAlerts !== undefined) base.general.enableSoundAlerts = Boolean(raw.enableSoundAlerts);

  // Calibration sync
  if (raw.calibration) {
    base.printing.calibration = { ...DEFAULT_PRESCRIPTION_CALIBRATION, ...raw.calibration };
  }

  return base;
}

/**
 * Load settings directly from PostgreSQL (/api/db/clinic_settings/global)
 */
export async function loadSettingsFromDatabase(): Promise<UnifiedClinicSettings> {
  try {
    const res = await fetch('/api/db/clinic_settings/global');
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data === 'object' && !data.error) {
        return migrateLegacySettings(data);
      }
    }
  } catch (e) {
    console.warn('Failed to load clinic settings from server, using default:', e);
  }
  return JSON.parse(JSON.stringify(DEFAULT_UNIFIED_SETTINGS));
}

/**
 * Save settings directly to PostgreSQL (/api/db/clinic_settings/global)
 */
export async function saveSettingsToDatabase(settings: UnifiedClinicSettings): Promise<boolean> {
  try {
    const res = await fetch('/api/db/clinic_settings/global', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    });
    if (res.ok) {
      // Also update prescription calibration in local print cache if needed
      if (settings.printing?.calibration) {
        savePrescriptionCalibration(settings.printing.calibration);
      }
      return true;
    }
    return false;
  } catch (e) {
    console.error('Failed to save clinic settings to server:', e);
    return false;
  }
}
