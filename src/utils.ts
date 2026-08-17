/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Patient, PrimaryServiceType, SecondaryServiceType, Appointment } from './types';
import { deriveQueueEntries, buildQueueNumberMap } from './services/queueService';
import html2canvas from 'html2canvas';

// Price charts matching the prompt instructions
export const PRIMARY_SERVICE_PRICES: Record<PrimaryServiceType, number> = {
  'كشف': 120,
  'استشارة': 50,
  'متابعة': 80
};

export const SECONDARY_SERVICE_PRICES: Record<SecondaryServiceType, number> = {
  'سونار': 30,
  'رسم قلب': 50,
  'الاثنين معا': 80,
  'لا يوجد': 0
};

export const getPatientSortIndex = (p: Patient) => p.sortIndex !== undefined ? p.sortIndex : new Date(p.registrationTime).getTime();

/**
 * Dynamic Local Date string extractor (YYYY-MM-DD) from ISOString or Date
 */
export function getLocalDateString(utcString: string | Date | undefined): string {
  if (!utcString) return '';
  const d = new Date(utcString);
  if (isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Calculates current queue numbers grouped by day, ordered chronologically
 */
export function computeQueueNumbers(patients: Patient[]): Record<string, number> {
  return buildQueueNumberMap(deriveQueueEntries(patients));
}

/**
 * Standardized Unified Visit Count Calculator across Search, EMR, and Queue Screens.
 * Aggregates clinical visits from EMR records, legacy migrations, and distinct historical patient sessions.
 */
export function calculateUnifiedVisitCount(
  patientName: string,
  options?: {
    emrRecord?: { visits?: any[] } | null;
    patients?: Patient[];
    archivedPatients?: Patient[];
    legacyVisitsCount?: number;
  }
): number {
  if (!patientName) return 1;
  const cleanName = patientName.trim().toLowerCase();
  if (!cleanName) return 1;

  // 1. EMR Visits array count
  const emrVisits = options?.emrRecord?.visits;
  const emrCount = Array.isArray(emrVisits) ? emrVisits.length : 0;

  // 2. Legacy visits count if provided
  const legacyCount = typeof options?.legacyVisitsCount === 'number' ? options.legacyVisitsCount : 0;

  // 3. Count distinct registration sessions across active and archived records
  const allPatients = [...(options?.patients || []), ...(options?.archivedPatients || [])];
  const distinctDates = new Set<string>();
  let matchingRecordsCount = 0;

  allPatients.forEach(p => {
    if (p && (p.name || '').trim().toLowerCase() === cleanName) {
      matchingRecordsCount++;
      const dateStr = getLocalDateString(p.registrationTime);
      if (dateStr) {
        distinctDates.add(dateStr);
      }
    }
  });

  // Calculate highest verified visit count (never lower than 1 if patient exists)
  const total = Math.max(emrCount, legacyCount, matchingRecordsCount, distinctDates.size, 1);
  return total;
}

/**
 * Format visit count in clear Arabic terminology
 */
export function formatVisitsCountArabic(count: number): string {
  if (count <= 1) return 'زيارة واحدة';
  if (count === 2) return 'زيارتان';
  if (count >= 3 && count <= 10) return `${count} زيارات`;
  return `${count} زيارة`;
}

/**
 * Formats wait duration in elegant Arabic language
 */
export function formatDurationArabic(ms: number): string {
  if (ms < 0) ms = 0;
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours} ساعة و ${minutes} دقيقة و ${seconds} ثانية`;
  } else if (minutes > 0) {
    return `${minutes} دقيقة و ${seconds} ثانية`;
  } else {
    return `${seconds} ثانية`;
  }
}

/**
 * Get wait time for a patient based on current tick time
 */
export function getPatientWaitMs(patient: Patient, currentTickTime: string): number {
  const regTime = new Date(patient.registrationTime).getTime();
  
  if (patient.status === 'بالانتظار') {
    const now = new Date(currentTickTime).getTime();
    return Math.max(0, now - regTime);
  } else {
    // If they has entered the exam room or left, the waiting room time is the duration they spent in the hall
    const transitionTimeStr = patient.statusChangeTimes?.examining || patient.statusChangeTimes?.left;
    if (transitionTimeStr) {
      return Math.max(0, new Date(transitionTimeStr).getTime() - regTime);
    }
    const now = new Date(currentTickTime).getTime();
    return Math.max(0, now - regTime);
  }
}

/**
 * Get examination duration for a patient based on status change times and current tick time
 */
export function getPatientExamMs(patient: Patient, currentTickTime: string): number {
  if (patient.status === 'بالانتظار') {
    return 0;
  } else if (patient.status === 'فى غرفة الكشف') {
    if (!patient.statusChangeTimes?.examining) return 0;
    const examTime = new Date(patient.statusChangeTimes.examining).getTime();
    const now = new Date(currentTickTime).getTime();
    return Math.max(0, now - examTime);
  } else {
    // Patient has left (خارج العيادة).
    if (!patient.statusChangeTimes?.examining) return 0;
    const examTime = new Date(patient.statusChangeTimes.examining).getTime();
    const leftTime = patient.statusChangeTimes?.left 
      ? new Date(patient.statusChangeTimes.left).getTime() 
      : new Date(currentTickTime).getTime();
    return Math.max(0, leftTime - examTime);
  }
}

/**
 * Exports data to CSV string with Excel compatible UTF-8 BOM
 */
export function exportToCSV(patients: Patient[], queueMap: Record<string, number>, currentTickTime: string): string {
  const headers = [
    'م',
    'الرقم التعريفي',
    'تاريخ ووقت التسجيل',
    'اسم المريض',
    'الخدمة الأساسية',
    'قيمة الخدمة الأساسية',
    'الخدمة الفرعية',
    'قيمة الخدمة الفرعية',
    'إجمالي الحساب',
    'ترتيب الدور اليومي',
    'حالة المريض',
    'وقت الانتظار',
    'وقت الفحص'
  ];

  const csvRows = [headers.join(',')];

  patients.forEach((p, idx) => {
    const queueNo = queueMap[p.id] || 1;
    const waitMs = getPatientWaitMs(p, currentTickTime);
    const waitText = formatDurationArabic(waitMs);
    const examMs = getPatientExamMs(p, currentTickTime);
    const examText = examMs > 0 ? formatDurationArabic(examMs) : '---';
    const formattedRegTime = new Date(p.registrationTime).toLocaleString('en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).replace(/,/g, '');

    const totalBill = p.primaryServiceValue + p.secondaryServiceValue;

    // Wrap in quotes to handle potential commas in patient names
    const row = [
      idx + 1,
      p.id,
      `"${formattedRegTime}"`,
      `"${p.name.replace(/"/g, '""')}"`,
      `"${p.primaryService}"`,
      p.primaryServiceValue,
      `"${p.secondaryService}"`,
      p.secondaryServiceValue,
      totalBill,
      queueNo,
      `"${p.status}"`,
      `"${waitText}"`,
      `"${examText}"`
    ];
    csvRows.push(row.join(','));
  });

  // Excel needs \ufeff BOM for Arabic CSV characters to display correctly
  return '\ufeff' + csvRows.join('\r\n');
}

