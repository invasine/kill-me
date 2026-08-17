import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { EgyptianDrug } from '../types/medical';
import Papa from 'papaparse';

export type DosageForm = 
  | 'tablet' 
  | 'syrup' 
  | 'cap' 
  | 'inj' 
  | 'supp' 
  | 'oral_drops' 
  | 'eye_drops' 
  | 'topical' 
  | 'sachet' 
  | 'inhaler';

export const DOSAGE_FORM_LABELS: Record<DosageForm, string> = {
  tablet: 'أقراص (Tablet)',
  syrup: 'شراب (Syrup)',
  cap: 'كبسولات (Capsule)',
  inj: 'حقن (Injection)',
  supp: 'لبوس (Suppository)',
  oral_drops: 'قطرة للفم (Oral Drops)',
  eye_drops: 'قطرة للعين/الأذن (Eye/Ear Drops)',
  topical: 'دهان/كريم (Topical)',
  sachet: 'فوار/أكياس (Sachet)',
  inhaler: 'بخاخ (Inhaler)',
};

interface ClinicMedicalDB extends DBSchema {
  drugs: {
    key: string;
    value: EgyptianDrug;
    indexes: { 'by-name': string };
  };
}

const DB_NAME = 'clinic-medical-db';
const DB_VERSION = 1;
const STORE_NAME = 'drugs';

let dbPromise: Promise<IDBPDatabase<ClinicMedicalDB>> | null = null;

export const initDrugDB = () => {
  if (!dbPromise) {
    dbPromise = openDB<ClinicMedicalDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, {
            keyPath: 'commercialNameEn',
          });
          store.createIndex('by-name', 'commercialNameEn');
        }
      },
    });
  }
  return dbPromise;
};

// In-Memory Fast Cache for Rocket Sub-millisecond Searches
let cachedDrugs: EgyptianDrug[] | null = null;
let isPreloading = false;

// Arabic text normalizer for accurate search matching
export function normalizeArabic(text: string): string {
  if (!text) return '';
  return text
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\w\s\u0600-\u06FF]/gi, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Smart Shortcode Parser for Medical Dosages
 * Parses numbers like "1 12 5" or "5/8/7" or "1 8 0" into clean Arabic dosage instructions based on drug form
 */
export const parseDoseShortcode = (shortcode: string, form: DosageForm | string = 'tablet'): string => {
  if (!shortcode || !shortcode.trim()) return '';

  let str = shortcode.trim();

  // If input is a continuous 3-digit number like "112" or "125"
  if (/^\d{3}$/.test(str)) {
    const d1 = parseInt(str[0], 10);
    const d2 = parseInt(str[1], 10);
    const d3 = parseInt(str[2], 10);

    let freq = 12; // default 12 hours / twice daily for 1 or 2
    if (d2 === 1 || d2 === 2) freq = 12;
    else if (d2 === 3) freq = 8;
    else if (d2 === 4) freq = 6;
    else if (d2 === 0) freq = 0;
    else freq = d2;

    str = `${d1} ${freq} ${d3}`;
  }

  // Match 2 or 3 numbers separated by spaces, slashes, dashes, or commas (e.g., "1 12 5", "5/8/7", "1-8-0", "0.5 12 10")
  const parts = str.split(/[\s/\-,]+/).filter(Boolean);

  // If it's not numbers or doesn't match shortcode pattern, return original text as-is
  const isNumericPattern = parts.length >= 2 && parts.length <= 3 && parts.every(p => !isNaN(Number(p)));
  if (!isNumericPattern) {
    return str; // return custom text typed by doctor
  }

  const amountNum = parseFloat(parts[0]);
  const freqNum = parseInt(parts[1], 10);
  const durationNum = parts.length >= 3 ? parseInt(parts[2], 10) : 0;

  // 1. Amount Translation
  let amountText = '';
  switch (form) {
    case 'tablet':
      if (amountNum === 0.5) amountText = 'نصف قرص';
      else if (amountNum === 0.25) amountText = 'ربع قرص';
      else if (amountNum === 1) amountText = 'قرص';
      else if (amountNum === 2) amountText = 'قرصين';
      else if (amountNum >= 3 && amountNum <= 10) amountText = `${amountNum} أقراص`;
      else amountText = `${amountNum} قرص`;
      break;

    case 'cap':
      if (amountNum === 0.5) amountText = 'نصف كبسولة';
      else if (amountNum === 1) amountText = 'كبسولة';
      else if (amountNum === 2) amountText = 'كبسولتين';
      else if (amountNum >= 3 && amountNum <= 10) amountText = `${amountNum} كبسولات`;
      else amountText = `${amountNum} كبسولة`;
      break;

    case 'syrup':
      if (amountNum === 1) amountText = 'ملعقة صغيرة (5 سم)';
      else if (amountNum === 2) amountText = 'ملعقة كبيرة (10 سم)';
      else amountText = `${amountNum} سم`;
      break;

    case 'inj':
      if (amountNum === 1) amountText = 'حقنة (أمبول)';
      else if (amountNum === 2) amountText = 'حقنتين';
      else amountText = `${amountNum} حقن`;
      break;

    case 'supp':
      if (amountNum === 1) amountText = 'لبوسة';
      else if (amountNum === 2) amountText = 'لبوستين';
      else amountText = `${amountNum} لبوسات`;
      break;

    case 'oral_drops':
      if (amountNum === 1) amountText = 'نقطة بالفم';
      else if (amountNum === 2) amountText = 'نقطتين بالفم';
      else amountText = `${amountNum} نقط بالفم`;
      break;

    case 'eye_drops':
      if (amountNum === 1) amountText = 'نقطة بالعين';
      else if (amountNum === 2) amountText = 'نقطتين بالعين';
      else amountText = `${amountNum} نقط بالعين`;
      break;

    case 'topical':
      if (amountNum === 1) amountText = 'دهان طبقة خفيفة';
      else amountText = `دهان ${amountNum} مرات`;
      break;

    case 'sachet':
      if (amountNum === 1) amountText = 'كيس على نصف كوب ماء';
      else if (amountNum === 2) amountText = 'كيسين على نصف كوب ماء';
      else amountText = `${amountNum} أكياس على نصف كوب ماء`;
      break;

    case 'inhaler':
      if (amountNum === 1) amountText = 'بخة';
      else if (amountNum === 2) amountText = 'بختين';
      else amountText = `${amountNum} بخات`;
      break;

    default:
      if (amountNum === 1) amountText = 'جرعة واحدة';
      else amountText = `${amountNum} جرعة`;
      break;
  }

  // 2. Frequency Translation
  let freqText = '';
  if (freqNum === 0) {
    freqText = 'عند اللزوم';
  } else if (freqNum === 24) {
    freqText = 'كل 24 ساعة (مرة يومياً)';
  } else if (freqNum === 12) {
    freqText = 'كل 12 ساعة (مرتين يومياً)';
  } else if (freqNum === 8) {
    freqText = 'كل 8 ساعات (3 مرات يومياً)';
  } else if (freqNum === 6) {
    freqText = 'كل 6 ساعات (4 مرات يومياً)';
  } else if (freqNum === 4) {
    freqText = 'كل 4 ساعات';
  } else if (freqNum === 1) {
    freqText = 'مرة يومياً';
  } else if (freqNum === 2) {
    freqText = 'مرتين يومياً (كل 12 ساعة)';
  } else if (freqNum === 3) {
    freqText = '3 مرات يومياً (كل 8 ساعات)';
  } else if (freqNum === 4) {
    freqText = '4 مرات يومياً (كل 6 ساعات)';
  } else {
    freqText = `كل ${freqNum} ساعات`;
  }

  // 3. Duration Translation
  let durationText = '';
  if (durationNum === 0) {
    durationText = freqNum === 0 ? '' : 'بانتظام';
  } else if (durationNum === 1) {
    durationText = 'لمدة يوم واحد';
  } else if (durationNum === 2) {
    durationText = 'لمدة يومين';
  } else if (durationNum >= 3 && durationNum <= 10) {
    durationText = `لمدة ${durationNum} أيام`;
  } else {
    durationText = `لمدة ${durationNum} يوماً`;
  }

  const partsOut = [amountText, freqText, durationText].filter(Boolean);
  return partsOut.join(' ');
};

/**
 * 📦 IMPORT DRUGS DIRECTLY INTO SQL SERVER DATABASE (CSV, JSON, TXT)
 */
