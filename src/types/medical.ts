import type { PatientId, VisitId } from '../domain/ids';

export interface Vitals {
  bloodPressure: string;
  heartRate: string;
  respiratoryRate: string;
  temperature: string;
  spO2: string;
  weight: string;
  rbs: string;
  height?: string;
}

export interface SymptomCategory {
  category: string;
  symptoms: { name: string; present: boolean | null }[];
}

export interface PrescriptionItem {
  id: string;
  drugName: string;
  dose: string;      // e.g., "1 tab every 12 hours"
  duration: string;  // e.g., "for 3 days"
  instructions: string; // e.g., "Before food"
  isChronic?: boolean;
}

export interface Prescription {
  id: string;
  date: string;
  items: PrescriptionItem[];
  notes: string;
  requestedLabs?: string[];
  requestedScans?: string[];
  nutritionalInstructionId?: string;
}

export interface NutritionalTemplate {
  id: string;
  name: string;
  imageUrl: string;
}

export interface VisitRecord {
  id: VisitId;
  patientId?: PatientId;
  date: string;
  complaints: string[];
  symptoms?: string[];
  diagnoses: string[];
  vitals?: Vitals;
  prescriptionId?: string;
  notes?: string;
  isImportant?: boolean;
  prescriptions?: Prescription[];
  prescriptionText?: string;
  doctorName?: string;
}

export interface PatientHistory {
  chronicDiseases: string[];
  surgeries: string[];
  familyHistory: string[];
  smoking: 'yes' | 'no' | null;
  work: string;
  allergies?: string[];
  criticalAlerts?: string[];
}

export interface ActiveMedication {
  id: string;
  drugName: string;
  dose: string;
  frequency: string;
  startDate?: string;
  endDate?: string;
  status: 'active' | 'stopped' | 'completed';
  instructions?: string;
  prescribedInVisitId?: VisitId;
}

export interface LabScanRecord {
  id: string;
  date: string;
  testName: string;
  category: 'lab' | 'scan' | 'investigation';
  resultValue: string;
  unit?: string;
  referenceRange?: string;
  status?: 'normal' | 'high' | 'low' | 'abnormal' | 'pending';
  notes?: string;
  attachmentUrl?: string;
}

export interface MedicalRecord {
  id: PatientId;
  visitsCount?: number;
  patientId: string;
  patientName: string;
  dob?: string;
  gender?: string;
  age?: string;
  phone?: string;
  medicalHistory?: string;
  date: string; // ISO String
  complaints: string[];
  symptoms?: string[];
  diagnoses: string[];
  currentMedications: string[];
  activeMedications?: ActiveMedication[];
  labsAndScans?: LabScanRecord[];
  vitals: Vitals;
  prescriptions: Prescription[];
  creatorId: string;
  visits?: VisitRecord[];
  criticalNotes?: string;
  history?: PatientHistory;
  lastModified?: string;
  requestedLabs?: string[];
  requestedScans?: string[];
  attachments?: MedicalAttachment[];
}

export interface MedicalAttachment {
  id: string;
  name: string;
  type: string;
  url: string;
  date: string;
  visitId?: VisitId;
  size?: number;
}

export interface MedicalSettings {
  savedComplaints: string[];
  savedDiagnoses: string[];
  savedInstructions: string[];
  savedDrugs: string[];
  savedWorkProfessions?: string[];
  savedScans?: string[];
  nutritionalTemplates?: NutritionalTemplate[];
  prescriptionTemplates: {
    id: string;
    name: string;
    items: PrescriptionItem[];
  }[];
  printSettings: {
    headerText: string;
    footerText: string;
    showPatientDetails: boolean;
    showDate: boolean;
    templateType: 'blank' | 'pre-printed';
    pageWidth?: string | number;
    pageHeight?: string | number;
    marginTop: number;
    marginBottom: number;
    marginLeft: number;
    marginRight: number;
    patientTopMargin?: number;
    patientBottomMargin?: number;
    rxTopMargin?: number;
    rxBottomMargin?: number;
    itemsSpacing?: number;
    fontSizeDrugName?: number;
    fontSizeDrugDose?: number;
    hideRx?: boolean;
    hidePatientInfo?: boolean;
    patientNameX?: number;
    patientNameY?: number;
    patientNameFontSize?: number;
    patientAgeX?: number;
    patientAgeY?: number;
    patientAgeFontSize?: number;
    patientDateX?: number;
    patientDateY?: number;
    patientDateFontSize?: number;
    patientInfoAbsolute?: boolean;
  };
}

export interface EgyptianDrug {
  commercialNameEn: string;
  commercialNameAr?: string;
  scientificName?: string;
  manufacturer?: string;
  drugClass?: string;
  route?: string;
  dosageForm?: string;
  price?: string;
  instructions?: string;
}