/**
 * Generate 5 realistic high-quality demo patients for today
 */
export function generateDemoPatients(): Patient[] {
  const baseTime = new Date();
  
  const p1Time = new Date(baseTime.getTime() - 45 * 60 * 1000); // 45 minutes ago
  const p2Time = new Date(baseTime.getTime() - 25 * 60 * 1000); // 25 minutes ago
  const p3Time = new Date(baseTime.getTime() - 15 * 60 * 1000); // 15 minutes ago
  const p4Time = new Date(baseTime.getTime() - 8 * 60 * 1000);  // 8 minutes ago
  const p5Time = new Date(baseTime.getTime() - 1 * 60 * 1000);  // 1 minute ago

  return [
    {
      id: "P-1001",
      name: "أحمد محمد مصطفى",
      age: "45 سنة",
      registrationTime: p1Time.toISOString(),
      primaryService: "كشف",
      primaryServiceValue: 120,
      secondaryService: "رسم قلب",
      secondaryServiceValue: 50,
      status: "فى غرفة الكشف",
      statusChangeTimes: {
        examining: new Date(p1Time.getTime() + 15 * 60 * 1000).toISOString() // went inside after 15 mins
      }
    },
    {
      id: "P-1002",
      name: "سارة عبد الرحمن سليمان",
      age: "28 سنة",
      registrationTime: p2Time.toISOString(),
      primaryService: "استشارة",
      primaryServiceValue: 50,
      secondaryService: "لا يوجد",
      secondaryServiceValue: 0,
      status: "بالانتظار",
      statusChangeTimes: {}
    },
    {
      id: "P-1003",
      name: "محمود علي عبد الله",
      age: "35 سنة",
      registrationTime: p3Time.toISOString(),
      primaryService: "متابعة",
      primaryServiceValue: 80,
      secondaryService: "سونار",
      secondaryServiceValue: 30,
      status: "بالانتظار",
      statusChangeTimes: {}
    },
    {
      id: "P-1004",
      name: "فاطمة الزهراء حسن",
      age: "19 سنة",
      registrationTime: p4Time.toISOString(),
      primaryService: "كشف",
      primaryServiceValue: 120,
      secondaryService: "الاثنين معا",
      secondaryServiceValue: 80,
      status: "خارج العيادة",
      statusChangeTimes: {
        left: new Date(p4Time.getTime() + 6 * 60 * 1000).toISOString() // left early
      }
    },
    {
      id: "P-1005",
      name: "خالد سعيد عبد العزيز",
      age: "60 سنة",
      registrationTime: p5Time.toISOString(),
      primaryService: "كشف",
      primaryServiceValue: 120,
      secondaryService: "لا يوجد",
      secondaryServiceValue: 0,
      status: "بالانتظار",
      statusChangeTimes: {}
    }
  ];
}

