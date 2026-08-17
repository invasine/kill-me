import { PrescriptionItem, MedicalRecord, VisitRecord } from '../types/medical';
import { Patient } from '../types';
import { printHtmlContent } from './printUtils';
import { getDrugForm, getDrugFormIcon } from './medicalUtils';

export interface PrescriptionCalibrationSettings {
  // Page setup
  pageWidth: number;          // mm (default: 175)
  pageHeight: number;         // mm (default: 245)
  
  // Medication area boundary
  medicationStartX: number;   // mm (default: 12)
  medicationStartY: number;   // mm (default: 45) -> Physical writing area starts at Y = 45mm
  medicationWidth: number;    // mm (default: 152)
  footerStartY: number;       // mm (default: 220) -> Absolute bottom boundary at Y = 220mm
  
  // Typography & spacing
  medicationFontSize: number; // pt (default: 11.5)
  minFontSize: number;        // pt (default: 10)
  medicationLineHeight: number; // ratio (default: 1.25)
  medicationSpacing: number;  // mm (default: 2.8)
  medicationIndent: number;   // mm (default: 0)
  
  // Patient header coordinates (for pre-printed forms)
  patientNameX: number;       // mm
  patientNameY: number;       // mm
  patientNameFontSize: number;// pt
  patientAgeX: number;        // mm
  patientAgeY: number;        // mm
  patientAgeFontSize: number; // pt
  patientDateX: number;       // mm
  patientDateY: number;       // mm
  patientDateFontSize: number;// pt

  // Print mode & Back of prescription
  templateType: 'pre-printed' | 'blank'; // pre-printed: only print text; blank: print clinic header & border
  printBackOfPrescription: boolean;      // print requested labs/scans on the back
  printDoctorSignature: boolean;
  clinicTitle?: string;
  doctorName?: string;
}

export const DEFAULT_PRESCRIPTION_CALIBRATION: PrescriptionCalibrationSettings = {
  pageWidth: 175,
  pageHeight: 245,
  
  medicationStartX: 12,
  medicationStartY: 45,       // Physical writing area Y = 45mm
  medicationWidth: 152,
  footerStartY: 220,          // Footer starts at Y = 220mm (Available: 175mm)
  
  medicationFontSize: 11.5,
  minFontSize: 10,            // Floor font size (10pt minimum)
  medicationLineHeight: 1.22,
  medicationSpacing: 2.8,
  medicationIndent: 0,
  
  patientNameX: 18,
  patientNameY: 14,
  patientNameFontSize: 12,
  
  patientAgeX: 135,
  patientAgeY: 14,
  patientAgeFontSize: 11,
  
  patientDateX: 135,
  patientDateY: 22,
  patientDateFontSize: 10,
  
  templateType: 'pre-printed',
  printBackOfPrescription: true,
  printDoctorSignature: false,
  clinicTitle: 'عيادة الطب الشامل والتخصصي',
  doctorName: 'د. استشاري الباطنة والجهاز الهضمي'
};

const STORAGE_KEY = 'clinic_prescription_calibration_v2';

export function getPrescriptionCalibration(): PrescriptionCalibrationSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_PRESCRIPTION_CALIBRATION, ...parsed };
    }
  } catch (e) {
    console.warn('Failed to load prescription calibration:', e);
  }
  return DEFAULT_PRESCRIPTION_CALIBRATION;
}

export function savePrescriptionCalibration(settings: Partial<PrescriptionCalibrationSettings>): PrescriptionCalibrationSettings {
  const current = getPrescriptionCalibration();
  const updated = { ...current, ...settings };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('Failed to save prescription calibration:', e);
  }
  return updated;
}

export function resetPrescriptionCalibration(): PrescriptionCalibrationSettings {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.warn('Failed to reset prescription calibration:', e);
  }
  return DEFAULT_PRESCRIPTION_CALIBRATION;
}

/**
 * Standard 10-Medication Acceptance Test Preset
 */
