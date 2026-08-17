import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  Printer, 
  RotateCcw, 
  Save, 
  Check, 
  Sliders, 
  AlertTriangle, 
  HelpCircle, 
  Sparkles, 
  FileText, 
  Layers, 
  ArrowDown, 
  Activity,
  Maximize2
} from 'lucide-react';
import { 
  PrescriptionCalibrationSettings, 
  getPrescriptionCalibration, 
  savePrescriptionCalibration, 
  resetPrescriptionCalibration, 
  STANDARD_10_MEDICATIONS, 
  calculateMedicationLayout, 
  printPrescriptionWithEngine,
  generatePrescriptionHtml
} from '../utils/prescriptionPrintEngine';
import { PrescriptionItem } from '../types/medical';
import { Patient } from '../types';

interface PrescriptionCalibrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPatient?: Patient | any;
  currentItems?: PrescriptionItem[];
  requestedLabs?: string[];
  requestedScans?: string[];
}

export const PrescriptionCalibrationModal: React.FC<PrescriptionCalibrationModalProps> = ({
  isOpen,
  onClose,
  currentPatient,
  currentItems = [],
  requestedLabs = [],
  requestedScans = []
}) => {
  const [settings, setSettings] = useState<PrescriptionCalibrationSettings>(getPrescriptionCalibration());
  const [testItems, setTestItems] = useState<PrescriptionItem[]>(
    currentItems && currentItems.length > 0 ? currentItems : STANDARD_10_MEDICATIONS
  );
  const [activeTab, setActiveTab] = useState<'layout' | 'header' | 'backside' | 'preview'>('layout');
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [previewScale, setPreviewScale] = useState(1);

  useEffect(() => {
    if (isOpen) {
      setSettings(getPrescriptionCalibration());
      if (currentItems && currentItems.length > 0) {
        setTestItems(currentItems);
      } else {
        setTestItems(STANDARD_10_MEDICATIONS);
      }
    }
  }, [isOpen, currentItems]);

  const mockPatient = useMemo(() => {
    return currentPatient || {
      name: 'أحمد محمود عبد الرحمن',
      age: '45 سنة',
      gender: 'ذكر'
    };
  }, [currentPatient]);

  // Dynamic layout calculation
  const layout = useMemo(() => {
    return calculateMedicationLayout(testItems, settings);
  }, [testItems, settings]);

  if (!isOpen) return null;

  const handleSave = () => {
    savePrescriptionCalibration(settings);
    setShowSuccessToast(true);
    setTimeout(() => {
      setShowSuccessToast(false);
    }, 2500);
  };

  const handleReset = () => {
    if (window.confirm('هل تريد استعادة إعدادات المعايرة الافتراضية القياسية (175×245 مم / Y: 45→220 مم)؟')) {
      const def = resetPrescriptionCalibration();
      setSettings(def);
    }
  };

  const handleLoadStandard10 = () => {
    setTestItems(STANDARD_10_MEDICATIONS);
  };

  const handleTestPrint = (mode: 'all' | 'front' | 'back' = 'all') => {
    printPrescriptionWithEngine({
      patient: mockPatient,
      items: testItems,
      requestedLabs: requestedLabs.length > 0 ? requestedLabs : ['صورة دم كاملة (CBC)', 'وظائف كبد (ALT, AST)', 'سكر تراكمي (HbA1c)'],
      requestedScans: requestedScans.length > 0 ? requestedScans : ['أشعة تلفزيونية على البطن والحوض (Abdominal US)'],
      notes: 'المتابعة بعد أسبوعين مع التحاليل المطلوبة صائماً 8 ساعات.',
      calibration: settings,
      printFrontOnly: mode === 'front',
      printBackOnly: mode === 'back',
      onWarning: (msg) => alert(`⚠️ ${msg}`)
    });
  };

  const isWritingAreaSafe = !layout.isOverflow && layout.lastMedicationBottomY <= settings.footerStartY;
  const usedHeightMm = Math.round(layout.totalHeightMm * 10) / 10;
  const availableHeightMm = settings.footerStartY - settings.medicationStartY; // 175mm
  const remainingHeightMm = Math.round((availableHeightMm - usedHeightMm) * 10) / 10;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto font-sans" dir="rtl">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[96vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-inner">
              <Sliders className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-white">
                  معايرة وهندسة طباعة الروشتة (Prescription Calibration Engine)
                </h2>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-bold px-2 py-0.5 rounded-full border border-emerald-500/30">
                  175 × 245 مم
                </span>
                <span className="text-[10px] bg-indigo-500/20 text-indigo-300 font-bold px-2 py-0.5 rounded-full border border-indigo-500/30">
                  مساحة الكتابة: Y = 45 → 220 مم
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                ضبط أبعاد ومواقع الأدوية بدقة الملليمتر لمنع تداخل النصوص مع الهيدر والفوتر ودعم حتى 10 أدوية على ورقة واحدة.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadStandard10}
              className="bg-indigo-700/80 hover:bg-indigo-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg border border-indigo-500/50 flex items-center gap-1.5 transition"
              title="تحميل قائمة الـ 10 أدوية المحددة في اختبار القبول"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              تحميل الـ 10 أدوية القياسية ({testItems.length})
            </button>

            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Status & Diagnostic Banner */}
        <div className="bg-slate-100 px-5 py-2 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-500">عدد الأدوية الحالية:</span>
              <span className="font-black bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full">{testItems.length} أدوية</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-500">الخط المحسوب:</span>
              <span className="font-bold text-slate-800 font-mono">{layout.effectiveFontSize} pt</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-500">ارتفاع السطر:</span>
              <span className="font-bold text-slate-800 font-mono">{layout.effectiveLineHeight}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-500">المباعدة بين الأدوية:</span>
              <span className="font-bold text-slate-800 font-mono">{layout.effectiveSpacing} mm</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-500">نهاية آخر دواء (Y):</span>
              <span className={`font-black font-mono px-2 py-0.5 rounded ${isWritingAreaSafe ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800 animate-pulse'}`}>
                {Math.round(layout.lastMedicationBottomY * 10) / 10} mm / {settings.footerStartY} mm
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isWritingAreaSafe ? (
              <span className="bg-emerald-50 text-emerald-700 font-bold px-2.5 py-1 rounded-md border border-emerald-200 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                المساحة آمنة ومثالية (متبقي {remainingHeightMm} مم)
              </span>
            ) : (
              <span className="bg-rose-50 text-rose-700 font-bold px-2.5 py-1 rounded-md border border-rose-200 flex items-center gap-1 animate-pulse">
                <AlertTriangle className="w-3.5 h-3.5" />
                تنبيه: تجاوز الفوتر ({Math.abs(remainingHeightMm)} مم زائدة)!
              </span>
            )}
          </div>
        </div>

        {/* Modal Main Body */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          
          {/* Controls Column (Left on RTL, 7 cols) */}
          <div className="lg:col-span-6 p-4 overflow-y-auto border-l border-slate-200 space-y-4 bg-slate-50/50">
            
            {/* Tabs */}
            <div className="flex border-b border-slate-200 bg-white p-1 rounded-xl shadow-3xs gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('layout')}
                className={`flex-1 py-1.5 px-3 text-xs font-black rounded-lg transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'layout' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" /> أبعاد الروشتة والأدوية
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('header')}
                className={`flex-1 py-1.5 px-3 text-xs font-black rounded-lg transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'header' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <FileText className="w-3.5 h-3.5" /> ترويسة المريض (الهيدر)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('backside')}
                className={`flex-1 py-1.5 px-3 text-xs font-black rounded-lg transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'backside' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Layers className="w-3.5 h-3.5" /> ظهر الروشتة (التحاليل)
              </button>
            </div>

            {/* Tab 1: Medication Layout Settings */}
            {activeTab === 'layout' && (
              <div className="space-y-4 bg-white p-4 rounded-xl border border-slate-200 shadow-3xs">
                <div className="border-b border-slate-100 pb-2 flex items-center justify-between">
                  <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-indigo-600" />
                    معايرة منطقة كتابة الأدوية (Medication Writing Area: Y = 45 → 220 mm)
                  </h3>
                  <span className="text-[10px] text-slate-400 font-mono">175mm × 245mm</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* Start Y */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                      <span>بداية منطقة الأدوية (Start Y):</span>
                      <span className="text-indigo-600 font-mono font-bold">{settings.medicationStartY} mm</span>
                    </label>
                    <input
                      type="range"
                      min="35"
                      max="70"
                      step="1"
                      value={settings.medicationStartY}
                      onChange={(e) => setSettings({ ...settings, medicationStartY: Number(e.target.value) })}
                      className="w-full accent-indigo-600"
                    />
                    <span className="text-[10px] text-slate-400">المعيار القياسي: 45 مم (تحت الترويسة)</span>
                  </div>

                  {/* Footer Start Y */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                      <span>حد بداية الفوتر (Footer Start Y):</span>
                      <span className="text-indigo-600 font-mono font-bold">{settings.footerStartY} mm</span>
                    </label>
                    <input
                      type="range"
                      min="200"
                      max="235"
                      step="1"
                      value={settings.footerStartY}
                      onChange={(e) => setSettings({ ...settings, footerStartY: Number(e.target.value) })}
                      className="w-full accent-indigo-600"
                    />
                    <span className="text-[10px] text-slate-400">الحد الأقصى الحرج: 220 مم</span>
                  </div>

                  {/* Start X */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                      <span>الهامش الأيمن (Start X):</span>
                      <span className="text-indigo-600 font-mono font-bold">{settings.medicationStartX} mm</span>
                    </label>
                    <input
                      type="range"
                      min="5"
                      max="30"
                      step="1"
                      value={settings.medicationStartX}
                      onChange={(e) => setSettings({ ...settings, medicationStartX: Number(e.target.value) })}
                      className="w-full accent-indigo-600"
                    />
                  </div>

                  {/* Width */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                      <span>عرض منطقة الأدوية (Width):</span>
                      <span className="text-indigo-600 font-mono font-bold">{settings.medicationWidth} mm</span>
                    </label>
                    <input
                      type="range"
                      min="120"
                      max="165"
                      step="1"
                      value={settings.medicationWidth}
                      onChange={(e) => setSettings({ ...settings, medicationWidth: Number(e.target.value) })}
                      className="w-full accent-indigo-600"
                    />
                  </div>

                  {/* Base Font Size */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                      <span>حجم الخط الأساسي للأدوية:</span>
                      <span className="text-indigo-600 font-mono font-bold">{settings.medicationFontSize} pt</span>
                    </label>
                    <input
                      type="range"
                      min="10"
                      max="16"
                      step="0.5"
                      value={settings.medicationFontSize}
                      onChange={(e) => setSettings({ ...settings, medicationFontSize: Number(e.target.value) })}
                      className="w-full accent-indigo-600"
                    />
                    <span className="text-[10px] text-slate-400">الهدف المفضل: 11 - 12 pt</span>
                  </div>

                  {/* Min Font Size Floor */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                      <span>الحد الأدنى للخط (Min Font Size):</span>
                      <span className="text-indigo-600 font-mono font-bold">{settings.minFontSize} pt</span>
                    </label>
                    <input
                      type="range"
                      min="9"
                      max="12"
                      step="0.5"
                      value={settings.minFontSize}
                      onChange={(e) => setSettings({ ...settings, minFontSize: Number(e.target.value) })}
                      className="w-full accent-indigo-600"
                    />
                    <span className="text-[10px] text-slate-400">ممنوع النزول تحت 10pt تلقائياً</span>
                  </div>

                  {/* Line Height */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                      <span>ارتفاع السطر (Line Height):</span>
                      <span className="text-indigo-600 font-mono font-bold">{settings.medicationLineHeight}</span>
                    </label>
                    <input
                      type="range"
                      min="1.1"
                      max="1.6"
                      step="0.02"
                      value={settings.medicationLineHeight}
                      onChange={(e) => setSettings({ ...settings, medicationLineHeight: Number(e.target.value) })}
                      className="w-full accent-indigo-600"
                    />
                  </div>

                  {/* Spacing */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                      <span>المباعدة بين الأدوية (Spacing):</span>
                      <span className="text-indigo-600 font-mono font-bold">{settings.medicationSpacing} mm</span>
                    </label>
                    <input
                      type="range"
                      min="1"
                      max="8"
                      step="0.2"
                      value={settings.medicationSpacing}
                      onChange={(e) => setSettings({ ...settings, medicationSpacing: Number(e.target.value) })}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                </div>

                {/* Template Type Option */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="block text-xs font-bold text-slate-800">نوع قالب الروشتة:</span>
                    <span className="text-[11px] text-slate-500">هل تطبع على ورق مطبوع مسبقاً به شعار العيادة أم ورق أبيض؟</span>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSettings({ ...settings, templateType: 'pre-printed' })}
                      className={`text-xs px-3 py-1.5 rounded-lg font-bold border transition ${
                        settings.templateType === 'pre-printed'
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      ورق مطبوع مسبقاً (Pre-printed)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettings({ ...settings, templateType: 'blank' })}
                      className={`text-xs px-3 py-1.5 rounded-lg font-bold border transition ${
                        settings.templateType === 'blank'
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      ورق أبيض كامل (Blank)
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Header Coordinates */}
            {activeTab === 'header' && (
              <div className="space-y-4 bg-white p-4 rounded-xl border border-slate-200 shadow-3xs">
                <div className="border-b border-slate-100 pb-2">
                  <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-indigo-600" />
                    إحداثيات ترويسة المريض (Patient Header Coordinates)
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    تحديد مكان طباعة اسم المريض، العمر، والتاريخ بدقة الملليمتر ليتطابق مع الفراغات في الورق المطبوع مسبقاً.
                  </p>
                </div>

                <div className="space-y-3">
                  {/* Patient Name */}
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-black text-slate-800">1. اسم المريض (Patient Name)</span>
                      <span className="text-[10px] font-mono text-slate-500">X: {settings.patientNameX}mm | Y: {settings.patientNameY}mm</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-slate-600">الموقع الأفقي X (mm):</label>
                        <input
                          type="number"
                          value={settings.patientNameX}
                          onChange={(e) => setSettings({ ...settings, patientNameX: Number(e.target.value) })}
                          className="w-full border border-slate-300 rounded p-1 text-xs font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-600">الموقع الرأسي Y (mm):</label>
                        <input
                          type="number"
                          value={settings.patientNameY}
                          onChange={(e) => setSettings({ ...settings, patientNameY: Number(e.target.value) })}
                          className="w-full border border-slate-300 rounded p-1 text-xs font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-600">حجم الخط (pt):</label>
                        <input
                          type="number"
                          value={settings.patientNameFontSize}
                          onChange={(e) => setSettings({ ...settings, patientNameFontSize: Number(e.target.value) })}
                          className="w-full border border-slate-300 rounded p-1 text-xs font-mono font-bold"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Patient Age */}
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-black text-slate-800">2. السن / العمر (Patient Age)</span>
                      <span className="text-[10px] font-mono text-slate-500">X: {settings.patientAgeX}mm | Y: {settings.patientAgeY}mm</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-slate-600">الموقع الأفقي X (mm):</label>
                        <input
                          type="number"
                          value={settings.patientAgeX}
                          onChange={(e) => setSettings({ ...settings, patientAgeX: Number(e.target.value) })}
                          className="w-full border border-slate-300 rounded p-1 text-xs font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-600">الموقع الرأسي Y (mm):</label>
                        <input
                          type="number"
                          value={settings.patientAgeY}
                          onChange={(e) => setSettings({ ...settings, patientAgeY: Number(e.target.value) })}
                          className="w-full border border-slate-300 rounded p-1 text-xs font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-600">حجم الخط (pt):</label>
                        <input
                          type="number"
                          value={settings.patientAgeFontSize}
                          onChange={(e) => setSettings({ ...settings, patientAgeFontSize: Number(e.target.value) })}
                          className="w-full border border-slate-300 rounded p-1 text-xs font-mono font-bold"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Date */}
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-black text-slate-800">3. التاريخ (Date)</span>
                      <span className="text-[10px] font-mono text-slate-500">X: {settings.patientDateX}mm | Y: {settings.patientDateY}mm</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-slate-600">الموقع الأفقي X (mm):</label>
                        <input
                          type="number"
                          value={settings.patientDateX}
                          onChange={(e) => setSettings({ ...settings, patientDateX: Number(e.target.value) })}
                          className="w-full border border-slate-300 rounded p-1 text-xs font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-600">الموقع الرأسي Y (mm):</label>
                        <input
                          type="number"
                          value={settings.patientDateY}
                          onChange={(e) => setSettings({ ...settings, patientDateY: Number(e.target.value) })}
                          className="w-full border border-slate-300 rounded p-1 text-xs font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-600">حجم الخط (pt):</label>
                        <input
                          type="number"
                          value={settings.patientDateFontSize}
                          onChange={(e) => setSettings({ ...settings, patientDateFontSize: Number(e.target.value) })}
                          className="w-full border border-slate-300 rounded p-1 text-xs font-mono font-bold"
                        />
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            )}

            {/* Tab 3: Backside (ظهر الروشتة) */}
            {activeTab === 'backside' && (
              <div className="space-y-4 bg-white p-4 rounded-xl border border-slate-200 shadow-3xs">
                <div className="border-b border-slate-100 pb-2">
                  <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-indigo-600" />
                    طباعة التحاليل والأشعات على ظهر الروشتة (Back-page Investigations)
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    وفقاً للمحددات الطبية، يتم توجيه كافة التحاليل والأشعات المطلوبة لتُطبع على ظهر ورقة الروشتة (صفحة 2 - دوبلكس) ليبقى وجه الروشتة مخصصاً حصرياً للأدوية.
                  </p>
                </div>

                <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={settings.printBackOfPrescription}
                      onChange={(e) => setSettings({ ...settings, printBackOfPrescription: e.target.checked })}
                      className="w-4 h-4 accent-indigo-600 rounded"
                    />
                    <span className="text-xs font-black text-indigo-950">
                      تفعيل طباعة التحاليل والأشعات على ظهر الروشتة تلقائياً
                    </span>
                  </label>
                  <p className="text-[11px] text-indigo-800 pr-6">
                    عند اختيار فحوصات أو تحاليل للمريض، ستخرج كصفحة ثانية مصممة كظهر للروشتة بأبعاد 175×245 مم، وفي حال عدم وجود تحاليل، ستخرج صفحة واحدة فقط.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleTestPrint('front')}
                    className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-600" /> طباعة وجه الروشتة فقط (أدوية)
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTestPrint('back')}
                    className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    <Printer className="w-3.5 h-3.5 text-indigo-600" /> طباعة ظهر الروشتة فقط (تحاليل)
                  </button>
                </div>
              </div>
            )}

            {/* Test Items Manager in Calibration */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                <span className="text-xs font-black text-slate-800 flex items-center gap-1">
                  🧪 قائمة الأدوية في المعاينة ({testItems.length})
                </span>
                <button
                  type="button"
                  onClick={handleLoadStandard10}
                  className="text-[11px] text-indigo-600 hover:text-indigo-800 font-bold underline"
                >
                  استعادة الـ 10 أدوية القياسية
                </button>
              </div>

              <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 text-xs">
                {testItems.map((item, idx) => (
                  <div key={item.id} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800 truncate">
                      {idx + 1}. {item.drugName}
                    </span>
                    <span className="text-[10px] text-slate-500 shrink-0 font-medium">{item.dose}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* Live Visual Ruler & Sheet Simulator (Right on RTL, 5 cols) */}
          <div className="lg:col-span-6 p-4 bg-slate-200/70 flex flex-col items-center justify-center relative overflow-hidden">
            
            <div className="w-full flex items-center justify-between mb-2 text-xs font-bold text-slate-700 px-2">
              <div className="flex items-center gap-2">
                <span>محاكي ورقة الروشتة المادية (Physical Sheet Preview):</span>
                <span className="bg-white text-slate-800 px-2 py-0.5 rounded border border-slate-300 font-mono text-[11px]">
                  175 mm × 245 mm
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewScale(prev => Math.max(0.7, prev - 0.1))}
                  className="w-6 h-6 bg-white rounded border border-slate-300 flex items-center justify-center text-xs font-bold hover:bg-slate-100"
                >
                  -
                </button>
                <span className="text-[10px] font-mono">{Math.round(previewScale * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setPreviewScale(prev => Math.min(1.4, prev + 0.1))}
                  className="w-6 h-6 bg-white rounded border border-slate-300 flex items-center justify-center text-xs font-bold hover:bg-slate-100"
                >
                  +
                </button>
              </div>
            </div>

            {/* Simulated 175mm x 245mm Paper container */}
            <div 
              className="bg-white shadow-xl rounded-xs border border-slate-300 relative overflow-hidden select-none transition-transform duration-100"
              style={{
                width: `${175 * 1.7 * previewScale}px`,
                height: `${245 * 1.7 * previewScale}px`,
                transformOrigin: 'center center'
              }}
            >
              {/* Scale mm-to-px factor */}
              {(() => {
                const mmToPx = 1.7 * previewScale;

                return (
                  <>
                    {/* Header Boundary Indicator (0 to 45mm) */}
                    <div 
                      className="absolute top-0 right-0 left-0 bg-slate-50/90 border-b border-dashed border-slate-300 flex items-center justify-between px-3"
                      style={{ height: `${settings.medicationStartY * mmToPx}px` }}
                    >
                      <span className="text-[9px] font-bold text-slate-400 font-mono">
                        منطقة الترويسة المطبوعة (Y: 0 → {settings.medicationStartY}mm)
                      </span>
                      
                      {/* Patient Name Box Preview */}
                      <div 
                        className="absolute text-slate-800 font-black border border-indigo-300 bg-indigo-50/60 rounded px-1"
                        style={{
                          top: `${settings.patientNameY * mmToPx}px`,
                          right: `${settings.patientNameX * mmToPx}px`,
                          fontSize: `${settings.patientNameFontSize * 0.75 * previewScale}px`
                        }}
                      >
                        {mockPatient.name}
                      </div>

                      {/* Age */}
                      <div 
                        className="absolute text-slate-800 font-bold border border-indigo-300 bg-indigo-50/60 rounded px-1"
                        style={{
                          top: `${settings.patientAgeY * mmToPx}px`,
                          right: `${settings.patientAgeX * mmToPx}px`,
                          fontSize: `${settings.patientAgeFontSize * 0.75 * previewScale}px`
                        }}
                      >
                        {mockPatient.age}
                      </div>

                      {/* Date */}
                      <div 
                        className="absolute text-slate-600 font-mono border border-indigo-300 bg-indigo-50/60 rounded px-1"
                        style={{
                          top: `${settings.patientDateY * mmToPx}px`,
                          right: `${settings.patientDateX * mmToPx}px`,
                          fontSize: `${settings.patientDateFontSize * 0.75 * previewScale}px`
                        }}
                      >
                        {new Date().toLocaleDateString('ar-EG')}
                      </div>
                    </div>

                    {/* Physical Medication Writing Area Boundary Box */}
                    <div
                      className={`absolute border border-dashed rounded-xs ${
                        isWritingAreaSafe ? 'border-emerald-400 bg-emerald-50/10' : 'border-rose-400 bg-rose-50/10'
                      }`}
                      style={{
                        top: `${settings.medicationStartY * mmToPx}px`,
                        right: `${settings.medicationStartX * mmToPx}px`,
                        width: `${settings.medicationWidth * mmToPx}px`,
                        height: `${(settings.footerStartY - settings.medicationStartY) * mmToPx}px`
                      }}
                    >
                      <div className="absolute -top-3.5 right-1 bg-emerald-600 text-white text-[8px] font-bold px-1 rounded">
                        بداية الأدوية (Y: {settings.medicationStartY}mm)
                      </div>

                      {/* Render simulated items */}
                      <div className="p-1 space-y-1 overflow-hidden h-full">
                        {testItems.map((item, idx) => (
                          <div 
                            key={item.id} 
                            className="bg-white/80 border-b border-slate-100 pb-0.5 leading-tight"
                            style={{ 
                              marginBottom: `${layout.effectiveSpacing * mmToPx * 0.6}px`,
                              fontSize: `${layout.effectiveFontSize * 0.75 * previewScale}px` 
                            }}
                          >
                            <div className="font-extrabold text-slate-900 flex items-center justify-between">
                              <span className="truncate">{idx + 1}. {item.drugName}</span>
                            </div>
                            <div className="text-slate-600 text-[80%] font-medium flex items-center justify-between">
                              <span className="truncate">{item.dose}</span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="absolute -bottom-3.5 right-1 bg-rose-600 text-white text-[8px] font-bold px-1 rounded">
                        حد الفوتر (Y: {settings.footerStartY}mm)
                      </div>
                    </div>

                    {/* Footer Area (Y = 220mm to 245mm) */}
                    <div 
                      className="absolute bottom-0 right-0 left-0 bg-slate-100/90 border-t border-dashed border-slate-300 flex items-center justify-center"
                      style={{ height: `${(settings.pageHeight - settings.footerStartY) * mmToPx}px` }}
                    >
                      <span className="text-[9px] font-bold text-slate-400 font-mono">
                        منطقة الفوتر وتوقيع الطبيب المطبوع (Y: {settings.footerStartY} → 245mm)
                      </span>
                    </div>

                    {/* Calculated Last Bottom Line Indicator */}
                    <div 
                      className="absolute right-0 left-0 border-b-2 border-indigo-600 z-10 transition-all"
                      style={{ top: `${layout.lastMedicationBottomY * mmToPx}px` }}
                    >
                      <span className="absolute -top-3 left-1 bg-indigo-600 text-white text-[8px] font-bold px-1 rounded font-mono shadow-xs">
                        نهاية الأدوية: {Math.round(layout.lastMedicationBottomY * 10) / 10}mm
                      </span>
                    </div>

                  </>
                );
              })()}
            </div>

          </div>

        </div>

        {/* Footer Actions */}
        <div className="bg-slate-900 px-5 py-3 border-t border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="text-slate-300 hover:text-white text-xs font-bold px-3 py-2 rounded-lg hover:bg-slate-800 border border-slate-700 flex items-center gap-1.5 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" /> استعادة الافتراضي القياسي
            </button>
          </div>

          <div className="flex items-center gap-2">
            {showSuccessToast && (
              <span className="text-xs font-bold text-emerald-400 bg-emerald-950/80 border border-emerald-500/40 px-3 py-1.5 rounded-lg flex items-center gap-1.5 animate-in fade-in">
                <Check className="w-4 h-4" /> تم حفظ وتطبيق إعدادات المعايرة بنجاح!
              </span>
            )}

            <button
              type="button"
              onClick={() => handleTestPrint('all')}
              className="bg-slate-800 hover:bg-slate-700 text-white text-xs font-black px-4 py-2 rounded-lg border border-slate-700 flex items-center gap-1.5 transition shadow-xs"
            >
              <Printer className="w-4 h-4 text-emerald-400" /> طباعة تجريبية الآن
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black px-5 py-2 rounded-lg flex items-center gap-1.5 transition shadow-sm"
            >
              <Save className="w-4 h-4" /> حفظ الإعدادات
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