export const importDrugsFromCSV = async (file: File, onProgress?: (done: number, total: number) => void): Promise<number> => {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          const rows = results.data as any[];
          const cleanDrugs: EgyptianDrug[] = [];

          for (const row of rows) {
            if (!row || typeof row !== 'object') continue;
            const commercialNameEn = row.commercial_name_en || 
                                      row.commercialNameEn || 
                                      row.commercialName ||
                                      row.TradeName ||
                                      row['Trade Name'] || 
                                      row['Trade_Name'] || 
                                      row.DrugName ||
                                      row['Drug Name'] || 
                                      row['Commercial Name'] || 
                                      row.Name || 
                                      row.name || 
                                      row['اسم الدواء'] || 
                                      row['الاسم التجاري'] || 
                                      row['اسم الدواء بالانجليزية'] ||
                                      row['اسم_الدواء'];
            if (commercialNameEn && String(commercialNameEn).trim()) {
              const drug: EgyptianDrug = {
                commercialNameEn: String(commercialNameEn).trim(),
                commercialNameAr: String(row.commercial_name_ar || row.commercialNameAr || row['Arabic Name'] || row['الاسم بالعربي'] || row['اسم الدواء بالعربي'] || '').trim(),
                scientificName: String(row.scientific_name || row.scientificName || row.active_ingredient || row['Active Ingredient'] || row.ingredient || row['المادة الفعالة'] || '').trim(),
                manufacturer: String(row.manufacturer || row.Company || row.company || row['الشركة'] || row['الشركة المصنعة'] || '').trim(),
                drugClass: String(row.drug_class || row.drugClass || row.Category || row.category || row['التصنيف'] || '').trim(),
                route: String(row.route || row.Route || row.Form || row.form || '').trim(),
                dosageForm: String(row.dosage_form || row.dosageForm || row.Form || row.form || 'tablet').trim(),
                price: String(row.price_egp || row.price || row.Price || row['السعر'] || ''),
                instructions: String(row.Instructions || row.instructions || row['التعليمات'] || row['طريقة الاستخدام'] || '').trim(),
              };
              cleanDrugs.push(drug);
            }
          }

          if (cleanDrugs.length === 0) {
            throw new Error('لم يتم العثور على أدوية صالحة في ملف CSV. تأكد من وجود عمود اسم الدواء.');
          }

          const total = cleanDrugs.length;

          // 1. Send in chunks to SQL Backend Database
          const chunkSize = 2000;
          for (let i = 0; i < total; i += chunkSize) {
            const chunk = cleanDrugs.slice(i, i + chunkSize);
            await fetch('/api/drugs/import-batch', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ drugs: chunk })
            });

            if (onProgress) {
              onProgress(Math.min(i + chunk.length, total), total);
            }
          }

          // 2. Also save to local IndexedDB for instant offline access
          try {
            const db = await initDrugDB();
            for (let i = 0; i < cleanDrugs.length; i += 2000) {
              const tx = db.transaction(STORE_NAME, 'readwrite');
              const batch = cleanDrugs.slice(i, i + 2000);
              for (const drug of batch) {
                tx.store.put(drug);
              }
              await tx.done;
            }
          } catch (e) {
            console.warn("IndexedDB sync warning:", e);
          }

          // Update memory cache
          cachedDrugs = cleanDrugs;
          resolve(cleanDrugs.length);
        } catch (error) {
          reject(error);
        }
      },
      error: (error) => {
        reject(error);
      }
    });
  });
};

/**
 * 📦 IMPORT DRUGS DIRECTLY INTO SQL SERVER DATABASE (JSON)
 */
export const importDrugsFromJSON = async (file: File, onProgress?: (done: number, total: number) => void): Promise<number> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target?.result as string;
        const data = JSON.parse(text);
        const drugsArray = Array.isArray(data) ? data : (data.drugs || data.medications || data.data || [data]);
        
        const cleanDrugs: EgyptianDrug[] = [];
        for (const row of drugsArray) {
          if (!row || typeof row !== 'object') continue;
          const commercialNameEn = row.commercial_name_en || 
                                    row.commercialNameEn || 
                                    row.commercialName ||
                                    row.TradeName ||
                                    row['Trade Name'] || 
                                    row['Trade_Name'] || 
                                    row.DrugName ||
                                    row['Drug Name'] || 
                                    row['Commercial Name'] || 
                                    row.Name || 
                                    row.name || 
                                    row['اسم الدواء'] || 
                                    row['الاسم التجاري'] || 
                                    row['اسم الدواء بالانجليزية'] ||
                                    row['اسم_الدواء'];
          if (commercialNameEn && String(commercialNameEn).trim()) {
            const drug: EgyptianDrug = {
              commercialNameEn: String(commercialNameEn).trim(),
              commercialNameAr: String(row.commercial_name_ar || row.commercialNameAr || row['Arabic Name'] || row['الاسم بالعربي'] || row['اسم الدواء بالعربي'] || '').trim(),
              scientificName: String(row.scientific_name || row.scientificName || row.active_ingredient || row['Active Ingredient'] || row.ingredient || row['المادة الفعالة'] || '').trim(),
              manufacturer: String(row.manufacturer || row.Company || row.company || row['الشركة'] || row['الشركة المصنعة'] || '').trim(),
              drugClass: String(row.drug_class || row.drugClass || row.Category || row.category || row['التصنيف'] || '').trim(),
              route: String(row.route || row.Route || row.Form || row.form || '').trim(),
              dosageForm: String(row.dosage_form || row.dosageForm || row.Form || row.form || 'tablet').trim(),
              price: String(row.price_egp || row.price || row.Price || row['السعر'] || ''),
              instructions: String(row.Instructions || row.instructions || row['التعليمات'] || row['طريقة الاستخدام'] || '').trim(),
            };
            cleanDrugs.push(drug);
          }
        }

        if (cleanDrugs.length === 0) {
          throw new Error('الملف لا يحتوي على أدوية بتنسيق صحيح');
        }

        const total = cleanDrugs.length;

        // 1. Send in chunks to SQL Backend Database
        const chunkSize = 2000;
        for (let i = 0; i < total; i += chunkSize) {
          const chunk = cleanDrugs.slice(i, i + chunkSize);
          await fetch('/api/drugs/import-batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ drugs: chunk })
          });

          if (onProgress) {
            onProgress(Math.min(i + chunk.length, total), total);
          }
        }

        // 2. Also save to local IndexedDB
        try {
          const db = await initDrugDB();
          for (let i = 0; i < cleanDrugs.length; i += 2000) {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const batch = cleanDrugs.slice(i, i + 2000);
            for (const drug of batch) {
              tx.store.put(drug);
            }
            await tx.done;
          }
        } catch (e) {
          console.warn("IndexedDB sync warning:", e);
        }

        cachedDrugs = cleanDrugs;
        resolve(cleanDrugs.length);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
};

/**
 * 📦 Universal Drug Importer (handles .json, .csv, .txt)
 */
export const importDrugsFromFile = async (file: File, onProgress?: (done: number, total: number) => void): Promise<number> => {
  const name = file.name.toLowerCase();
  if (name.endsWith('.json')) {
    return importDrugsFromJSON(file, onProgress);
  } else {
    return importDrugsFromCSV(file, onProgress);
  }
};

// ==========================================
// 🧠 SMART LEARNING & DOCTOR SUGGESTIONS
// ==========================================

export const getDrugUsage = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem('clinic_drug_usage') || '{}');
  } catch {
    return {};
  }
};

/**
 * Records doctor's drug usage frequency and syncs with SQL Database
 */
export const recordDrugUsage = (drugName: string) => {
  if (!drugName) return;
  const name = drugName.trim();
  const usage = getDrugUsage();
  usage[name] = (usage[name] || 0) + 1;
  localStorage.setItem('clinic_drug_usage', JSON.stringify(usage));

  // Sync to SQL Server
  fetch('/api/drugs/smart-learn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'drug_usage', value: name })
  }).catch(() => {});
};

/**
 * Returns customized dosages doctor previously used for a specific drug
 */
export const getDrugDosages = (drugName: string): string[] => {
  if (!drugName) return [];
  try {
    const dosages = JSON.parse(localStorage.getItem('clinic_drug_dosages') || '{}');
    return dosages[drugName.trim()] || [];
  } catch {
    return [];
  }
};

/**
 * Learns custom dosage for this specific drug
 */
export const recordDrugDosage = (drugName: string, dose: string) => {
  if (!drugName || !dose) return;
  const dName = drugName.trim();
  const dVal = dose.trim();
  try {
    const dosages = JSON.parse(localStorage.getItem('clinic_drug_dosages') || '{}');
    if (!dosages[dName]) dosages[dName] = [];
    if (!dosages[dName].includes(dVal)) {
      dosages[dName].unshift(dVal);
      if (dosages[dName].length > 10) dosages[dName] = dosages[dName].slice(0, 10);
    } else {
      dosages[dName] = [dVal, ...dosages[dName].filter((d: string) => d !== dVal)];
    }
    localStorage.setItem('clinic_drug_dosages', JSON.stringify(dosages));

    // Sync to SQL Server
    fetch('/api/drugs/smart-learn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'drug_dosage', key: dName, value: dVal })
    }).catch(() => {});
  } catch (e) {
    console.error(e);
  }
};

export const getPopularInstructions = (): string[] => {
  try {
    const list = JSON.parse(localStorage.getItem('clinic_popular_instructions') || '[]');
    return list.length ? list : [
      'بعد الأكل مباشرة', 
      'قبل الأكل بنصف ساعة', 
      'على الريق صباحاً', 
      'قبل النوم مباشرة', 
      'عند اللزوم فقط', 
      'مع وفرة من الماء',
      'وسط الأكل'
    ];
  } catch {
    return ['بعد الأكل مباشرة', 'قبل الأكل بنصف ساعة', 'على الريق صباحاً', 'قبل النوم مباشرة', 'عند اللزوم فقط'];
  }
};

