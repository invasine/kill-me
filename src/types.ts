/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { PatientId } from './domain/ids';

export type PrimaryServiceType = string;
export type SecondaryServiceType = string;

export type PatientStatus = 'بالانتظار' | 'فى غرفة الكشف' | 'خارج العيادة';

export interface Patient {
  id: PatientId;
  name: string;
  phoneticName?: string;
  gender?: string; // Custom phonetic / diacritics spelling for perfect vocalization
  age?: string; // Patient Age (e.g., "45" or "3 أشهر")
  phone?: string; // Patient Phone number (e.g. "01011223344")
  dob?: string; // Patient Date of Birth (e.g. "1994-05-12")
  registrationTime: string; // ISO string
  primaryService: PrimaryServiceType;
  primaryServiceValue: number; // calculated automatically: كشف (120), استشارة (50), متابعة (80)
  secondaryService: SecondaryServiceType;
  secondaryServiceValue: number; // calculated automatically: سونار (30), رسم قلب (50), الاثنين معا (80), لا يوجد (0)
  status: PatientStatus;
  statusChangeTimes?: {
    waiting?: string;
    examining?: string;
    left?: string;
  };
  isPriority?: boolean;
  priorityReason?: string;
  sortIndex?: number;
  callTrigger?: string;
  whatsappSent?: boolean;
  isLegacyMigrated?: boolean;
}

export interface FinancialLogItem {
  id: string;
  time: string; // ISO string
  patientId: PatientId;
  patientName: string;
  actionType: 'ADD' | 'UPDATE_PRIMARY' | 'UPDATE_SECONDARY' | 'DELETE' | 'RESET' | 'CUSTOM';
  description: string;
  amountChange: number; // positive or negative
  totalAfter: number;
}

export interface ExpenseItem {
  id: string;
  title: string;
  amount: number;
  date: string; // YYYY-MM-DD
  category: 'رواتب' | 'مستهلكات طبية' | 'صيانة' | 'إيجار وخدمات' | 'ضيافة' | 'أخرى';
  time: string; // ISO string
}

export type AppointmentStatus = 'معلق' | 'مؤكد' | 'لم يحضر' | 'حضر' | 'بانتظار التأكيد';

export interface Appointment {
  id: string; // APP-XXXX
  patientId?: PatientId; // Mapped patient ID
  patientName: string;
  phone?: string;
  dateTime: string; // ISO date-time string
  type: PrimaryServiceType;
  status: AppointmentStatus;
  notes?: string;
  confirmedAt?: string; // Confirmed timestamp
  syncToDoctor?: boolean; // Pushed to doctor's desk
  age?: string;
  dob?: string;
  secondaryService?: SecondaryServiceType;
  whatsappSent?: boolean;
  prevStatus?: AppointmentStatus;
  employeeId?: string;
  employeeName?: string;
}

export interface ClinicSettings {
  waitCriticalThreshold: number;
  examLimitExam: number;
  examLimitConsultation: number;
  clinicPhone: string;
  clinicAddress: string;
  enableVoiceCall: boolean;
  voiceTemplate: string;
  chimeSoundType: string;
  exceededChimeSoundType: string;
  selectedVoiceURI: string;
  voicePitch: number;
  voiceRate: number;
  voiceVolume: number;
  printQueueNoOnInvoice: boolean;
  hideDemoData: boolean;
  voicePrefix?: string;
  voiceRepeats?: number;
  soundAlerts?: boolean;
  whatsappTemplate?: string;
  clinicExpenses?: number;
  clinicTarget?: number;
  clinicTaxNumber?: string;
  clinicTaxPercentage?: number;
  enableTaxOnBills?: boolean;
}

export interface ActiveCall {
  patientId: PatientId;
  patientName: string;
  timestamp: string; // ISO string
  type: 'chime' | 'voice' | 'both' | 'summon_1' | 'summon_2' | 'summon_3' | 'summon_general';
  creatorId: string;
}

export interface LabRecord {
  id: string;
  patientName: string;
  phone?: string;            // Patient phone number
  tests: string;             // Analytical tests requested (e.g. CBC, Liver profile)
  totalAmount: number;       // Upper bound / original price before discount
  discountPercentage: number; // Discount percentage applied
  finalAmount: number;       // Discounted total price (totalAmount * (1 - discountPercentage / 100))
  paidAmount: number;        // Cash physically paid by the patient
  remainingAmount: number;   // Balance remaining (finalAmount - paidAmount)
  registrationTime: string;  // ISO string timestamp
  date: string;              // YYYY-MM-DD
  creatorId?: string;        // Firebase UID matching the owner
  isSettled?: boolean;       // Whether the debt has been fully settled later
  settledAmount?: number;    // Amount of debt paid during settlement
  settlementDate?: string;    // YYYY-MM-DD date when settlement was paid
  previousPaidAmount?: number; // Pre-settlement paid amount to allow Undo
}

export interface NursingRecord {
  id: string;
  patientName: string;
  phone?: string;
  services: string;
  totalAmount: number;
  discountPercentage: number;
  finalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  registrationTime: string;
  date: string;
  creatorId?: string;
  isSettled?: boolean;
  settledAmount?: number;
  settlementDate?: string;
  previousPaidAmount?: number;
}export interface AdminTask {
  id: string;
  title: string;
  assignee: string; // e.g. "أ. أسماء عبد العزيز" | "أ. منى أحمد" | "أ. فاطمة محمد" | "الكل"
  priority: 'high' | 'medium' | 'normal';
  completed: boolean;
  createdAt: string; // ISO String
}

export interface SecretaryAttendance {
  id: string;
  secretaryName: string; // "أ. أسماء عبد العزيز" | "أ. منى أحمد" | "أ. فاطمة محمد"
  checkIn: string; // ISO String
  checkOut: string | null; // ISO String or null
  calculatedMinutes: number | null; // Total minutes worked or null
  date: string; // YYYY-MM-DD
}

export interface Employee {
  id: string;
  name: string;
  role: string;          // e.g. "سكرتيرة رئيسية" | "مساعد طبي" | "أخصائي حجز"
  phone: string;
  scheduleStart: string; // e.g. "09:00"
  scheduleEnd: string;   // e.g. "17:00"
  workingDays: string[]; // e.g. ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"]
  notes?: string;
  createdAt: string;     // ISO String
  customSchedule?: Record<string, 'work' | 'vacation' | 'holiday'>; // Key: YYYY-MM-DD
  customDaySchedules?: Record<string, { start: string; end: string }>; // Key: Day Name (e.g., "السبت")
  hourlyRate?: number;
  overtimeMultiplier?: number;
  standardWorkingHours?: number;
}

export interface ShiftHandover {
  id: string;
  date: string; // YYYY-MM-DD
  shiftName: string; // Morning, Evening, or Employee Name
  cashExpected: number;
  cashActual: number;
  discrepancy: number; // cashActual - cashExpected
  totalIncome: number;
  totalExpenses: number;
  labIncome?: number; // Total from lab
  nursingIncome?: number; // Total from nursing
  notes: string;
  suspicionReason?: string;
  submittedBy: string;
  timestamp: string; // ISO String
  snapshot?: {
    financialCountKashf: number;
    financialRevKashf: number;
    financialCountIstishara: number;
    financialRevIstishara: number;
    financialCountMotabaa: number;
    financialRevMotabaa: number;
    financialCountInquiry: number;
    financialRevInquiry: number;
    financialCountSonar: number;
    financialRevSonar: number;
    financialCountRasm: number;
    financialRevRasm: number;
    financialCountBoth: number;
    financialRevBoth: number;
  };
}