/**
 * Polished name preprocessor tailored for Egyptian colloquial text-to-speech.
 * It strips clinical tags (e.g., '(كشف)', '(رسم قلب)'), translates English names/titles
 * to warm phonetic Arabic, resolves Arabic/clinical abbreviations, and intelligently auto-prepends
 * respectful titles ('الأستاذ' or 'الأستاذة') based on gender-inferring criteria.
 */
export function preprocessPatientNameForSpeech(rawName: string): string {
  if (!rawName) return '';
  
  // 1. Remove parenthesized or square bracketed details (e.g. status tags or service types)
  let name = rawName.replace(/\([^)]*\)/g, '')
                    .replace(/\[[^\]]*\]/g, '')
                    .replace(/\{[^}]*\}/g, '');
  
  // 2. Split out by typical delimiters in Egypt (e.g. - , | , /)
  const delimiterMatch = name.search(/[-|/]/);
  if (delimiterMatch !== -1) {
    name = name.substring(0, delimiterMatch);
  }
  
  // 3. Normalize spaces and punctuation
  name = name.replace(/[.,;_]/g, ' ')
             .replace(/\s+/g, ' ')
             .trim();
  
  // 4. Translate popular English clinical names and terms to Arabic phonetic pronunciation
  const englishToEgyptianPhonetic: Record<string, string> = {
    'george': 'جورج', 'mina': 'مينا', 'peter': 'بيتر', 'michael': 'مايكل', 'tony': 'توني',
    'john': 'جون', 'mary': 'ماري', 'mark': 'مارك', 'david': 'ديفيد', 'doctor': 'دكتور',
    'dr': 'دكتور', 'mr': 'أستاذ', 'mrs': 'مدام', 'ms': 'أستاذة', 'vip': 'مهم جداً',
    'urgent': 'بسرعة'
  };

  const words = name.split(' ');
  const processedWords = words.map(word => {
    const lowerWord = word.toLowerCase().replace(/[^a-z]/g, '');
    if (englishToEgyptianPhonetic[lowerWord]) {
      return englishToEgyptianPhonetic[lowerWord];
    }
    // Remove individual unmapped English characters or words to prevent spelling letter-by-letter
    if (/^[a-zA-Z]+$/.test(word)) {
      return '';
    }
    return word;
  }).filter(Boolean);
  
  name = processedWords.join(' ');

  // 5. Arabize and expand typical local clinical abbreviations
  name = name.replace(/^د\s+/, 'دكتور ')
             .replace(/^أ\s+/, 'أستاذ ')
             .replace(/^م\s+/, 'مهندس ')
             .replace(/^حج\s+/, 'حاج ')
             .replace(/^أ\.د\s+/, 'الأستاذ الدكتور ')
             .trim();

  // Deduplicate double titles like "دكتور دكتور"
  name = name.replace(/\b(دكتور|أستاذ|مهندس|حاج)\s+\1\b/gi, '$1');

  // Let's apply compound name replacements to ensure perfect grammatical flow for TTS:
  name = name
    .replace(/\bعبد الرحمن\b/g, 'عَبْدُ الرَّحْمَن')
    .replace(/\bعبد الرحيم\b/g, 'عَبْدُ الرَّحِيم')
    .replace(/\bعبد الله\b/g, 'عَبْدُ الله')
    .replace(/\bعبد القادر\b/g, 'عَبْدُ الْقَادِر')
    .replace(/\bعبد العزيز\b/g, 'عَبْدُ الْعَزِيز')
    .replace(/\bعبد الحميد\b/g, 'عَبْدُ الْحَمِيد')
    .replace(/\bعبد السلام\b/g, 'عَبْدُ السَّلَام')
    .replace(/\bعبد المجيد\b/g, 'عَبْدُ الْمَجِيد')
    .replace(/\bعبد اللطيف\b/g, 'عَبْدُ اللَّطِيف')
    .replace(/\bعبد الحليم\b/g, 'عَبْدُ الْحَلِيم')
    .replace(/\bعبد المعطي\b/g, 'عَبْدُ الْمُعْطِي')
    .replace(/\bأبو بكر\b/g, 'أَبُو بَكْر')
    .replace(/\bأبو البراء\b/g, 'أَبُو الْبَرَاء')
    .replace(/\bمنة الله\b/g, 'مِنَّةُ الله')
    .replace(/\bمنةالله\b/g, 'مِنَّةُ الله');

  // 6. Intelligently deduce gender and apply polite titles ("الأستاذ" or "الأستاذة")
  // Only if no existing respect title is present.
  const prefixRegex = /^(دكتور|دكتورة|أستاذ|أستاذة|مدام|حاج|حاجة|مهندس|مهندسة|شيخ|سيد|سيدة|الأستاذ|الأستاذة|الدكتور|الدكتورة|المهندس|المهندسة|الحاج|الحاجة|أبو|أم)\b/;
  const hasExistingTitle = prefixRegex.test(name);
  
  const firstWord = name.split(' ')[0];
  if (!hasExistingTitle && firstWord) {
    const maleNamesEndingWithTeh = [
      'حمزة', 'أسامة', 'طلحة', 'عبادة', 'عقبة', 'حذيفة', 'قتيبة', 'سلامة', 'جمعة', 
      'عطية', 'ربيعة', 'وجدي', 'مصطفى', 'يحيى', 'مرتضى', 'موسى', 'عيسى', 'رضا', 
      'بهاء', 'علاء', 'ضياء', 'شحادة', 'نشأت', 'طلعت', 'مدحت', 'رأفت', 'شريف', 'عصام'
    ];
    
    // Very common female Egyptian names
    const femaleNames = [
      'فاطمة', 'سارة', 'هدى', 'منى', 'مريم', 'أسماء', 'شيماء', 'أمل', 'أميرة', 'مروة', 
      'حنان', 'نهال', 'نهى', 'دينا', 'رانيا', 'إيمان', 'منار', 'دعاء', 'ياسمين', 'شيرين', 
      'آية', 'ندى', 'نورا', 'منة', 'عبير', 'شروق', 'إسراء', 'يارا', 'هالة', 'سحر', 'غادة', 
      'خلود', 'ضحى', 'بثينة', 'لبنى', 'مها', 'علا', 'ريهام', 'مي', 'ولاء', 'هناء', 'وفاء', 
      'هبة', 'نجلاء', 'sara', 'ساره', 'منى', 'منة الله', 'منةالله', 'جنا', 'جنات', 'ملك', 'نور'
    ];
    
    const isFemale = femaleNames.includes(firstWord) || 
                     (firstWord.endsWith('ة') && !maleNamesEndingWithTeh.includes(firstWord)) || 
                     (firstWord.endsWith('اء') && !['علاء', 'بهاء', 'ضياء'].includes(firstWord));
    
    const friendlyTitle = isFemale ? 'الأستاذة ' : 'الأستاذ ';
    name = friendlyTitle + name;
  }

  // 7. Standardize Arabic spelling logic to ensure correct speech engines pronunciation
  const alifCorrections: Record<string, string> = {
    // Hamza above (أ)
    'احمد': 'أحمد',
    'ايمن': 'أيمن',
    'اسامة': 'أسامة',
    'اشرف': 'أشرف',
    'امجد': 'أمجد',
    'اكمل': 'أكمل',
    'اكرم': 'أكرم',
    'انور': 'أنور',
    'اميرة': 'أميرة',
    'امنية': 'أمنية',
    'امل': 'أمل',
    'اميمة': 'أميمة',
    'اسماء': 'أسماء',
    'امير': 'أمير',
    'انيس': 'أنيس',
    'امين': 'أمين',
    'امينة': 'أمينة',
    'اسعد': 'أسعد',
    'انس': 'أنس',
    'اصالة': 'أصالة',
    'ادهم': 'أدهم',
    'اريج': 'أريج',
    'اسيل': 'أسيل',
    'ابو': 'أبو',
    'اسيد': 'أسيد',
    'اثير': 'أثير',
    'امان': 'أمان',
    
    // Hamza below (إ)
    'اكرام': 'إكرام',
    'اسلام': 'إسلام',
    'اسماعيل': 'إسماعيل',
    'ابراهيم': 'إبراهيم',
    'ايمان': 'إيمان',
    'ايناس': 'إيناس',
    'الهام': 'إلهام',
    'ايهاب': 'إيهاب',
    'اسحاق': 'إسحاق',
    'اسراء': 'إسراء',
    'اياد': 'إياد',
    'anji': 'إنجي',
    'انجي': 'إنجي',
    'الياس': 'إلياس',
    'ايفون': 'إيفون',
    
    // Madda (آ)
    'اية': 'آية',
    'ادم': 'آدم',
    'الاء': 'آلاء',
    'اثار': 'آثار',
    'امن': 'آمن',
    'امنه': 'آمنة'
  };

  const commonNamesTashkeel: Record<string, string> = {
    'محمد': 'مُحَمَّدْ',
    'احمد': 'أَحْمَدْ',
    'أحمد': 'أَحْمَدْ',
    'محمود': 'مَحْمُودْ',
    'علي': 'عَلِي',
    'على': 'عَلِي',
    'حسن': 'حَسَنْ',
    'حسين': 'حُسَيْنْ',
    'مصطفى': 'مُصْطَفَى',
    'ابراهيم': 'إِبْرَاهِيمْ',
    'إبراهيم': 'إِبْرَاهِيمْ',
    'أيمن': 'أَيْمنْ',
    'ايمن': 'أَيْمنْ',
    'خالد': 'خَالِدْ',
    'طارق': 'طَارِقْ',
    'سعيد': 'سَعِيدْ',
    'سعد': 'سَعْدْ',
    'ياسر': 'يَاسِرْ',
    'عمر': 'عُمَر',
    'عمرو': 'عَمْرْ',
    'اسامة': 'أُسَامَة',
    'أسامة': 'أُسَامَة',
    'اشرف': 'أَشْرَفْ',
    'أشرف': 'أَشْرَفْ',
    'سامح': 'سَامِحْ',
    'هاني': 'هَانِي',
    'شريف': 'شَرِيفْ',
    'رائد': 'رَائِدْ',
    'وليد': 'وَلِيدْ',
    'عادل': 'عَادِلْ',
    'sahar': 'سَحَرْ',
    'سحر': 'سَحَرْ',
    'سيد': 'سَيِّدْ',
    'ممدوح': 'مَمْدُوحْ',
    'ماجد': 'مَاجِدْ',
    'كريم': 'كَرِيمْ',
    'رامي': 'رَامِي',
    'وائل': 'وَائِلْ',
    'تامر': 'تَامِرْ',
    'مجدي': 'مجدي',
    'مدحت': 'مِدْحَتْ',
    'جمال': 'جَمَالْ',
    'صلاح': 'صَلَاحْ',
    'يوسف': 'يُوسُفْ',
    'حسام': 'حُسَامْ',
    'عصام': 'عِصَامْ',
    'ضياء': 'ضِيَاءْ',
    'علاء': 'عَلَاءْ',
    'بهاء': 'بَهَاءْ',
    'هشام': 'هِشَامْ',
    'عماد': 'عِمَادْ',
    'حازم': 'حَازِمْ',
    'باسم': 'بَاسِمْ',
    'سامر': 'سَامِرْ',
    'أنس': 'أَنَسْ',
    'انس': 'أَنَسْ',
    'مصطفي': 'مُصْطَفَى',
    'فاطمة': 'فَاطِمَة',
    'سارة': 'سَارَة',
    'sara': 'سَارَة',
    'ساره': 'سَارَة',
    'منى': 'مُنَى',
    'هدى': 'هُدَى',
    'نهى': 'نُهَى',
    'رانيا': 'رَانْيَا',
    'دينا': 'دِينَا',
    'مريم': 'مَرْيَمْ',
    'اسماء': 'أَسْمَاءْ',
    'أسماء': 'أَسْمَاءْ',
    'شيماء': 'شَيْماءْ',
    'أمل': 'أَمَلْ',
    'امل': 'أَمَلْ',
    'أميرة': 'أَمِيرَة',
    'اميرة': 'أَمِيرَة',
    'مروة': 'مَرْوَة',
    'دعاء': 'دُعَاءْ',
    'حنان': 'حَنَانْ',
    'إيمان': 'إِيمَانْ',
    'ايمان': 'إِيمَانْ',
    'ياسمين': 'يَاسْمِينْ',
    'عبير': 'عَبِيرْ',
    'ندى': 'نَدَى',
    'منار': 'مَنَارْ',
    'نهال': 'نِهَالْ',
    'آية': 'آيَة',
    'اية': 'آيَة',
    'هناء': 'هَنَاءْ',
    'وفاء': 'وَفَاءْ',
    'شيرين': 'شِيرِينْ',
    'هالة': 'هَالَة',
    'غادة': 'غَادَة',
    'مها': 'مَهَا',
    'علا': 'عُلَا',
    'ريهام': 'رِيهَامْ',
    'مي': 'مَيّ',
    'نجلاء': 'نَجْلَاءْ',
    'ولاء': 'وَلَاءْ',
    'هبة': 'هِبَة',
    'ضحى': 'ضُحَى',
    'لبنى': 'لُبْنَى',
    'ملك': 'مَلَكْ',
    'نور': 'نُورْ',
    'جنا': 'جَنَى',
    'إسراء': 'إِسْرَاءْ',
    'اسراء': 'إِسْرَاءْ',
    'خلود': 'خُلُودْ',
    'نورا': 'نُورَا',
    'بثينة': 'بُثَيْنَة'
  };

  const genuineAlefMaqsura = [
    'هدى', 'منى', 'مصطفى', 'يحيى', 'مرتضى', 'ندى', 'لبنى', 'ضحى', 'سلمى', 
    'عيسى', 'موسى', 'تقى', 'نجوى', 'سلوى', 'فدوى', 'يسرى', 'ليلى', 'أروى', 
    'نهى', 'سجى', 'بشرى', 'رضا', 'جنى'
  ];

  name = name.split(' ').map(word => {
    let cleanWord = word;
    
    // If the word already contains diacritics, keep it
    if (/[\u064B-\u0652]/.test(cleanWord)) {
      return cleanWord;
    }
    
    // 1. Correct Alif prefixes (احمد -> أحمد / اكرام -> إكرام / اية -> آية)
    // Try directly or by stripping 'ال' prefix
    let hasAlPrefix = false;
    let stem = cleanWord;
    if (cleanWord.startsWith('ال')) {
      hasAlPrefix = true;
      stem = cleanWord.substring(2);
    }

    if (commonNamesTashkeel[cleanWord]) {
      cleanWord = commonNamesTashkeel[cleanWord];
    } else if (commonNamesTashkeel[stem]) {
      cleanWord = hasAlPrefix ? 'ال' + commonNamesTashkeel[stem] : commonNamesTashkeel[stem];
    } else if (alifCorrections[stem]) {
      cleanWord = hasAlPrefix ? 'ال' + alifCorrections[stem] : alifCorrections[stem];
    } else {
      // General fallbacks if not in list:
      // If it starts with plain ا, check common vowels. Usually defaults to 'أ' for names unless it's an 'إ' name.
      if (!hasAlPrefix && cleanWord.startsWith('ا') && !cleanWord.startsWith('أل') && !cleanWord.startsWith('ال')) {
        if (cleanWord.length > 2 && !['ابن', 'اسم', 'اثنان', 'امرأة', 'امرأ'].includes(cleanWord)) {
          // If third letter is y/i, it might be إ (e.g. ايمان, ايناس -> إيمان, إيناس)
          if (cleanWord.charAt(1) === 'ي' || (cleanWord.charAt(1) === 'س' && cleanWord.charAt(2) === 'م' && cleanWord.charAt(3) === 'ا')) {
            cleanWord = 'إ' + cleanWord.slice(1);
          } else {
            cleanWord = 'أ' + cleanWord.slice(1);
          }
        }
      }
    }

    // 2. Adjust final Ya / Alef Maqsura:
    // If the word ends with 'ى' or 'ي'
    if (cleanWord.endsWith('ى') || cleanWord.endsWith('ي')) {
      const baseWord = cleanWord.slice(0, -1);
      
      // Simple normalized form of the word to check against genuine list
      const normalizedForCheck = baseWord + 'ى';
      const isGenuineMaqsura = genuineAlefMaqsura.includes(normalizedForCheck) || 
                               genuineAlefMaqsura.includes(baseWord + 'ي');

      if (isGenuineMaqsura) {
        // Make sure it ends with 'ى' (alef maqsura/dotless) so it sounds like "Aa"
        cleanWord = baseWord + 'ى';
      } else {
        // Otherwise, it must end with 'ي' (dotted Ya) so it sounds like "Ee" (like راضي, سامي, علي)
        cleanWord = baseWord + 'ي';
      }
    }

    return cleanWord;
  }).join(' ');

  return name.trim();
}