export const recordInstruction = (instruction: string) => {
  if (!instruction || !instruction.trim()) return;
  const val = instruction.trim();
  try {
    let list = JSON.parse(localStorage.getItem('clinic_popular_instructions') || '[]');
    if (!list.includes(val)) {
      list.unshift(val);
      if (list.length > 30) list = list.slice(0, 30);
    } else {
      list = [val, ...list.filter((i: string) => i !== val)];
    }
    localStorage.setItem('clinic_popular_instructions', JSON.stringify(list));

    fetch('/api/drugs/smart-learn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'instruction', value: val })
    }).catch(() => {});
  } catch (e) {
    console.error(e);
  }
};

export const getPopularDurations = (): string[] => {
  try {
    const list = JSON.parse(localStorage.getItem('clinic_popular_durations') || '[]');
    return list.length ? list : [
      'لمدة 3 أيام', 
      'لمدة 5 أيام', 
      'لمدة أسبوع', 
      'لمدة 10 أيام', 
      'لمدة أسبوعين', 
      'لمدة شهر', 
      'حتى انتهاء العبوة',
      'بانتظام ومراجعة التحاليل'
    ];
  } catch {
    return ['لمدة 3 أيام', 'لمدة 5 أيام', 'لمدة أسبوع', 'لمدة أسبوعين', 'لمدة شهر'];
  }
};

export const recordDuration = (duration: string) => {
  if (!duration || !duration.trim()) return;
  const val = duration.trim();
  try {
    let list = JSON.parse(localStorage.getItem('clinic_popular_durations') || '[]');
    if (!list.includes(val)) {
      list.unshift(val);
      if (list.length > 25) list = list.slice(0, 25);
    } else {
      list = [val, ...list.filter((i: string) => i !== val)];
    }
    localStorage.setItem('clinic_popular_durations', JSON.stringify(list));

    fetch('/api/drugs/smart-learn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'duration', value: val })
    }).catch(() => {});
  } catch (e) {
    console.error(e);
  }
};

export const getPopularVisitNotes = (): string[] => {
  try {
    const list = JSON.parse(localStorage.getItem('clinic_popular_visit_notes') || '[]');
    return list.length ? list : [
      'مراجعة العيادة بعد أسبوع', 
      'إجراء سونار على البطن والحوض والمتابعة', 
      'عمل تحليل صورة دم كاملة ووظائف كلى', 
      'متابعة قياس الضغط يومياً صباحاً ومساءً', 
      'الاستمرار على نفس الجرعات العلاجية الحالية',
      'الراحة التامة وتجنب الإجهاد'
    ];
  } catch {
    return ['مراجعة العيادة بعد أسبوع', 'إجراء الفحوصات والمتابعة', 'متابعة قياس الضغط يومياً'];
  }
};

export const recordVisitNote = (note: string) => {
  if (!note || !note.trim()) return;
  const val = note.trim();
  try {
    let list = JSON.parse(localStorage.getItem('clinic_popular_visit_notes') || '[]');
    if (!list.includes(val)) {
      list.unshift(val);
      if (list.length > 30) list = list.slice(0, 30);
    } else {
      list = [val, ...list.filter((i: string) => i !== val)];
    }
    localStorage.setItem('clinic_popular_visit_notes', JSON.stringify(list));

    fetch('/api/drugs/smart-learn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'visit_note', value: val })
    }).catch(() => {});
  } catch (e) {
    console.error(e);
  }
};

export const getPopularDiagnoses = (): string[] => {
  try {
    const list = JSON.parse(localStorage.getItem('clinic_popular_diagnoses') || '[]');
    return list.length ? list : [
      'Essential Hypertension (ارتفاع ضغط الدم)',
      'Type 2 Diabetes Mellitus (السكري النوع الثاني)',
      'Acute Upper Respiratory Infection (نزلة برد حادة)',
      'Gastroenteritis (نزلة معوية)',
      'GERD (ارتجاع المريء)',
      'Irritable Bowel Syndrome (القولون العصبي)',
      'Bronchial Asthma (حساسية الصدر)',
      'Urinary Tract Infection (التهاب المسالك البولية)',
      'Iron Deficiency Anemia (أنيميا نقص الحديد)',
      'Vitamin D Deficiency (نقص فيتامين د)'
    ];
  } catch {
    return [];
  }
};

export const recordDiagnosis = (diag: string) => {
  if (!diag || !diag.trim()) return;
  const val = diag.trim();
  try {
    let list = JSON.parse(localStorage.getItem('clinic_popular_diagnoses') || '[]');
    if (!list.includes(val)) {
      list.unshift(val);
      if (list.length > 50) list = list.slice(0, 50);
    } else {
      list = [val, ...list.filter((i: string) => i !== val)];
    }
    localStorage.setItem('clinic_popular_diagnoses', JSON.stringify(list));

    fetch('/api/drugs/smart-learn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'diagnosis', value: val })
    }).catch(() => {});
  } catch (e) {
    console.error(e);
  }
};

export const getPopularComplaints = (): string[] => {
  try {
    const list = JSON.parse(localStorage.getItem('clinic_popular_complaints') || '[]');
    return list.length ? list : [
      'صداع شديد وزغللة بالعين',
      'ألم بالصدر وضيق تنفس عند المجهود',
      'مغص متكرر وانتفاخ بالبطن',
      'حمى وارتفاع في درجة الحرارة',
      'كحة جافة مع بلغم بسيط',
      'دوخة وهبوط عام وإجهاد',
      'ألم أسفل الظهر والمفاصل'
    ];
  } catch {
    return [];
  }
};

export const recordComplaint = (comp: string) => {
  if (!comp || !comp.trim()) return;
  const val = comp.trim();
  try {
    let list = JSON.parse(localStorage.getItem('clinic_popular_complaints') || '[]');
    if (!list.includes(val)) {
      list.unshift(val);
      if (list.length > 50) list = list.slice(0, 50);
    } else {
      list = [val, ...list.filter((i: string) => i !== val)];
    }
    localStorage.setItem('clinic_popular_complaints', JSON.stringify(list));

    fetch('/api/drugs/smart-learn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'complaint', value: val })
    }).catch(() => {});
  } catch (e) {
    console.error(e);
  }
};

/**
 * Synchronizes smart learned items with SQL Server on startup
 */
export const syncSmartLearningWithServer = async () => {
  try {
    const res = await fetch('/api/drugs/smart-learning');
    if (res.ok) {
      const data = await res.json();
      if (data.drugUsage && Object.keys(data.drugUsage).length > 0) {
        const localUsage = getDrugUsage();
        const mergedUsage = { ...localUsage, ...data.drugUsage };
        localStorage.setItem('clinic_drug_usage', JSON.stringify(mergedUsage));
      }
      if (data.drugDosages && Object.keys(data.drugDosages).length > 0) {
        const localDosages = JSON.parse(localStorage.getItem('clinic_drug_dosages') || '{}');
        const mergedDosages = { ...localDosages, ...data.drugDosages };
        localStorage.setItem('clinic_drug_dosages', JSON.stringify(mergedDosages));
      }
      if (Array.isArray(data.instructions) && data.instructions.length > 0) {
        localStorage.setItem('clinic_popular_instructions', JSON.stringify(data.instructions));
      }
      if (Array.isArray(data.durations) && data.durations.length > 0) {
        localStorage.setItem('clinic_popular_durations', JSON.stringify(data.durations));
      }
      if (Array.isArray(data.visitNotes) && data.visitNotes.length > 0) {
        localStorage.setItem('clinic_popular_visit_notes', JSON.stringify(data.visitNotes));
      }
      if (Array.isArray(data.diagnoses) && data.diagnoses.length > 0) {
        localStorage.setItem('clinic_popular_diagnoses', JSON.stringify(data.diagnoses));
      }
      if (Array.isArray(data.complaints) && data.complaints.length > 0) {
        localStorage.setItem('clinic_popular_complaints', JSON.stringify(data.complaints));
      }
    }
  } catch (e) {
    console.warn("Smart learning sync warning:", e);
  }
};

// ==========================================
// 🚀 ULTRA-FAST ROCKET SEARCH ENGINE (< 1ms)
// ==========================================

export const clearDrugsCache = () => {
  cachedDrugs = null;
};

/**
 * Pre-warms the rocket search index in memory
 */
export const preloadDrugs = async () => {
  if (cachedDrugs && cachedDrugs.length > 0) return;
  if (isPreloading) return;
  isPreloading = true;

  try {
    // 1. Try fetching from SQL Backend First
    const res = await fetch('/api/drugs/all');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.drugs) && data.drugs.length > 0) {
        cachedDrugs = data.drugs;
        isPreloading = false;
        return;
      }
    }
  } catch (e) {
    console.warn("Server preload attempt fallback to IndexedDB:", e);
  }

  try {
    // 2. Fallback to IndexedDB
    const db = await initDrugDB();
    cachedDrugs = await db.getAll(STORE_NAME);
  } catch (e) {
    console.error('Failed to preload drugs', e);
  } finally {
    isPreloading = false;
  }
};

/**
 * Ultra-Fast Rocket Drug Search (Dual Engine: 0ms In-Memory + Server SQL Fallback)
 */