export const STANDARD_10_MEDICATIONS: PrescriptionItem[] = [
  {
    id: 'rx-std-1',
    drugName: 'Nexium 40 mg tablet',
    dose: '1 tablet before breakfast',
    duration: 'for 30 days',
    instructions: '1 tablet before breakfast for 30 days'
  },
  {
    id: 'rx-std-2',
    drugName: 'Xyloric 100 mg tablet',
    dose: '1 tablet after lunch',
    duration: 'for 30 days',
    instructions: '1 tablet after lunch for 30 days'
  },
  {
    id: 'rx-std-3',
    drugName: 'Spasmomen 40 mg tablet',
    dose: '1 tablet three times daily',
    duration: 'for 14 days',
    instructions: '1 tablet three times daily before meals for 14 days'
  },
  {
    id: 'rx-std-4',
    drugName: 'Motilium 10 mg tablet',
    dose: '1 tablet before meals',
    duration: 'for 14 days',
    instructions: '1 tablet before meals for 14 days'
  },
  {
    id: 'rx-std-5',
    drugName: 'Gaviscon suspension',
    dose: '10 ml after meals and before bedtime',
    duration: 'for 14 days',
    instructions: '10 ml after meals and before bedtime for 14 days'
  },
  {
    id: 'rx-std-6',
    drugName: 'Probiotic capsules',
    dose: '1 capsule once daily',
    duration: 'for 30 days',
    instructions: '1 capsule once daily for 30 days'
  },
  {
    id: 'rx-std-7',
    drugName: 'Vitamin D3 1000 IU',
    dose: '1 capsule once daily',
    duration: 'for 30 days',
    instructions: '1 capsule once daily for 30 days'
  },
  {
    id: 'rx-std-8',
    drugName: 'Lactulose syrup',
    dose: '15 ml once daily',
    duration: 'for 14 days',
    instructions: '15 ml once daily for 14 days'
  },
  {
    id: 'rx-std-9',
    drugName: 'Pantoprazole 40 mg tablet',
    dose: '1 tablet once daily before breakfast',
    duration: 'for 30 days',
    instructions: '1 tablet once daily before breakfast for 30 days'
  },
  {
    id: 'rx-std-10',
    drugName: 'Mebeverine 135 mg tablet',
    dose: '1 tablet three times daily before meals',
    duration: 'for 14 days',
    instructions: '1 tablet three times daily before meals for 14 days'
  }
];

export interface LayoutCalculationResult {
  effectiveFontSize: number;   // pt
  effectiveLineHeight: number; // ratio
  effectiveSpacing: number;    // mm
  totalHeightMm: number;       // mm
  lastMedicationBottomY: number; // mm
  isOverflow: boolean;
  overflowMessage?: string;
  itemHeightsMm: number[];
}

/**
 * Intelligent Dynamic Medication Layout Engine
 * Calculates heights, applies auto-fit cascading rules without scaling the paper or breaking scale 100%.
 */