/**
 * Normalizes Arabic text for search comparisons.
 * It strips diacritics (harakat), translates hamzated Alifs to a simple bare Alif "ا",
 * normalizes Alef Maqsura "ى" and Ya "ي" to a single representation "ي",
 * normalizes Teh Marbuta "ة" and Heh "ه" to "ه",
 * and trims whitespace.
 */
export function normalizeArabicSearchText(text: string): string {
  if (!text) return '';
  if (typeof text !== 'string') text = String(text);
  let str = text.trim().toLowerCase();
  
  // Remove Arabic diacritics (Fatha, Damma, Kasra, Shadda, Tanween, Sukun)
  str = str.replace(/[\u064B-\u0652]/g, "");

  // Normalize Alifs (أ, إ, آ => ا)
  str = str.replace(/[أإآ]/g, "ا");

  // Normalize Teh Marbuta & Heh (ة => ه)
  str = str.replace(/ة/g, "ه");

  // Normalize Ya & Alef Maqsura (ى => ي or vice-versa)
  str = str.replace(/ى/g, "ي");

  return str;
}

/**
 * Generate highly realistic professional clinic appointments and booked consultations
 */
export function generateDemoAppointments(): Appointment[] {
  const todayObj = new Date();
  const today = todayObj.toISOString().substring(0, 10);
  
  const tomorrowObj = new Date();
  tomorrowObj.setDate(tomorrowObj.getDate() + 1);
  const tomorrow = tomorrowObj.toISOString().substring(0, 10);

  return [
    {
      id: "APP-5001",
      patientName: "أحمد رائف محمود",
      phone: "01099887766",
      dateTime: `${today}T09:30:00`,
      type: "استشارة",
      status: "لم يحضر",
      notes: "حجز استشارة هاتفية مسبقة، المريض لم يستجب للاتصالات ولم يثبت حضوره بالعيادة."
    },
    {
      id: "APP-5002",
      patientName: "داليا علي عبد المجيد",
      phone: "01122334455",
      dateTime: `${today}T11:00:00`,
      type: "كشف",
      status: "لم يحضر",
      notes: "حجز مسبق عبر رسائل الصفحة ولم تحضر."
    },
    {
      id: "APP-5003",
      patientName: "شريف عصام الهواري",
      phone: "01555443322",
      dateTime: `${today}T14:30:00`,
      type: "متابعة",
      status: "حضر",
      notes: "تم بحمد الله فحص وتحليل نتائج التحاليل السابقة."
    },
    {
      id: "APP-5004",
      patientName: "مي عبد العزيز شلبي",
      phone: "01234567890",
      dateTime: `${today}T18:00:00`,
      type: "استشارة",
      status: "مؤكد",
      notes: "تم تأكيد الموعد عند المغادرة والتنسيق مع المريضة."
    },
    {
      id: "APP-5005",
      patientName: "حسام حسن الجبالي",
      phone: "01011122233",
      dateTime: `${tomorrow}T13:00:00`,
      type: "كشف",
      status: "معلق",
      notes: "حالة طارئة ترغب بكشف غداً، بانتظار تأكيد السكرتيرة لإرسال إخطار فوري للطبيب."
    },
    {
      id: "APP-5006",
      patientName: "رانيا منير السعدني",
      phone: "01144556677",
      dateTime: `${tomorrow}T17:30:00`,
      type: "استشارة",
      status: "معلق",
      notes: "طلب استشارة مجانية عقب كشف الأسبوع المنصرم لضبط جرعة العلاج."
    }
  ];
}