export const searchDrugs = async (query: string, frequentOnly: boolean = false): Promise<EgyptianDrug[]> => {
  const trimmed = (query || '').trim();
  const lowerQuery = trimmed.toLowerCase();
  const normQuery = normalizeArabic(trimmed);
  const usage = getDrugUsage();

  // If memory cache is available, run lightning sub-millisecond search
  if (cachedDrugs && cachedDrugs.length > 0) {
    const results: { drug: EgyptianDrug; score: number }[] = [];

    for (let i = 0; i < cachedDrugs.length; i++) {
      const d = cachedDrugs[i];
      const dNameEn = (d.commercialNameEn || '').toLowerCase();
      const dNameAr = d.commercialNameAr || '';
      const dSci = (d.scientificName || '').toLowerCase();
      const drugUsageCount = usage[d.commercialNameEn] || 0;

      if (frequentOnly && drugUsageCount === 0) continue;

      let score = 0;

      if (!lowerQuery) {
        if (drugUsageCount > 0) {
          results.push({ drug: d, score: drugUsageCount * 1000 });
        }
        continue;
      }

      // Exact match
      if (dNameEn === lowerQuery) score += 100000;
      else if (dNameAr && normalizeArabic(dNameAr) === normQuery) score += 100000;
      // Starts with
      else if (dNameEn.startsWith(lowerQuery)) score += 50000;
      else if (dNameAr && normalizeArabic(dNameAr).startsWith(normQuery)) score += 50000;
      // Token word boundary
      else if (dNameEn.includes(' ' + lowerQuery)) score += 20000;
      // Substring match
      else if (dNameEn.includes(lowerQuery)) score += 10000;
      else if (dNameAr && normalizeArabic(dNameAr).includes(normQuery)) score += 10000;
      else if (dSci && dSci.includes(lowerQuery)) score += 5000;

      if (score > 0) {
        // Usage frequency boost: heavily rewards frequently prescribed drugs by this doctor
        score += drugUsageCount * 5000;
        results.push({ drug: d, score });
      }
    }

    results.sort((a, b) => b.score - a.score || a.drug.commercialNameEn.localeCompare(b.drug.commercialNameEn));
    return results.slice(0, 50).map(r => r.drug);
  }

  // Fallback to Server SQL search API if client cache is warming up
  try {
    const params = new URLSearchParams();
    if (trimmed) params.set('q', trimmed);
    if (frequentOnly) params.set('frequentOnly', 'true');
    params.set('limit', '50');

    const res = await fetch(`/api/drugs/search?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      return data.results || [];
    }
  } catch (e) {
    console.warn("Server search fallback warning:", e);
  }

  // Last resort: query IndexedDB directly
  try {
    const db = await initDrugDB();
    const all = await db.getAll(STORE_NAME);
    cachedDrugs = all;
    return searchDrugs(query, frequentOnly);
  } catch (e) {
    return [];
  }
};

/**
 * Saves a new custom medicine into SQL Server and local store
 */
export const saveCustomDrug = async (drugName: string): Promise<void> => {
  if (!drugName || !drugName.trim()) return;
  const name = drugName.trim();

  const newDrug: EgyptianDrug = {
    commercialNameEn: name,
    commercialNameAr: '',
    scientificName: '',
    manufacturer: 'Custom',
    drugClass: '',
    route: '',
    dosageForm: 'tablet',
    price: '',
    instructions: '',
  };

  // 1. Save to SQL Server Database
  fetch('/api/drugs/save-custom', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(newDrug)
  }).catch(() => {});

  // 2. Save to IndexedDB
  try {
    const db = await initDrugDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    await tx.store.put(newDrug);
    await tx.done;
  } catch (e) {}

  // 3. Update memory cache
  if (cachedDrugs) {
    if (!cachedDrugs.some(d => d.commercialNameEn.toLowerCase() === name.toLowerCase())) {
      cachedDrugs.unshift(newDrug);
    }
  }

  // Record usage immediately
  recordDrugUsage(name);
};

export const getSqlDrugCount = async (): Promise<{ count: number; smartLearningCount: any }> => {
  try {
    const res = await fetch('/api/drugs/count');
    if (res.ok) {
      return await res.json();
    }
  } catch (e) {}
  return { count: 0, smartLearningCount: {} };
};

// ==========================================
// 📑 PRESCRIPTION TEMPLATES
// ==========================================

export interface PrescriptionTemplate {
  id: string;
  name: string;
  items: import('../types/medical').PrescriptionItem[];
}

export const getPrescriptionTemplates = (): PrescriptionTemplate[] => {
  try {
    return JSON.parse(localStorage.getItem('rx_templates') || '[]');
  } catch(e) { return []; }
};

export const savePrescriptionTemplate = (template: PrescriptionTemplate) => {
  const current = getPrescriptionTemplates();
  const existing = current.findIndex(t => t.id === template.id);
  if (existing >= 0) {
    current[existing] = template;
  } else {
    current.push(template);
  }
  localStorage.setItem('rx_templates', JSON.stringify(current));

  // Sync to Server Database
  fetch(`/api/db/clinic_rx_templates/${template.id}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(template)
  }).catch(() => {});
};

export const deletePrescriptionTemplate = (id: string) => {
  const current = getPrescriptionTemplates();
  localStorage.setItem('rx_templates', JSON.stringify(current.filter(t => t.id !== id)));

  // Sync delete to Server Database
  fetch(`/api/db/clinic_rx_templates/${id}`, {
    method: 'DELETE'
  }).catch(() => {});
};

export const syncPrescriptionTemplatesFromServer = async () => {
  try {
    const res = await fetch('/api/db/clinic_rx_templates');
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data === 'object' && !data.error) {
        const templates = Object.values(data) as PrescriptionTemplate[];
        if (templates.length > 0) {
          const local = getPrescriptionTemplates();
          const map = new Map<string, PrescriptionTemplate>();
          local.forEach(t => map.set(t.id, t));
          templates.forEach(t => map.set(t.id, t));
          const merged = Array.from(map.values());
          localStorage.setItem('rx_templates', JSON.stringify(merged));
        }
      }
    }
  } catch (e) {
    console.warn("Templates sync warning:", e);
  }
};

// ==========================================
// 🇪🇬 CORE ESSENTIAL EGYPTIAN MEDICATIONS
// ==========================================