export function calculateMedicationLayout(
  items: PrescriptionItem[],
  calibration: PrescriptionCalibrationSettings
): LayoutCalculationResult {
  const count = items.length;
  if (count === 0) {
    return {
      effectiveFontSize: calibration.medicationFontSize,
      effectiveLineHeight: calibration.medicationLineHeight,
      effectiveSpacing: calibration.medicationSpacing,
      totalHeightMm: 0,
      lastMedicationBottomY: calibration.medicationStartY,
      isOverflow: false,
      itemHeightsMm: []
    };
  }

  const availableHeightMm = calibration.footerStartY - calibration.medicationStartY; // 220 - 45 = 175mm
  const targetFontSize = calibration.medicationFontSize;
  const minFont = calibration.minFontSize || 10;
  
  // Starting parameters
  let fontSize = targetFontSize;
  let lineHeight = calibration.medicationLineHeight;
  let spacing = calibration.medicationSpacing;

  // Helper to compute mm height from font pt and lines
  const ptToMm = 0.352778;

  function estimateItemHeight(item: PrescriptionItem, fSize: number, lHeight: number): number {
    // Determine line count based on text length and width
    // Average character width at fontSize pt ~ 0.55 * fontSize * ptToMm
    const charWidthMm = fSize * ptToMm * 0.52;
    const maxCharsPerLine = Math.max(25, Math.floor(calibration.medicationWidth / charWidthMm));

    // Line 1: Drug Name + Form Icon + Numbering
    const titleText = `${item.drugName}`;
    const titleLines = Math.max(1, Math.ceil(titleText.length / maxCharsPerLine));

    // Line 2: Dose + Duration + Timing
    const doseText = [item.dose, item.duration].filter(Boolean).join(' - ');
    const doseLines = doseText ? Math.max(1, Math.ceil(doseText.length / (maxCharsPerLine * 0.95))) : 0;

    // Line 3: Extra Instructions (only if distinct from dose)
    let instLines = 0;
    if (item.instructions && item.instructions.trim() !== doseText.trim() && item.instructions.trim() !== item.dose?.trim()) {
      instLines = Math.max(1, Math.ceil(item.instructions.length / (maxCharsPerLine * 0.95)));
    }

    const totalLines = titleLines + (doseLines > 0 ? doseLines : 1) + (instLines > 0 ? instLines : 0);
    // Height per line in mm = fontSize * ptToMm * lineHeight
    const singleLineHeightMm = fSize * ptToMm * lHeight;
    // Base padding for item
    const itemPaddingMm = 1.2;
    return (totalLines * singleLineHeightMm) + itemPaddingMm;
  }

  function computeTotal(fSize: number, lHeight: number, sp: number) {
    const heights = items.map(item => estimateItemHeight(item, fSize, lHeight));
    const total = heights.reduce((sum, h) => sum + h, 0) + (Math.max(0, count - 1) * sp);
    return { heights, total };
  }

  // 1. Initial calculation
  let result = computeTotal(fontSize, lineHeight, spacing);

  // 2. Cascade Auto-fit step 1: Reduce spacing between medications first
  if (result.total > availableHeightMm && spacing > 1.4) {
    const stepDownSpacing = Math.max(1.4, spacing - (count >= 8 ? 1.4 : 0.8));
    spacing = stepDownSpacing;
    result = computeTotal(fontSize, lineHeight, spacing);
  }

  // 3. Cascade Auto-fit step 2: Reduce line-height if still exceeding
  if (result.total > availableHeightMm && lineHeight > 1.15) {
    lineHeight = Math.max(1.15, lineHeight - 0.08);
    result = computeTotal(fontSize, lineHeight, spacing);
  }

  // 4. Cascade Auto-fit step 3: Reduce font size only if necessary (down to minFontSize)
  if (result.total > availableHeightMm && fontSize > minFont) {
    const neededRatio = availableHeightMm / result.total;
    const proposedFont = Math.max(minFont, Math.floor((fontSize * neededRatio) * 10) / 10);
    fontSize = proposedFont;
    result = computeTotal(fontSize, lineHeight, spacing);
  }

  // 5. Final verification & Footer boundary check
  const lastMedicationBottomY = calibration.medicationStartY + result.total;
  const isOverflow = lastMedicationBottomY > (calibration.footerStartY + 1); // 1mm grace tolerance

  return {
    effectiveFontSize: fontSize,
    effectiveLineHeight: lineHeight,
    effectiveSpacing: spacing,
    totalHeightMm: result.total,
    lastMedicationBottomY,
    isOverflow,
    overflowMessage: isOverflow ? 'الروشتة تحتوي على بيانات أكثر من المساحة المتاحة.' : undefined,
    itemHeightsMm: result.heights
  };
}

/**
 * Generate Complete HTML for Printing with Scale 100% and 175mm x 245mm paper
 */