/**
 * Safe html2canvas wrapper that intercepts CSS oklch color values and replaces them
 * with standard rgb equivalents to prevent the parser from throwing errors.
 */
export async function safelyGenerateCanvas(element: HTMLElement, options: any = {}): Promise<HTMLCanvasElement> {
  const styleElements = Array.from(document.querySelectorAll('style'));
  const originalTexts = styleElements.map(el => el.textContent);

  // Parse and replace oklch values in global <style> tags
  const oklchRegex = /oklch\s*\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)/gi;
  
  const replaceOklch = (text: string) => {
    return text.replace(oklchRegex, (match, lStr, percent, cStr, hStr, aStr) => {
      try {
        const lVal = parseFloat(lStr) / (percent === '%' ? 100 : 1);
        const alpha = aStr !== undefined ? parseFloat(aStr) : 1;
        const grayVal = Math.round(lVal * 255);
        
        // Beautiful slate-indigo tint approximation
        const r = Math.max(0, Math.min(255, Math.round(grayVal * 0.95)));
        const g = Math.max(0, Math.min(255, Math.round(grayVal * 0.96)));
        const b = Math.max(0, Math.min(255, Math.round(grayVal * 1.05 + 5)));
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      } catch (err) {
        return 'rgba(100, 100, 100, 1)';
      }
    });
  };

  styleElements.forEach(el => {
    if (el.textContent && el.textContent.includes('oklch')) {
      el.textContent = replaceOklch(el.textContent);
    }
  });

  // Parse and replace inline styles
  const inlineStyledElements: { el: HTMLElement; originalStyle: string }[] = [];
  const traverseAndReplace = (node: Element) => {
    if (node instanceof HTMLElement && node.style.cssText.includes('oklch')) {
      inlineStyledElements.push({ el: node, originalStyle: node.style.cssText });
      node.style.cssText = replaceOklch(node.style.cssText);
    }
    for (let i = 0; i < node.children.length; i++) {
      traverseAndReplace(node.children[i]);
    }
  };
  traverseAndReplace(element);

  try {
    const canvas = await html2canvas(element, options);
    return canvas;
  } finally {
    // Restore original styles
    styleElements.forEach((el, index) => {
      el.textContent = originalTexts[index];
    });
    inlineStyledElements.forEach(({ el, originalStyle }) => {
      el.style.cssText = originalStyle;
    });
  }
}




// Patch deepEqual to handle Date objects
export const deepEqual = (a: any, b: any): boolean => {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a == null || b == null) return false;
  
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }
  
  const keysA = Object.keys(a).filter(k => a[k] !== undefined);
  const keysB = Object.keys(b).filter(k => b[k] !== undefined);
  
  if (keysA.length !== keysB.length) return false;
  
  for (const key of keysA) {
    if (!keysB.includes(key) || !deepEqual(a[key], b[key])) return false;
  }
  
  return true;
};