export const ESSENTIAL_EGYPTIAN_DRUGS: EgyptianDrug[] = [
  // Analgesics & Antipyretics
  { commercialNameEn: 'Panadol Extra Tab', commercialNameAr: 'بنادول إكسترا أقراص', scientificName: 'Paracetamol 500mg + Caffeine 65mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Analgesic / Antipyretic', instructions: 'قرص كل 8 ساعات بعد الأكل' },
  { commercialNameEn: 'Panadol Advance 500mg Tab', commercialNameAr: 'بنادول أدفانس أقراص', scientificName: 'Paracetamol 500mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Analgesic / Antipyretic', instructions: 'قرص إلى قرصين عند اللزوم' },
  { commercialNameEn: 'Panadol Cold & Flu All in One', commercialNameAr: 'بنادول كولد أند فلو للبرد', scientificName: 'Paracetamol + Phenylephrine + Guaifenesin', dosageForm: 'tablet', route: 'Oral', drugClass: 'Cold & Flu', instructions: 'قرص كل 8 ساعات' },
  { commercialNameEn: 'Cetal 500mg Tab', commercialNameAr: 'سيتال 500 مجم أقراص', scientificName: 'Paracetamol 500mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Analgesic / Antipyretic', instructions: 'قرص كل 8 ساعات بعد الأكل' },
  { commercialNameEn: 'Cetal 120mg/5ml Syrup', commercialNameAr: 'سيتال شراب للأطفال', scientificName: 'Paracetamol 120mg/5ml', dosageForm: 'syrup', route: 'Oral', drugClass: 'Analgesic / Antipyretic', instructions: '5 سم كل 8 ساعات عند اللزوم' },
  { commercialNameEn: 'Cetal 100mg/ml Drops', commercialNameAr: 'سيتال نقط بالفم للرضع', scientificName: 'Paracetamol 100mg/ml', dosageForm: 'drops', route: 'Oral', drugClass: 'Analgesic / Antipyretic', instructions: 'بالتنقيط حسب وزن الرضيع' },
  { commercialNameEn: 'Brufen 400mg Tab', commercialNameAr: 'بروفين 400 مجم أقراص', scientificName: 'Ibuprofen 400mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'NSAID / Anti-inflammatory', instructions: 'قرص كل 8 ساعات بعد الأكل' },
  { commercialNameEn: 'Brufen 600mg Tab', commercialNameAr: 'بروفين 600 مجم أقراص', scientificName: 'Ibuprofen 600mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'NSAID / Anti-inflammatory', instructions: 'قرص كل 12 ساعة بعد الأكل' },
  { commercialNameEn: 'Brufen 100mg/5ml Syrup', commercialNameAr: 'بروفين شراب مسكن للأطفال', scientificName: 'Ibuprofen 100mg/5ml', dosageForm: 'syrup', route: 'Oral', drugClass: 'NSAID', instructions: '5 سم كل 8 ساعات بعد الرضاعة أو الأكل' },
  { commercialNameEn: 'Ketofan 50mg Cap', commercialNameAr: 'كيتوفان 50 مجم كبسول', scientificName: 'Ketoprofen 50mg', dosageForm: 'capsule', route: 'Oral', drugClass: 'NSAID', instructions: 'كبسولة كل 8 ساعات بعد الأكل' },
  { commercialNameEn: 'Ketofan SR 200mg Cap', commercialNameAr: 'كيتوفان ممتد المفعول 200 مجم', scientificName: 'Ketoprofen 200mg', dosageForm: 'capsule', route: 'Oral', drugClass: 'NSAID', instructions: 'كبسولة واحدة يومياً بعد الأكل' },
  { commercialNameEn: 'Cataflam 50mg Tab', commercialNameAr: 'كتافلام 50 مجم أقراص', scientificName: 'Diclofenac Potassium 50mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'NSAID', instructions: 'قرص كل 8 ساعات بعد الأكل' },
  { commercialNameEn: 'Voltaren 75mg/3ml Ampoule', commercialNameAr: 'فولتارين حقن عضل', scientificName: 'Diclofenac Sodium 75mg', dosageForm: 'injection', route: 'IM', drugClass: 'NSAID', instructions: 'حقنة عضل عند اللزوم' },
  { commercialNameEn: 'Voltaren 100mg Suppositories', commercialNameAr: 'فولتارين لبوس للكبار 100 مجم', scientificName: 'Diclofenac Sodium 100mg', dosageForm: 'suppository', route: 'Rectal', drugClass: 'NSAID', instructions: 'لبوسة مساءً قبل النوم' },
  { commercialNameEn: 'Celebrex 200mg Cap', commercialNameAr: 'سيليبريكس 200 مجم كبسول', scientificName: 'Celecoxib 200mg', dosageForm: 'capsule', route: 'Oral', drugClass: 'COX-2 Inhibitor', instructions: 'كبسولة يومياً بعد الأكل' },
  { commercialNameEn: 'Felden 20mg Tab', commercialNameAr: 'فيلدين 20 مجم أقراص فوارة', scientificName: 'Piroxicam 20mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'NSAID', instructions: 'قرص يذاب في نصف كوب ماء بعد الأكل' },

  // Antibiotics & Anti-infectives
  { commercialNameEn: 'Augmentin 1g Tab', commercialNameAr: 'أوجمنتين 1 جم أقراص', scientificName: 'Amoxicillin 875mg + Clavulanic Acid 125mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antibiotic (Penicillin/Inhibitor)', instructions: 'قرص كل 12 ساعة بعد الأكل لمدة 7 أيام' },
  { commercialNameEn: 'Augmentin 625mg Tab', commercialNameAr: 'أوجمنتين 625 مجم أقراص', scientificName: 'Amoxicillin 500mg + Clavulanic Acid 125mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antibiotic', instructions: 'قرص كل 8 ساعات بعد الأكل' },
  { commercialNameEn: 'Augmentin 457mg/5ml Susp', commercialNameAr: 'أوجمنتين معلق 457 مجم للأطفال', scientificName: 'Amoxicillin + Clavulanic Acid', dosageForm: 'suspension', route: 'Oral', drugClass: 'Antibiotic', instructions: 'حسب الوزن كل 12 ساعة لمدة 7 أيام' },
  { commercialNameEn: 'Curam 1g Tab', commercialNameAr: 'كيورام 1 جم أقراص', scientificName: 'Amoxicillin 875mg + Clavulanic Acid 125mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antibiotic', instructions: 'قرص كل 12 ساعة بعد الأكل' },
  { commercialNameEn: 'Hibiotic 1g Tab', commercialNameAr: 'هاي بيوتك 1 جم أقراص', scientificName: 'Amoxicillin 875mg + Clavulanic Acid 125mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antibiotic', instructions: 'قرص كل 12 ساعة بعد الأكل' },
  { commercialNameEn: 'Amoclan 1g Tab', commercialNameAr: 'أموكلان 1 جم أقراص', scientificName: 'Amoxicillin + Clavulanate', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antibiotic', instructions: 'قرص كل 12 ساعة بعد الأكل' },
  { commercialNameEn: 'Megamox 1g Tab', commercialNameAr: 'ميجاموكس 1 جم أقراص', scientificName: 'Amoxicillin 875mg + Clavulanic Acid 125mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antibiotic', instructions: 'قرص كل 12 ساعة بعد الأكل' },
  { commercialNameEn: 'Zithromax 500mg Tab', commercialNameAr: 'زيثروماكس 500 مجم كبسولات', scientificName: 'Azithromycin 500mg', dosageForm: 'capsule', route: 'Oral', drugClass: 'Macrolide Antibiotic', instructions: 'كبسولة واحدة يومياً قبل الأكل بساعة لمدة 3 أيام' },
  { commercialNameEn: 'Klacid 500mg Tab', commercialNameAr: 'كلاسيد 500 مجم أقراص', scientificName: 'Clarithromycin 500mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Macrolide Antibiotic', instructions: 'قرص كل 12 ساعة بعد الأكل' },
  { commercialNameEn: 'Ciprodar 500mg Tab', commercialNameAr: 'سيبرودار 500 مجم أقراص', scientificName: 'Ciprofloxacin 500mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Fluoroquinolone', instructions: 'قرص كل 12 ساعة قبل الأكل أو بعده' },
  { commercialNameEn: 'Ciprocin 500mg Tab', commercialNameAr: 'سيبروسين 500 مجم أقراص', scientificName: 'Ciprofloxacin 500mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Fluoroquinolone', instructions: 'قرص كل 12 ساعة' },
  { commercialNameEn: 'Tavanic 500mg Tab', commercialNameAr: 'تافانيك 500 مجم أقراص', scientificName: 'Levofloxacin 500mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Fluoroquinolone', instructions: 'قرص واحد يومياً بعد الغداء' },
  { commercialNameEn: 'Ceftriaxone 1g Vial (IM/IV)', commercialNameAr: 'سفترياكسون 1 جم حقن', scientificName: 'Ceftriaxone Sodium 1g', dosageForm: 'injection', route: 'IM/IV', drugClass: '3rd Gen Cephalosporin', instructions: 'حقنة كل 24 ساعة بعد عمل اختبار الحساسية' },
  { commercialNameEn: 'Cefotax 1g Vial', commercialNameAr: 'سيفوتاكس 1 جم حقن', scientificName: 'Cefotaxime 1g', dosageForm: 'injection', route: 'IM/IV', drugClass: '3rd Gen Cephalosporin', instructions: 'حقنة كل 12 ساعة بعد اختبار الحساسية' },
  { commercialNameEn: 'Unasyn 375mg Tab', commercialNameAr: 'يوناسين 375 مجم أقراص', scientificName: 'Sultamicillin 375mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Aminopenicillin', instructions: 'قرص كل 12 ساعة' },
  { commercialNameEn: 'Dalacin C 300mg Cap', commercialNameAr: 'دالاسين سي 300 مجم كبسول', scientificName: 'Clindamycin 300mg', dosageForm: 'capsule', route: 'Oral', drugClass: 'Lincosamide', instructions: 'كبسولة كل 8 ساعات مع كوب ماء كامل' },
  { commercialNameEn: 'Flagyl 500mg Tab', commercialNameAr: 'فلاجيل 500 مجم أقراص مطهر معوي', scientificName: 'Metronidazole 500mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antiprotozoal / Antibacterial', instructions: 'قرص كل 8 ساعات بعد الأكل لمدة 7 أيام' },
  { commercialNameEn: 'Antinal 200mg Cap', commercialNameAr: 'أنتينال كبسول للإسهال والمغص', scientificName: 'Nifuroxazide 200mg', dosageForm: 'capsule', route: 'Oral', drugClass: 'Intestinal Antiseptic', instructions: 'كبسولة كل 6 إلى 8 ساعات' },
  { commercialNameEn: 'Flumox 1g Cap', commercialNameAr: 'فلوموكس 1 جم كبسول', scientificName: 'Amoxicillin 500mg + Flucloxacillin 500mg', dosageForm: 'capsule', route: 'Oral', drugClass: 'Penicillin Broad Spectrum', instructions: 'كبسولة كل 8 ساعات قبل الأكل بساعة' },

  // Gastrointestinal & Antacids
  { commercialNameEn: 'Nexium 40mg Tab', commercialNameAr: 'نيكسيوم 40 مجم أقراص للمعدة', scientificName: 'Esomeprazole 40mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'PPI (Proton Pump Inhibitor)', instructions: 'قرص صباحاً قبل الإفطار بنصف ساعة' },
  { commercialNameEn: 'Nexium 20mg Tab', commercialNameAr: 'نيكسيوم 20 مجم أقراص', scientificName: 'Esomeprazole 20mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'PPI', instructions: 'قرص يومياً قبل الإفطار' },
  { commercialNameEn: 'Controloc 40mg Tab', commercialNameAr: 'كنترولوك 40 مجم أقراص', scientificName: 'Pantoprazole 40mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'PPI', instructions: 'قرص صباحاً على الريق' },
  { commercialNameEn: 'Controloc 20mg Tab', commercialNameAr: 'كنترولوك 20 مجم أقراص', scientificName: 'Pantoprazole 20mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'PPI', instructions: 'قرص صباحاً قبل الإفطار' },
  { commercialNameEn: 'Pantozol 40mg Tab', commercialNameAr: 'بانتوزول 40 مجم أقراص', scientificName: 'Pantoprazole 40mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'PPI', instructions: 'قرص صباحاً على الريق' },
  { commercialNameEn: 'Duspatalin Retard 200mg Cap', commercialNameAr: 'دوسباتالين ريتارد 200 مجم للقولون', scientificName: 'Mebeverine HCl 200mg', dosageForm: 'capsule', route: 'Oral', drugClass: 'Antispasmodic', instructions: 'كبسولة كل 12 ساعة قبل الأكل بـ 20 دقيقة' },
  { commercialNameEn: 'Colona Tab', commercialNameAr: 'كولونا أقراص للقولون العصبي والتقلصات', scientificName: 'Sulpiride 25mg + Mebeverine 100mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antispasmodic / Anxiolytic', instructions: 'قرص قبل الوجبات بـ 20 دقيقة' },
  { commercialNameEn: 'Motilium 10mg Tab', commercialNameAr: 'موتيليوم 10 مجم أقراص للترجيع والغثيان', scientificName: 'Domperidone 10mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Prokinetic / Antiemetic', instructions: 'قرص قبل الأكل بربع ساعة 3 مرات' },
  { commercialNameEn: 'Primperan 10mg Tab', commercialNameAr: 'بريمبران 10 مجم أقراص', scientificName: 'Metoclopramide 10mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antiemetic', instructions: 'قرص قبل الأكل عند اللزوم' },
  { commercialNameEn: 'Gast-Reg 200mg Tab', commercialNameAr: 'جاست ريج 200 مجم أقراص لتنظيم حركة المعدة', scientificName: 'Trimebutine Maleate 200mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'GI Motility Regulator', instructions: 'قرص 3 مرات يومياً قبل الوجبات' },
  { commercialNameEn: 'Gaviscon Liquid 150ml', commercialNameAr: 'جافيسكون شراب للحموضة وارتجاع المريء', scientificName: 'Sodium Alginate + Potassium Bicarbonate', dosageForm: 'suspension', route: 'Oral', drugClass: 'Antacid / Barrier', instructions: 'ملعقة كبيرة بعد الوجبات وقبل النوم' },
  { commercialNameEn: 'Spasmo-Digestin Tab', commercialNameAr: 'سبازمو دايجستين أقراص هاضمة وطاردة للغازات', scientificName: 'Papain + Sanzyme + Dicyclomine + Simethicone', dosageForm: 'tablet', route: 'Oral', drugClass: 'Digestive Enzyme / Antispasmodic', instructions: 'قرص وسط أو بعد الوجبات الرئيسية' },
  { commercialNameEn: 'Disflatyl Chewable Tab', commercialNameAr: 'ديسفلاتيل أقراص للمضغ للغازات والانتفاخ', scientificName: 'Simethicone 40mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antiflatulent', instructions: 'قرص للمضغ بعد الأكل' },
  { commercialNameEn: 'Lactulose 10g/15ml Syrup', commercialNameAr: 'لاكتيلوز شراب للإمساك', scientificName: 'Lactulose', dosageForm: 'syrup', route: 'Oral', drugClass: 'Osmotic Laxative', instructions: 'ملعقة كبيرة مرتين يومياً بعد الأكل' },

  // Cardiovascular & Antihypertensives
  { commercialNameEn: 'Concor 5mg Tab', commercialNameAr: 'كونكور 5 مجم أقراص للضغط والقلب', scientificName: 'Bisoprolol Fumarate 5mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Beta-Blocker', instructions: 'قرص واحد صباحاً بعد الإفطار' },
  { commercialNameEn: 'Concor 2.5mg Tab', commercialNameAr: 'كونكور 2.5 مجم أقراص', scientificName: 'Bisoprolol 2.5mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Beta-Blocker', instructions: 'قرص صباحاً بعد الإفطار' },
  { commercialNameEn: 'Concor 10mg Tab', commercialNameAr: 'كونكور 10 مجم أقراص', scientificName: 'Bisoprolol 10mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Beta-Blocker', instructions: 'قرص صباحاً يومياً' },
  { commercialNameEn: 'Concor Plus 5/12.5mg Tab', commercialNameAr: 'كونكور بلس أقراص للضغط مع مدر بول', scientificName: 'Bisoprolol 5mg + Hydrochlorothiazide 12.5mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Beta-Blocker + Diuretic', instructions: 'قرص صباحاً بعد الإفطار' },
  { commercialNameEn: 'Capoten 25mg Tab', commercialNameAr: 'كابوتن 25 مجم أقراص لضغط الدم', scientificName: 'Captopril 25mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'ACE Inhibitor', instructions: 'قرص تحت اللسان عند ارتفاع الضغط أو قرص كل 12 ساعة' },
  { commercialNameEn: 'Exforge 5/160mg Tab', commercialNameAr: 'إكسفوردج 5/160 مجم أقراص للضغط المرتفع', scientificName: 'Amlodipine 5mg + Valsartan 160mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'CCB + ARB', instructions: 'قرص واحد يومياً في موعد ثابت' },
  { commercialNameEn: 'Exforge 10/160mg Tab', commercialNameAr: 'إكسفوردج 10/160 مجم أقراص', scientificName: 'Amlodipine 10mg + Valsartan 160mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'CCB + ARB', instructions: 'قرص واحد يومياً' },
  { commercialNameEn: 'Natrilix SR 1.5mg Tab', commercialNameAr: 'ناتريلكس إس آر 1.5 مجم أقراص مدرة للبول والضغط', scientificName: 'Indapamide 1.5mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Thiazide-like Diuretic', instructions: 'قرص صباحاً بعد الإفطار' },
  { commercialNameEn: 'Aldomet 250mg Tab', commercialNameAr: 'ألدوميت 250 مجم أقراص لضغط الحوامل', scientificName: 'Methyldopa 250mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Alpha-2 Agonist', instructions: 'قرص كل 8 إلى 12 ساعة' },
  { commercialNameEn: 'Lasix 40mg Tab', commercialNameAr: 'لازكس 40 مجم أقراص مدرة للبول والتورم', scientificName: 'Furosemide 40mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Loop Diuretic', instructions: 'قرص صباحاً على الريق' },
  { commercialNameEn: 'Lipitor 20mg Tab', commercialNameAr: 'ليبيتور 20 مجم أقراص لخفض الكوليسترول والدهون', scientificName: 'Atorvastatin 20mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Statin', instructions: 'قرص مساءً قبل النوم' },
  { commercialNameEn: 'Lipitor 40mg Tab', commercialNameAr: 'ليبيتور 40 مجم أقراص', scientificName: 'Atorvastatin 40mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Statin', instructions: 'قرص مساءً قبل النوم' },
  { commercialNameEn: 'Ator 20mg Tab', commercialNameAr: 'أتور 20 مجم أقراص للكوليسترول', scientificName: 'Atorvastatin 20mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Statin', instructions: 'قرص مساءً قبل النوم' },
  { commercialNameEn: 'Crestor 10mg Tab', commercialNameAr: 'كريستور 10 مجم أقراص لدهون الدم', scientificName: 'Rosuvastatin 10mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Statin', instructions: 'قرص مساءً قبل النوم' },
  { commercialNameEn: 'Crestor 20mg Tab', commercialNameAr: 'كريستور 20 مجم أقراص', scientificName: 'Rosuvastatin 20mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Statin', instructions: 'قرص مساءً قبل النوم' },
  { commercialNameEn: 'Plavix 75mg Tab', commercialNameAr: 'بلافيكس 75 مجم أقراص سيولة الدم', scientificName: 'Clopidogrel 75mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antiplatelet', instructions: 'قرص واحد يومياً بعد الغداء' },
  { commercialNameEn: 'Aspirin Protect 100mg Tab', commercialNameAr: 'أسبرين بروتكت 100 مجم أقراص سيولة للوقاية', scientificName: 'Acetylsalicylic Acid 100mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antiplatelet', instructions: 'قرص واحد يومياً بعد الغداء' },
  { commercialNameEn: 'Aggrex 75mg Tab', commercialNameAr: 'أجريكس 75 مجم أقراص سيولة', scientificName: 'Aspirin 75mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antiplatelet', instructions: 'قرص يومياً بعد الغداء' },

  // Diabetes & Endocrine
  { commercialNameEn: 'Glucophage 1000mg Tab', commercialNameAr: 'جلوكوفاج 1000 مجم أقراص للسكر وتنظيم الوزن', scientificName: 'Metformin HCl 1000mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Biguanide Antidiabetic', instructions: 'قرص مرتين يومياً وسط الوجبات الرئيسية' },
  { commercialNameEn: 'Glucophage 500mg Tab', commercialNameAr: 'جلوكوفاج 500 مجم أقراص', scientificName: 'Metformin HCl 500mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Biguanide', instructions: 'قرص مع الغداء والعشاء' },
  { commercialNameEn: 'Glucophage XR 1000mg Tab', commercialNameAr: 'جلوكوفاج إكس آر 1000 مجم ممتد المفعول', scientificName: 'Metformin Extended Release 1000mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Biguanide', instructions: 'قرص مساءً بعد العشاء' },
  { commercialNameEn: 'Janumet 50/1000mg Tab', commercialNameAr: 'جانوميت 50/1000 مجم أقراص للسكر', scientificName: 'Sitagliptin 50mg + Metformin 1000mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'DPP-4 Inhibitor + Biguanide', instructions: 'قرص مرتين يومياً مع الوجبات' },
  { commercialNameEn: 'Galvus Met 50/1000mg Tab', commercialNameAr: 'جالفوس مت 50/1000 مجم أقراص للسكر', scientificName: 'Vildagliptin 50mg + Metformin 1000mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'DPP-4 Inhibitor + Biguanide', instructions: 'قرص مرتين يومياً مع الأكل' },
  { commercialNameEn: 'Diamicron MR 60mg Tab', commercialNameAr: 'ديافيكرون إم آر 60 مجم أقراص للسكر', scientificName: 'Gliclazide 60mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Sulfonylurea', instructions: 'قرص صباحاً مع الإفطار' },
  { commercialNameEn: 'Amaryl 2mg Tab', commercialNameAr: 'أماريل 2 مجم أقراص للسكر', scientificName: 'Glimepiride 2mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Sulfonylurea', instructions: 'قرص صباحاً قبل الإفطار بربع ساعة' },
  { commercialNameEn: 'Amaryl 3mg Tab', commercialNameAr: 'أماريل 3 مجم أقراص', scientificName: 'Glimepiride 3mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Sulfonylurea', instructions: 'قرص صباحاً قبل الإفطار' },
  { commercialNameEn: 'Jardiance 10mg Tab', commercialNameAr: 'جارديانس 10 مجم أقراص للسكر وحماية الكلى والقلب', scientificName: 'Empagliflozin 10mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'SGLT-2 Inhibitor', instructions: 'قرص واحد صباحاً مع أو بدون طعام' },
  { commercialNameEn: 'Jardiance 25mg Tab', commercialNameAr: 'جارديانس 25 مجم أقراص', scientificName: 'Empagliflozin 25mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'SGLT-2 Inhibitor', instructions: 'قرص صباحاً مع شرب كميات وفيرة من الماء' },
  { commercialNameEn: 'Forxiga 10mg Tab', commercialNameAr: 'فورسيجا 10 مجم أقراص للسكر والقلب', scientificName: 'Dapagliflozin 10mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'SGLT-2 Inhibitor', instructions: 'قرص صباحاً يومياً' },
  { commercialNameEn: 'Eltroxin 50mcg Tab', commercialNameAr: 'ألتروكسين 50 ميكروجرام للغدة الدرقية', scientificName: 'Levothyroxine Sodium 50mcg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Thyroid Hormone', instructions: 'قرص صباحاً على الريق قبل الإفطار بساعة كاملة' },
  { commercialNameEn: 'Eltroxin 100mcg Tab', commercialNameAr: 'ألتروكسين 100 ميكروجرام للغدة الدرقية', scientificName: 'Levothyroxine Sodium 100mcg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Thyroid Hormone', instructions: 'قرص صباحاً على الريق قبل الإفطار بساعة' },
  { commercialNameEn: 'Euthyrox 100mcg Tab', commercialNameAr: 'يوثيروكس 100 ميكروجرام أقراص للغدة', scientificName: 'Levothyroxine Sodium 100mcg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Thyroid Hormone', instructions: 'قرص على الريق مع ماء وفير قبل الأكل بساعة' },

  // Allergy, Respiratory & ENT
  { commercialNameEn: 'Telfast 120mg Tab', commercialNameAr: 'تلفاست 120 مجم أقراص للحساسية والجيوب الأنفية', scientificName: 'Fexofenadine HCl 120mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antihistamine 2nd Gen', instructions: 'قرص واحد مساءً قبل النوم' },
  { commercialNameEn: 'Telfast 180mg Tab', commercialNameAr: 'تلفاست 180 مجم أقراص للحساسية الجلدية والهرش', scientificName: 'Fexofenadine HCl 180mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antihistamine', instructions: 'قرص واحد مساءً' },
  { commercialNameEn: 'Zyrtec 10mg Tab', commercialNameAr: 'زيرتك 10 مجم أقراص للحساسية والرشح', scientificName: 'Cetirizine HCl 10mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antihistamine', instructions: 'قرص مساءً قبل النوم' },
  { commercialNameEn: 'Claritine 10mg Tab', commercialNameAr: 'كلاريتين 10 مجم أقراص للحساسية والعطس', scientificName: 'Loratadine 10mg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Antihistamine', instructions: 'قرص يومياً' },
  { commercialNameEn: 'Ventolin Inhaler 100mcg', commercialNameAr: 'فنتولين بخاخ للصدر وضيق التنفس', scientificName: 'Salbutamol 100mcg/dose', dosageForm: 'inhaler', route: 'Inhalation', drugClass: 'Short-acting Beta-2 Agonist', instructions: 'بختان بالفم عند حدوث أزمة ضيق التنفس' },
  { commercialNameEn: 'Seretide Diskus 250mcg', commercialNameAr: 'سيريتيد ديسكس 250 بخاخ للربو والحساسية', scientificName: 'Salmeterol + Fluticasone Propionate', dosageForm: 'inhaler', route: 'Inhalation', drugClass: 'LABA + Corticosteroid', instructions: 'شفطة بالفم كل 12 ساعة مع المضمضة جيداً بعدها' },
  { commercialNameEn: 'Symbicort Turbuhaler 160/4.5', commercialNameAr: 'سيمبيكورت تربوهيلر بخاخ للصدر', scientificName: 'Budesonide + Formoterol', dosageForm: 'inhaler', route: 'Inhalation', drugClass: 'ICS + LABA', instructions: 'استنشاق بختين كل 12 ساعة ومضمضة الفم' },
  { commercialNameEn: 'Otrivin Adult 0.1% Nasal Drops', commercialNameAr: 'أوترفين نقط للأنف للكبار لاحتقان الأنف', scientificName: 'Xylometazoline HCl 0.1%', dosageForm: 'nasal_drops', route: 'Nasal', drugClass: 'Nasal Decongestant', instructions: 'نقطتان بكل فتحة أنف مرتين يومياً بحد أقصى 5 أيام' },
  { commercialNameEn: 'Otrivin Pediatric 0.05% Drops', commercialNameAr: 'أوترفين نقط للأنف للأطفال', scientificName: 'Xylometazoline HCl 0.05%', dosageForm: 'nasal_drops', route: 'Nasal', drugClass: 'Nasal Decongestant', instructions: 'نقطة واحدة بكل فتحة أنف عند اللزوم بحد أقصى 5 أيام' },

  // Vitamins, Minerals & Neuropathy
  { commercialNameEn: 'Milga Advance Tab', commercialNameAr: 'ميلجا أدفانس أقراص للأعصاب والتهابات المفاصل', scientificName: 'Benfotiamine + Vitamin B6 + Vitamin B12', dosageForm: 'tablet', route: 'Oral', drugClass: 'Vitamin B Complex', instructions: 'قرص مرتين إلى 3 مرات يومياً بعد الأكل' },
  { commercialNameEn: 'Milga Tab', commercialNameAr: 'ميلجا أقراص مقوي للأعصاب', scientificName: 'Benfotiamine 40mg + B6 60mg + B12 250mcg', dosageForm: 'tablet', route: 'Oral', drugClass: 'Vitamin B Complex', instructions: 'قرص بعد الأكل مرتين يومياً' },
  { commercialNameEn: 'Neurobion 3ml Ampoule', commercialNameAr: 'نيوروبيون حقن عضل للأعصاب وفيتامين ب', scientificName: 'Vitamin B1 + B6 + B12', dosageForm: 'injection', route: 'IM', drugClass: 'Vitamin B Complex', instructions: 'حقنة عضل كل 3 أيام' },
  { commercialNameEn: 'Neuroton Tab', commercialNameAr: 'نيوروتون أقراص للأعصاب', scientificName: 'Vitamin B Complex + Folic Acid', dosageForm: 'tablet', route: 'Oral', drugClass: 'Vitamin B Complex', instructions: 'قرص مرتين يومياً بعد الأكل' },
  { commercialNameEn: 'Feroglobin B12 Cap', commercialNameAr: 'فيروجلوبين كبسول لعلاج الأنيميا ونقص الحديد', scientificName: 'Iron + Zinc + Copper + B Complex', dosageForm: 'capsule', route: 'Oral', drugClass: 'Iron Supplement', instructions: 'كبسولة واحدة يومياً بعد الغداء مع كوب عصير برتقال' },
  { commercialNameEn: 'Cal-Mag Tab', commercialNameAr: 'كال ماج أقراص كالسيوم وماغنسيوم وفيتامين د', scientificName: 'Calcium + Magnesium + Vitamin D3', dosageForm: 'tablet', route: 'Oral', drugClass: 'Calcium Supplement', instructions: 'قرص وسط الغداء' },
  { commercialNameEn: 'Osteocare Tab', commercialNameAr: 'أوستيوكير أقراص لصحة العظام والأسنان', scientificName: 'Calcium + Magnesium + Zinc + Vit D3', dosageForm: 'tablet', route: 'Oral', drugClass: 'Bone Mineral', instructions: 'قرص إلى قرصين يومياً بعد الأكل' },
  { commercialNameEn: 'Vitamin D3 10,000 IU Cap', commercialNameAr: 'فيتامين د3 10 آلاف وحدة دولية كبسول', scientificName: 'Cholecalciferol 10,000 IU', dosageForm: 'capsule', route: 'Oral', drugClass: 'Vitamin D', instructions: 'كبسولة أسبوعياً مع وجبة دسمة' },

  // Topicals, Creams & Ointments
  { commercialNameEn: 'Fucidin 2% Cream', commercialNameAr: 'فيوسيدين كريم مضاد حيوي جلدي', scientificName: 'Fusidic Acid 2%', dosageForm: 'cream', route: 'Topical', drugClass: 'Topical Antibiotic', instructions: 'دهان موضعي على المنطقة المصابة 3 مرات يومياً' },
  { commercialNameEn: 'Fucicort Cream', commercialNameAr: 'فيوسيكورت كريم مضاد حيوي مع كورتيزون للالتهاب', scientificName: 'Fusidic Acid + Betamethasone', dosageForm: 'cream', route: 'Topical', drugClass: 'Antibiotic + Corticosteroid', instructions: 'دهان موضعي مرتين يومياً لمدة أسبوع' },
  { commercialNameEn: 'Betaderm 0.1% Cream', commercialNameAr: 'بيتاديرم كريم للالتهابات والحساسية الجلدية', scientificName: 'Betamethasone Valerate 0.1%', dosageForm: 'cream', route: 'Topical', drugClass: 'Topical Corticosteroid', instructions: 'دهان طبقة رقيقة مرتين يومياً' },
  { commercialNameEn: 'Kenacomb Ointment', commercialNameAr: 'كيناكومب مرهم للتسلخات والالتهابات الجلدية الفطرية', scientificName: 'Triamcinolone + Neomycin + Nystatin', dosageForm: 'ointment', route: 'Topical', drugClass: 'Anti-inflammatory / Antifungal', instructions: 'دهان موضعي مرتين يومياً' },
  { commercialNameEn: 'Miconaz Oral Gel', commercialNameAr: 'ميكوناز جل لعلاج فطريات وبقع الفم واللسان', scientificName: 'Miconazole 2%', dosageForm: 'oral_gel', route: 'Oral Topical', drugClass: 'Antifungal', instructions: 'دهان الفم واللسان بعد الأكل 4 مرات يومياً' },
  { commercialNameEn: 'Reparil Gel N 40g', commercialNameAr: 'ريباريل جل للكدمات والتورم والالتواءات', scientificName: 'Aescin + Diethylamine Salicylate', dosageForm: 'gel', route: 'Topical', drugClass: 'Anti-edema / Anti-inflammatory', instructions: 'دهان موضعي وتدليك خفيف 3 مرات يومياً' },
];

/**
 * 🇪🇬 Seed Essential Egyptian Drugs into Server & Local Database
 */
export const seedEssentialEgyptianDrugs = async (): Promise<number> => {
  try {
    // 1. Send to Server SQL Database
    await fetch('/api/drugs/import-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ drugs: ESSENTIAL_EGYPTIAN_DRUGS })
    });

    // 2. Save to local IndexedDB
    try {
      const db = await initDrugDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      for (const drug of ESSENTIAL_EGYPTIAN_DRUGS) {
        tx.store.put(drug);
      }
      await tx.done;
    } catch (e) {
      console.warn("IndexedDB seed warning:", e);
    }

    // 3. Update memory cache
    cachedDrugs = [...ESSENTIAL_EGYPTIAN_DRUGS];
    return ESSENTIAL_EGYPTIAN_DRUGS.length;
  } catch (e) {
    console.error("Failed to seed essential drugs:", e);
    throw e;
  }
};

/**
 * 🗑️ Clear All Drugs from Server & Local Database
 */
export const clearAllDrugs = async (): Promise<void> => {
  try {
    // Server clear
    await fetch('/api/drugs/clear', { method: 'POST' });

    // IndexedDB clear
    const db = await initDrugDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    await tx.store.clear();
    await tx.done;

    // Memory clear
    cachedDrugs = [];
  } catch (e) {
    console.error("Failed to clear drugs:", e);
    throw e;
  }
};

/**
 * 🗑️ Delete a Single Drug by Commercial Name
 */
export const deleteDrug = async (commercialNameEn: string): Promise<void> => {
  const name = commercialNameEn.trim();
  if (!name) return;

  try {
    // 1. Delete from Server
    await fetch('/api/drugs/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name })
    });

    // 2. Delete from IndexedDB
    const db = await initDrugDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    await tx.store.delete(name);
    await tx.done;

    // 3. Update memory cache
    if (cachedDrugs) {
      cachedDrugs = cachedDrugs.filter(d => d.commercialNameEn.toLowerCase() !== name.toLowerCase());
    }
  } catch (e) {
    console.error("Failed to delete drug:", e);
  }
};

/**
 * 📋 Get All Loaded Drugs (In-memory, IndexedDB or Server)
 */
export const getAllLoadedDrugs = async (): Promise<EgyptianDrug[]> => {
  if (cachedDrugs && cachedDrugs.length > 0) {
    return cachedDrugs;
  }

  // Try local IndexedDB
  try {
    const db = await initDrugDB();
    const localDrugs = await db.getAll(STORE_NAME);
    if (localDrugs && localDrugs.length > 0) {
      cachedDrugs = localDrugs;
      return localDrugs;
    }
  } catch (e) {}

  // Fallback to Server
  try {
    const res = await fetch('/api/drugs/all');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        cachedDrugs = data;
        return data;
      }
    }
  } catch (e) {}

  return cachedDrugs || [];
};

/**
 * 💾 Export Drugs to JSON file
 */
export const exportDrugsAsJSON = (drugs: EgyptianDrug[]) => {
  const blob = new Blob([JSON.stringify(drugs, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `medications_database_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
};

/**
 * 💾 Export Drugs to CSV file
 */
export const exportDrugsAsCSV = (drugs: EgyptianDrug[]) => {
  const csv = Papa.unparse(drugs.map(d => ({
    'Trade Name': d.commercialNameEn,
    'Arabic Name': d.commercialNameAr || '',
    'Active Ingredient': d.scientificName || '',
    'Dosage Form': d.dosageForm || '',
    'Route': d.route || '',
    'Category': d.drugClass || '',
    'Manufacturer': d.manufacturer || '',
    'Price EGP': d.price || '',
    'Instructions': d.instructions || ''
  })));

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `medications_database_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

/**
 * 📥 Download Sample Starter Drug CSV Template
 */
export const downloadSampleDrugTemplate = () => {
  const sampleData = [
    { 'Trade Name': 'Panadol Extra Tab', 'Arabic Name': 'بنادول إكسترا أقراص', 'Active Ingredient': 'Paracetamol 500mg + Caffeine 65mg', 'Dosage Form': 'tablet', 'Route': 'Oral', 'Category': 'Analgesic', 'Manufacturer': 'GSK', 'Price EGP': '45', 'Instructions': 'قرص كل 8 ساعات بعد الأكل' },
    { 'Trade Name': 'Augmentin 1g Tab', 'Arabic Name': 'أوجمنتين 1 جم أقراص', 'Active Ingredient': 'Amoxicillin 875mg + Clavulanic Acid 125mg', 'Dosage Form': 'tablet', 'Route': 'Oral', 'Category': 'Antibiotic', 'Manufacturer': 'GSK', 'Price EGP': '99', 'Instructions': 'قرص كل 12 ساعة بعد الأكل لمدة 7 أيام' },
    { 'Trade Name': 'Nexium 40mg Tab', 'Arabic Name': 'نيكسيوم 40 مجم أقراص', 'Active Ingredient': 'Esomeprazole 40mg', 'Dosage Form': 'tablet', 'Route': 'Oral', 'Category': 'PPI', 'Manufacturer': 'AstraZeneca', 'Price EGP': '150', 'Instructions': 'قرص صباحاً قبل الإفطار بنصف ساعة' },
    { 'Trade Name': 'Concor 5mg Tab', 'Arabic Name': 'كونكور 5 مجم أقراص', 'Active Ingredient': 'Bisoprolol Fumarate 5mg', 'Dosage Form': 'tablet', 'Route': 'Oral', 'Category': 'Beta-Blocker', 'Manufacturer': 'Merck', 'Price EGP': '60', 'Instructions': 'قرص صباحاً بعد الإفطار' },
    { 'Trade Name': 'Glucophage 1000mg Tab', 'Arabic Name': 'جلوكوفاج 1000 مجم أقراص', 'Active Ingredient': 'Metformin HCl 1000mg', 'Dosage Form': 'tablet', 'Route': 'Oral', 'Category': 'Antidiabetic', 'Manufacturer': 'Merck', 'Price EGP': '70', 'Instructions': 'قرص مرتين يومياً وسط الوجبات' }
  ];

  const csv = Papa.unparse(sampleData);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sample_drugs_template.csv`;
  a.click();
  URL.revokeObjectURL(url);
};