export function generatePrescriptionHtml(options: {
  patient?: Patient | any;
  items: PrescriptionItem[];
  requestedLabs?: string[];
  requestedScans?: string[];
  notes?: string;
  diagnoses?: string[];
  calibration?: PrescriptionCalibrationSettings;
  printBackOnly?: boolean;
  printFrontOnly?: boolean;
}): { html: string; layout: LayoutCalculationResult } {
  const calibration = options.calibration || getPrescriptionCalibration();
  const items = options.items || [];
  const requestedLabs = options.requestedLabs || [];
  const requestedScans = options.requestedScans || [];
  const hasBackContent = (requestedLabs.length > 0 || requestedScans.length > 0 || options.notes);

  const layout = calculateMedicationLayout(items, calibration);

  const patientName = options.patient?.name || '';
  const patientAge = options.patient?.age ? `${options.patient.age} ${isNaN(Number(options.patient.age)) ? '' : 'سنة'}` : '';
  const currentDateStr = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit' });

  // Render front page medication items
  const sortedItems = [...items].sort((a, b) => {
    if (a.isChronic && !b.isChronic) return -1;
    if (!a.isChronic && b.isChronic) return 1;
    return 0;
  });

  const medicationItemsHtml = sortedItems.map((item, idx) => {
    const form = getDrugForm(item.drugName);
    const formIcon = getDrugFormIcon(form);
    
    // Check if instructions are identical to dose to prevent redundancy
    const hasDistinctInstructions = item.instructions && 
      item.instructions.trim() !== item.dose?.trim() && 
      item.instructions.trim() !== `${item.dose} ${item.duration}`.trim();

    return `
      <div class="rx-item" style="margin-bottom: ${layout.effectiveSpacing}mm; line-height: ${layout.effectiveLineHeight};">
        <div class="rx-drug-title" style="font-size: ${layout.effectiveFontSize}pt; font-weight: 800; direction: ltr; text-align: left;">
          <span class="rx-num" style="font-size: ${layout.effectiveFontSize - 0.5}pt; color: #1e293b; margin-right: 2px;">${idx + 1}.</span>
          <span class="rx-icon" style="font-size: ${layout.effectiveFontSize - 0.5}pt; margin-right: 3px;">${formIcon}</span>
          <span class="rx-name" style="font-family: 'Segoe UI', Tahoma, Arial, sans-serif; font-weight: 900; letter-spacing: -0.2px;">${item.drugName}</span>
          ${item.isChronic ? `<span class="rx-chronic" style="font-size: 8.5pt; font-weight: bold; background: #e0f2fe; color: #0369a1; padding: 1px 5px; border-radius: 4px; margin-left: 6px; font-family: 'Cairo', sans-serif;">مزمن</span>` : ''}
        </div>
        
        <div class="rx-drug-dose" style="font-size: ${layout.effectiveFontSize - 0.5}pt; font-weight: 700; color: #0f172a; direction: rtl; text-align: right; margin-top: 1px; padding-right: 8px;">
          <span>${item.dose || ''}</span>
          ${item.duration ? `<span style="color: #475569; margin: 0 4px;">-</span><span style="color: #334155;">${item.duration}</span>` : ''}
        </div>

        ${hasDistinctInstructions ? `
          <div class="rx-drug-inst" style="font-size: ${layout.effectiveFontSize - 1.8}pt; font-weight: 600; color: #334155; font-style: italic; direction: rtl; text-align: right; margin-top: 1px; padding-right: 12px;">
            <span style="color: #64748b;">تعليمات:</span> ${item.instructions}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');

  // Patient Info Header snippet
  const patientHeaderHtml = `
    <!-- Patient Info Coordinates (Fixed in Calibration) -->
    <div class="patient-name-box" style="position: absolute; top: ${calibration.patientNameY}mm; right: ${calibration.patientNameX}mm; font-size: ${calibration.patientNameFontSize}pt; font-weight: 900; color: #0f172a; direction: rtl;">
      <span style="font-family: 'Cairo', sans-serif;">${patientName}</span>
    </div>
    
    <div class="patient-age-box" style="position: absolute; top: ${calibration.patientAgeY}mm; right: ${calibration.patientAgeX}mm; font-size: ${calibration.patientAgeFontSize}pt; font-weight: 800; color: #1e293b; direction: rtl;">
      <span>${patientAge}</span>
    </div>
    
    <div class="patient-date-box" style="position: absolute; top: ${calibration.patientDateY}mm; right: ${calibration.patientDateX}mm; font-size: ${calibration.patientDateFontSize}pt; font-weight: 700; color: #334155; direction: ltr; font-family: monospace;">
      <span>${currentDateStr}</span>
    </div>
  `;

  // Blank template decor if user selects blank template
  const blankTemplateHeaderHtml = calibration.templateType === 'blank' ? `
    <div style="position: absolute; top: 8mm; right: 12mm; left: 12mm; text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 4mm;">
      <h1 style="margin: 0; font-size: 15pt; font-weight: 900; color: #0f172a;">${calibration.clinicTitle || 'عيادة الطب الشامل والتخصصي'}</h1>
      <p style="margin: 2px 0 0 0; font-size: 9pt; color: #475569; font-weight: bold;">روشتة وصفة طبية (Prescription Sheet)</p>
    </div>
  ` : '';

  // Blank template footer if user selects blank template
  const blankTemplateFooterHtml = calibration.templateType === 'blank' ? `
    <div style="position: absolute; top: ${calibration.footerStartY + 2}mm; right: 12mm; left: 12mm; border-top: 1.5px solid #cbd5e1; padding-top: 2mm; display: flex; justify-content: space-between; font-size: 8.5pt; color: #475569; font-weight: bold;">
      <div>العنوان والمواعيد: عيادة تخصصية معتمدة</div>
      <div>توقيع الطبيب المعالج: ......................</div>
    </div>
  ` : '';

  // Front Page HTML
  const frontPageHtml = `
    <div class="prescription-front-page" style="width: ${calibration.pageWidth}mm; height: ${calibration.pageHeight}mm; position: relative; box-sizing: border-box; overflow: hidden; background: white; page-break-after: ${hasBackContent && calibration.printBackOfPrescription && !options.printFrontOnly ? 'always' : 'avoid'};">
      ${blankTemplateHeaderHtml}
      ${patientHeaderHtml}
      
      <!-- Physical Medication Writing Area: strictly between Y = ${calibration.medicationStartY}mm and Y = ${calibration.footerStartY}mm -->
      <div class="medication-writing-area" style="position: absolute; top: ${calibration.medicationStartY}mm; right: ${calibration.medicationStartX}mm; width: ${calibration.medicationWidth}mm; max-height: ${calibration.footerStartY - calibration.medicationStartY}mm; overflow: hidden; padding-right: ${calibration.medicationIndent}mm; box-sizing: border-box;">
        ${items.length > 0 ? medicationItemsHtml : '<div style="text-align: center; color: #94a3b8; font-size: 12pt; margin-top: 20mm; font-weight: bold;">لا توجد أدوية مسجلة</div>'}
      </div>

      ${blankTemplateFooterHtml}
    </div>
  `;

  // Back of Prescription (ظهر الروشتة) HTML
  const backPageHtml = (hasBackContent && calibration.printBackOfPrescription && !options.printFrontOnly) ? `
    <div class="prescription-back-page" style="width: ${calibration.pageWidth}mm; height: ${calibration.pageHeight}mm; position: relative; box-sizing: border-box; overflow: hidden; background: white; page-break-before: always; padding: 16mm 14mm;">
      
      <!-- Back Page Header -->
      <div style="border-bottom: 2.5px solid #1e293b; padding-bottom: 4mm; margin-bottom: 6mm; display: flex; justify-content: space-between; align-items: flex-end;">
        <div>
          <h2 style="margin: 0; font-size: 14pt; font-weight: 900; color: #0f172a; font-family: 'Cairo', sans-serif;">
            ظهر الروشتة - الفحوصات والتحاليل والأشعات المطلوبة
          </h2>
          <p style="margin: 2px 0 0 0; font-size: 9.5pt; color: #64748b; font-weight: bold;">
            Required Investigations & Diagnostic Tests
          </p>
        </div>
        <div style="text-align: left; font-size: 9.5pt; color: #334155; font-weight: 700;">
          <div>المريض: <strong style="color: #0f172a;">${patientName}</strong></div>
          <div>التاريخ: <span style="font-family: monospace;">${currentDateStr}</span></div>
        </div>
      </div>

      <!-- Labs Section -->
      ${requestedLabs.length > 0 ? `
        <div style="margin-bottom: 6mm; background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 4mm 5mm;">
          <div style="font-size: 11.5pt; font-weight: 900; color: #0369a1; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 2mm; margin-bottom: 3mm; display: flex; align-items: center; gap: 6px;">
            <span>🧪</span> التحاليل المخبرية المطلوبة (Required Lab Tests) [${requestedLabs.length}]:
          </div>
          <ol style="margin: 0; padding-right: 20px; font-size: 10.5pt; font-weight: 800; color: #0f172a; line-height: 1.6;">
            ${requestedLabs.map(lab => `<li style="margin-bottom: 2mm;">${lab}</li>`).join('')}
          </ol>
        </div>
      ` : ''}

      <!-- Scans Section -->
      ${requestedScans.length > 0 ? `
        <div style="margin-bottom: 6mm; background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 4mm 5mm;">
          <div style="font-size: 11.5pt; font-weight: 900; color: #7c2d12; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 2mm; margin-bottom: 3mm; display: flex; align-items: center; gap: 6px;">
            <span>🩻</span> الفحوصات والأشعات المطلوبة (Radiology & Scans) [${requestedScans.length}]:
          </div>
          <ol style="margin: 0; padding-right: 20px; font-size: 10.5pt; font-weight: 800; color: #0f172a; line-height: 1.6;">
            ${requestedScans.map(scan => `<li style="margin-bottom: 2mm;">${scan}</li>`).join('')}
          </ol>
        </div>
      ` : ''}

      <!-- Notes or Clinical Instructions if any -->
      ${options.notes ? `
        <div style="margin-bottom: 6mm; background: #fffbeb; border: 1.5px solid #fef3c7; border-radius: 8px; padding: 3.5mm 4.5mm;">
          <div style="font-size: 10pt; font-weight: 900; color: #92400e; margin-bottom: 1.5mm;">
            📝 تعليمات وملاحظات طبية خاصة:
          </div>
          <div style="font-size: 9.5pt; font-weight: 700; color: #78350f; white-space: pre-wrap; line-height: 1.5;">
            ${options.notes}
          </div>
        </div>
      ` : ''}

      <!-- Back Footer -->
      <div style="position: absolute; bottom: 12mm; right: 14mm; left: 14mm; border-top: 1.5px dashed #94a3b8; padding-top: 3mm; display: flex; justify-content: space-between; font-size: 8.5pt; color: #64748b; font-weight: bold;">
        <span>يرجى إحضار نتائج الفحوصات والتحاليل في موعد الاستشارة القادمة</span>
        <span>ختم وتوقيع العيادة: ....................</span>
      </div>

    </div>
  ` : '';

  const fullHtml = `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
      
      @page {
        size: ${calibration.pageWidth}mm ${calibration.pageHeight}mm;
        margin: 0mm !important;
      }
      
      * {
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      
      body {
        margin: 0 !important;
        padding: 0 !important;
        background: white;
        color: #000;
        font-family: 'Cairo', sans-serif;
      }
      
      .rx-item {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      
      @media print {
        html, body {
          width: ${calibration.pageWidth}mm;
          height: ${calibration.pageHeight}mm;
          margin: 0 !important;
          padding: 0 !important;
        }
        .prescription-front-page {
          page-break-after: ${hasBackContent && calibration.printBackOfPrescription && !options.printFrontOnly ? 'always' : 'avoid'};
          page-break-inside: avoid;
        }
        .prescription-back-page {
          page-break-before: always;
          page-break-inside: avoid;
        }
      }
    </style>

    ${options.printBackOnly ? backPageHtml : (frontPageHtml + (options.printFrontOnly ? '' : backPageHtml))}
  `;

  return { html: fullHtml, layout };
}

/**
 * Print Prescription with Complete Error Handling & Footer Protection
 */
export function printPrescriptionWithEngine(options: {
  patient?: Patient | any;
  items: PrescriptionItem[];
  requestedLabs?: string[];
  requestedScans?: string[];
  notes?: string;
  diagnoses?: string[];
  calibration?: PrescriptionCalibrationSettings;
  printBackOnly?: boolean;
  printFrontOnly?: boolean;
  onWarning?: (msg: string) => void;
}): boolean {
  const { html, layout } = generatePrescriptionHtml(options);

  if (layout.isOverflow) {
    const warningText = layout.overflowMessage || 'الروشتة تحتوي على بيانات أكثر من المساحة المتاحة.';
    if (options.onWarning) {
      options.onWarning(warningText);
    } else {
      alert(`⚠️ تنبيه طباعة الروشتة:\n\n${warningText}\n\nيرجى تقليل عدد الأدوية أو معايرة حجم الخط والمباعدة من إعدادات المعايرة.`);
    }
    // As specified in footer protection rules: if lastMedicationBottomY > 220mm, do not print directly without user adjustment
    return false;
  }

  printHtmlContent(html);
  return true;
}
