import React, { useState, useEffect, useRef, useMemo, forwardRef, useImperativeHandle } from 'react';
import { 
  searchDrugs, 
  getDrugDosages, 
  recordDrugUsage, 
  recordDrugDosage, 
  saveCustomDrug, 
  parseDoseShortcode, 
  DosageForm, 
  DOSAGE_FORM_LABELS,
  getPopularInstructions,
  recordInstruction,
  getPopularDurations,
  recordDuration,
  importDrugsFromFile,
  seedEssentialEgyptianDrugs,
  getSqlDrugCount,
  downloadSampleDrugTemplate,
  getAllLoadedDrugs
} from '../services/drugDb';
import { PrescriptionItem, EgyptianDrug } from '../types/medical';
import { Pill, Plus, X, Edit, Printer, Clock, CheckCircle, Sparkles, HelpCircle, Sliders, AlertTriangle, Check, Upload, FileUp, Download, RefreshCw } from 'lucide-react';
import { PrescriptionCalibrationModal } from './PrescriptionCalibrationModal';
import { STANDARD_10_MEDICATIONS, calculateMedicationLayout, getPrescriptionCalibration } from '../utils/prescriptionPrintEngine';

interface PrescriptionBuilderProps {
  items: PrescriptionItem[];
  onChange: (items: PrescriptionItem[]) => void;
  onPrint?: () => void;
  patient?: any;
  hideAddedItems?: boolean;
}

export interface PrescriptionBuilderRef {
  editItem: (item: PrescriptionItem) => void;
}
export const PrescriptionBuilder = forwardRef<PrescriptionBuilderRef, PrescriptionBuilderProps>(({ items, onChange, onPrint, patient, hideAddedItems }, ref) => {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<EgyptianDrug[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  
  const [selectedDrug, setSelectedDrug] = useState<string>('');
  const [selectedForm, setSelectedForm] = useState<DosageForm>('tablet');
  const [doseInput, setDoseInput] = useState('');
  const [duration, setDuration] = useState('');
  const [instructions, setInstructions] = useState('');
  
  const [popularDoses, setPopularDoses] = useState<string[]>([]);
  const [popularInstructions, setPopularInstructions] = useState<string[]>([]);
  const [popularDurations, setPopularDurations] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isChronic, setIsChronic] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [isCalibrationOpen, setIsCalibrationOpen] = useState(false);
  
  // Drug DB quick manager states
  const [isDrugDbModalOpen, setIsDrugDbModalOpen] = useState(false);
  const [dbDrugCount, setDbDrugCount] = useState<number>(0);
  const [isImportingFromBuilder, setIsImportingFromBuilder] = useState(false);
  const [builderImportProgress, setBuilderImportProgress] = useState<{ done: number; total: number } | null>(null);
  const [builderActionMsg, setBuilderActionMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const builderFileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshBuilderDrugCount = async () => {
    try {
      const all = await getAllLoadedDrugs();
      const sqlRes = await getSqlDrugCount();
      setDbDrugCount(Math.max(all.length, sqlRes.count));
    } catch (e) {
      console.warn(e);
    }
  };

  useEffect(() => {
    refreshBuilderDrugCount();
  }, []);

  const handleBuilderFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImportingFromBuilder(true);
    setBuilderImportProgress({ done: 0, total: 100 });
    setBuilderActionMsg({ text: `جاري استيراد ملف الأدوية (${file.name})...`, type: 'info' });

    try {
      const count = await importDrugsFromFile(file, (done, total) => {
        setBuilderImportProgress({ done, total });
      });
      setBuilderActionMsg({ text: `تم استيراد ${count.toLocaleString()} دواء بنجاح إلى قاعدة الروشتة والسيرفر!`, type: 'success' });
      await refreshBuilderDrugCount();
    } catch (err: any) {
      setBuilderActionMsg({ text: `خطأ: ${err?.message}`, type: 'error' });
    } finally {
      setIsImportingFromBuilder(false);
      setBuilderImportProgress(null);
      if (builderFileInputRef.current) builderFileInputRef.current.value = '';
    }
  };

  const handleBuilderSeed = async () => {
    try {
      setIsImportingFromBuilder(true);
      const count = await seedEssentialEgyptianDrugs();
      setBuilderActionMsg({ text: `تم تحميل ${count} دواء مصري أساسي بنجاح!`, type: 'success' });
      await refreshBuilderDrugCount();
    } catch (err: any) {
      setBuilderActionMsg({ text: `خطأ: ${err?.message}`, type: 'error' });
    } finally {
      setIsImportingFromBuilder(false);
    }
  };

  const wrapperRef = useRef<HTMLDivElement>(null);

  const layoutCheck = useMemo(() => {
    return calculateMedicationLayout(items, getPrescriptionCalibration());
  }, [items]);

  useImperativeHandle(ref, () => ({
    editItem: (item) => {
      handleEdit(item);
      // Scroll to the builder
      if (wrapperRef.current) {
        wrapperRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }));


  // Auto-detect dosage form from drug name/route
  const autoDetectForm = (drug: EgyptianDrug): DosageForm => {
    const name = (drug.commercialNameEn + ' ' + (drug.route || '') + ' ' + (drug.dosageForm || '')).toLowerCase();
    if (name.includes('syrup') || name.includes('suspension') || name.includes('شرب')) return 'syrup';
    if (name.includes('cap') || name.includes('كبسول')) return 'cap';
    if (name.includes('amp') || name.includes('vial') || name.includes('inj') || name.includes('حقن')) return 'inj';
    if (name.includes('supp') || name.includes('لبوس')) return 'supp';
    if (name.includes('eye') || name.includes('ear') || name.includes('قطرة عين') || name.includes('drops')) return 'eye_drops';
    if (name.includes('cream') || name.includes('ointment') || name.includes('gel') || name.includes('دهان')) return 'topical';
    if (name.includes('sachet') || name.includes('فوار') || name.includes('أكياس')) return 'sachet';
    if (name.includes('inhaler') || name.includes('spray') || name.includes('بخاخ')) return 'inhaler';
    return 'tablet';
  };

  useEffect(() => {
    const fetchDrugs = async () => {
      if (query.trim().length > 0) {
        const results = await searchDrugs(query);
        setSearchResults(results);
        setShowDropdown(true);
      } else {
        setSearchResults([]);
        setShowDropdown(false);
      }
    };
    
    const timeoutId = setTimeout(fetchDrugs, 150);
    return () => clearTimeout(timeoutId);
  }, [query]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setPopularInstructions(getPopularInstructions());
    setPopularDurations(getPopularDurations());
  }, []);

  useEffect(() => {
    if (selectedDrug) {
      setPopularDoses(getDrugDosages(selectedDrug));
    } else {
      setPopularDoses([]);
    }
  }, [selectedDrug]);

  const handleSelectDrug = (drug: EgyptianDrug) => {
    const name = drug.commercialNameEn;
    setSelectedDrug(name);
    setQuery(name);
    setSelectedForm(autoDetectForm(drug));
    setShowDropdown(false);
    recordDrugUsage(name);
  };

  // Live translated dose output using shortcode parser
  const parsedDose = useMemo(() => {
    return parseDoseShortcode(doseInput, selectedForm);
  }, [doseInput, selectedForm]);

  const handleAddOrUpdate = async () => {
    if (!selectedDrug.trim()) return;
    
    const drugName = selectedDrug.trim();
    
    // Auto save custom drug if not present in search results
    if (query.trim() && !searchResults.some(d => d.commercialNameEn.toLowerCase() === query.trim().toLowerCase())) {
        await saveCustomDrug(query.trim());
    }

    const finalDoseText = parsedDose || doseInput.trim();

    if (finalDoseText) {
      recordDrugDosage(drugName, doseInput.trim());
    }
    if (duration.trim()) {
      recordDuration(duration.trim());
      setPopularDurations(getPopularDurations());
    }
    if (instructions.trim()) {
      recordInstruction(instructions.trim());
      setPopularInstructions(getPopularInstructions());
    }

    if (editingId) {
      onChange(items.map(i => i.id === editingId ? {
        ...i,
        drugName,
        dose: finalDoseText,
        duration,
        instructions,
        isChronic
      } : i));
      setEditingId(null);
    } else {
      const newItem: PrescriptionItem = {
        id: `RX-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        drugName,
        dose: finalDoseText,
        duration,
        instructions,
        isChronic
      };
      onChange([...items, newItem]);
    }
    
    // Reset form fields
    setQuery('');
    setSelectedDrug('');
    setDoseInput('');
    setDuration('');
    setInstructions('');
    setShowDropdown(false);
  };

  const handleEdit = (item: PrescriptionItem) => {
    setEditingId(item.id);
    setSelectedDrug(item.drugName);
    setQuery(item.drugName);
    setDoseInput(item.dose);
    setDuration(item.duration || '');
    setInstructions(item.instructions || '');
    setIsChronic(item.isChronic || false);
  };

  const handleDelete = (id: string) => {
    onChange(items.filter(i => i.id !== id));
  };

  const shortcodePresets = ['1 12 5', '1 8 7', '5 8 7', '1 24 10', '1 8 0', '2 12 3'];

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 font-sans text-right space-y-4">
      {patient && (
        <div className="mb-4 bg-slate-50 rounded-xl border border-slate-200 overflow-hidden">
          <button 
            type="button" 
            onClick={() => setShowHistory(!showHistory)}
            className="w-full px-4 py-3 flex items-center justify-between text-slate-700 hover:bg-slate-100 transition"
          >
            <div className="flex items-center gap-2 font-bold text-xs">
              <Clock className="w-4 h-4 text-indigo-500" />
              التاريخ الدوائي والروشتات السابقة
            </div>
            <span className="text-xs font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
              {patient.visits ? patient.visits.filter((v: any) => v.prescriptions && v.prescriptions.length > 0).length : 0} روشتات سابقة
            </span>
          </button>
          
          {showHistory && (
            <div className="p-4 border-t border-slate-200 bg-white max-h-60 overflow-y-auto custom-scrollbar space-y-4">
              {(!patient.visits || patient.visits.length === 0 || patient.visits.filter((v: any) => v.prescriptions && v.prescriptions.length > 0).length === 0) ? <div className="text-center text-slate-500 text-xs py-4 font-bold">لا يوجد تاريخ دوائي أو روشتات سابقة لهذا المريض</div> : patient.visits
                .filter((v: any) => v.prescriptions && v.prescriptions.length > 0)
                .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime())
                .map((visit: any, vIdx: number) => {
                  const rx = visit.prescriptions[0];
                  return (
                    <div key={vIdx} className="border border-slate-100 rounded-lg p-3 bg-slate-50/50">
                      <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-100">
                        <div className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                          زيارة يوم: {new Date(visit.date).toLocaleDateString('ar-EG')}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            // Copy full prescription
                            const newItems = rx.items.map((i: any) => ({
                              ...i,
                              id: `RX-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`
                            }));
                            onChange([...items, ...newItems]);
                          }}
                          className="text-[10px] bg-indigo-100 hover:bg-indigo-200 text-indigo-700 font-bold px-2 py-1 rounded transition flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> نسخ الروشتة كاملة
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {rx.items.map((item: any, iIdx: number) => (
                          <div key={iIdx} className="flex items-center justify-between group">
                            <div className="text-xs">
                              <span className="font-bold text-slate-800">{item.drugName}</span>
                              <span className="text-slate-500 mr-2 text-[10px]">{item.dose}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                // Copy single item
                                onChange([...items, {
                                  ...item,
                                  id: `RX-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`
                                }]);
                              }}
                              className="opacity-0 group-hover:opacity-100 text-[10px] text-indigo-600 hover:text-indigo-800 font-bold bg-indigo-50 px-2 py-0.5 rounded transition"
                            >
                              نسخ الدواء 🔄
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
              })}
            </div>
          )}
        </div>
      )}
  
      <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-black text-indigo-950 flex items-center gap-2">
            <Pill className="w-4 h-4 text-indigo-600" />
            الروشتة الذكية وقاعدة الأدوية (Smart Prescription System)
          </h3>
          <span className="text-[11px] bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded-full border border-indigo-100">
            تدعم حتى 10 أدوية على ورقة واحدة (175×245 مم)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              refreshBuilderDrugCount();
              setIsDrugDbModalOpen(true);
            }}
            className="text-[11px] bg-rose-50 hover:bg-rose-100 text-rose-800 font-bold px-2.5 py-1 rounded-lg border border-rose-200 transition flex items-center gap-1.5 shadow-xs"
            title="إدارة واستيراد قاعدة بيانات الأدوية للروشتة"
          >
            <Pill className="w-3.5 h-3.5 text-rose-600" />
            <span>قاعدة الأدوية ({dbDrugCount.toLocaleString()})</span>
          </button>

          <button
            type="button"
            onClick={() => onChange(STANDARD_10_MEDICATIONS)}
            className="text-[11px] bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold px-2.5 py-1 rounded-lg border border-amber-200 transition flex items-center gap-1"
            title="تحميل حالة اختبار الـ 10 أدوية القياسية"
          >
            <Sparkles className="w-3 h-3 text-amber-600" /> تحميل 10 أدوية (اختبار قياسي)
          </button>

          <button
            type="button"
            onClick={() => setIsCalibrationOpen(true)}
            className="text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-2.5 py-1 rounded-lg border border-slate-300 transition flex items-center gap-1"
            title="معايرة أبعاد وهوامش الطباعة وحد الفوتر (Y = 45 → 220 مم)"
          >
            <Sliders className="w-3 h-3 text-indigo-600" /> معايرة الطباعة
          </button>
        </div>
      </div>

      {/* Prescription Entry Form */}
      <div className="space-y-3 bg-slate-50/60 p-3.5 rounded-xl border border-slate-200/80">
        
        {/* Drug Name with Autocomplete */}
        <div className="relative" ref={wrapperRef}>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-bold text-slate-700">اسم الدواء (Drug Name) <span className="text-rose-500">*</span></label>
            <label className="flex items-center gap-1.5 cursor-pointer select-none group">
              <div className={`w-4 h-4 rounded border flex items-center justify-center transition ${isChronic ? 'bg-blue-500 border-blue-500 text-white' : 'border-slate-300 bg-white group-hover:border-blue-400'}`}>
                {isChronic && <CheckCircle className="w-3 h-3" />}
              </div>
              <input type="checkbox" className="hidden" checked={isChronic} onChange={e => setIsChronic(e.target.checked)} />
              <span className={`text-[10px] font-bold ${isChronic ? 'text-blue-600' : 'text-slate-500'}`}>دواء مزمن ♾️</span>
            </label>
          </div>
          <input
            type="text"
            placeholder="ابحث بالاسم التجاري (En/Ar) أو المادة الفعالة..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedDrug(e.target.value);
            }}
            onFocus={() => { if (query.trim()) setShowDropdown(true); }}
            className="w-full border border-slate-300 rounded-lg p-2.5 outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-bold bg-white"
          />
          
          {showDropdown && searchResults.length > 0 && (
            <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl max-h-60 overflow-y-auto divide-y divide-slate-100">
              {searchResults.map((d, i) => (
                <div 
                  key={i} 
                  onClick={() => handleSelectDrug(d)}
                  className="p-2.5 hover:bg-indigo-50 cursor-pointer flex flex-col transition"
                >
                  <div className="flex justify-between items-center">
                    <span className="font-extrabold text-sm text-slate-800">{d.commercialNameEn}</span>
                    {d.price && (
                      <span className="text-[10px] bg-emerald-50 text-emerald-700 font-bold px-1.5 py-0.5 rounded border border-emerald-100">
                        {d.price} EGP
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 flex justify-between">
                    <span className="font-medium text-slate-600">{d.scientificName || 'بدون مادة فعالة'}</span>
                    <span className="font-bold text-slate-700">{d.commercialNameAr}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Dosage Form Selector */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">الشكل الدوائي (Dosage Form)</label>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(DOSAGE_FORM_LABELS) as DosageForm[]).map((formKey) => (
              <button
                key={formKey}
                type="button"
                onClick={() => setSelectedForm(formKey)}
                className={`text-xs px-2.5 py-1 rounded-lg border font-bold transition ${
                  selectedForm === formKey
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {DOSAGE_FORM_LABELS[formKey]}
              </button>
            ))}
          </div>
        </div>

        {/* Dose Field & Shortcode Translator */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
              الجرعة / اختصار الجرعة (Dose / Shortcode)
            </label>
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <HelpCircle className="w-3 h-3 text-indigo-400" />
              اكتب أرقام مثل "1 12 5" (الكمية/الساعات/الأيام) أو نص مباشر
            </span>
          </div>

          <input
            type="text"
            placeholder="مثال اختصار: 1 12 5  أو نص: قرص كل 12 ساعة بعد الأكل"
            value={doseInput}
            onChange={(e) => setDoseInput(e.target.value)}
            className="w-full border border-slate-300 rounded-lg p-2.5 outline-none focus:ring-2 focus:ring-indigo-500 text-sm bg-white font-medium"
          />

          {/* Live Translated Preview Pill */}
          {parsedDose && (
            <div className="mt-1.5 bg-indigo-50/90 border border-indigo-200 rounded-lg p-2 text-xs font-bold text-indigo-900 flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>الترجمة الحية للجرعة:</span>
                <span className="text-indigo-950 font-black">{parsedDose}</span>
              </div>
            </div>
          )}

          {/* Popular Dosages & Quick Shortcode Presets */}
          <div className="mt-2 space-y-1.5">
            {popularDoses.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] text-slate-400 font-bold">جرعاتك المتكررة لهذا الدواء:</span>
                {popularDoses.map((d, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setDoseInput(d)}
                    className="text-[10px] bg-amber-50 hover:bg-amber-100 text-amber-900 px-2 py-0.5 rounded border border-amber-200 font-bold transition"
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] text-slate-400 font-bold">اختصارات سريعة:</span>
              {shortcodePresets.map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setDoseInput(sc)}
                  className="text-[10px] bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-800 px-2 py-0.5 rounded border border-slate-200 font-mono transition"
                >
                  {sc}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Duration & Instructions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">مدة العلاج (Duration)</label>
            <input
              type="text"
              list="duration-list"
              placeholder="مثال: لمدة 5 أيام (أو اتركه إذا تم اختصاره بالجرعة)"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2.5 outline-none focus:ring-2 focus:ring-indigo-500 text-sm bg-white"
            />
            <datalist id="duration-list">
              {Array.from(new Set(popularDurations.filter(Boolean))).map((d, i) => <option key={`dur-${d}-${i}`} value={d} />)}
            </datalist>
            {popularDurations.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {popularDurations.slice(0, 5).map((d, i) => (
                  <button
                    key={`btn-dur-${d}-${i}`}
                    type="button"
                    onClick={() => setDuration(d)}
                    className="text-[10px] bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-800 px-2 py-0.5 rounded border border-slate-200 font-bold transition"
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">تعليمات إضافية (Instructions)</label>
            <input
              type="text"
              list="instructions-list"
              placeholder="مثال: بعد الأكل، يفضل الشرب مع كمية وفيرة من الماء..."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2.5 outline-none focus:ring-2 focus:ring-indigo-500 text-sm bg-white"
            />
            <datalist id="instructions-list">
              {Array.from(new Set(popularInstructions.filter(Boolean))).map((inst, i) => <option key={`inst-${inst}-${i}`} value={inst} />)}
            </datalist>
            {popularInstructions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {popularInstructions.slice(0, 5).map((inst, i) => (
                  <button
                    key={`btn-inst-${inst}-${i}`}
                    type="button"
                    onClick={() => setInstructions(inst)}
                    className="text-[10px] bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-800 px-2 py-0.5 rounded border border-slate-200 font-bold transition"
                  >
                    {inst}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Add / Update Button */}
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={handleAddOrUpdate}
            disabled={!selectedDrug.trim()}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-xs font-black py-2.5 px-5 rounded-lg flex items-center gap-1.5 transition shadow-sm"
          >
            {editingId ? <CheckCircle className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {editingId ? 'تحديث الدواء بالروشتة' : 'إضافة للروشتة الحالية'}
          </button>
        </div>
      </div>

      {/* Added Items Table / List */}
      {!hideAddedItems && items.length > 0 && (
        <div className="mt-4 border border-slate-200 rounded-xl overflow-hidden bg-white shadow-xs">
          <div className="bg-slate-50 px-3.5 py-2.5 flex items-center justify-between border-b border-slate-200 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-indigo-600" />
                أدوية الروشتة الحالية ({items.length})
              </h4>
              
              {/* Dynamic Boundary & Capacity Indicator */}
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                !layoutCheck.isOverflow 
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                  : 'bg-rose-100 text-rose-800 border border-rose-200 animate-pulse'
              }`}>
                {!layoutCheck.isOverflow ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span>مساحة مناسبة للطباعة على ورقة واحدة ({Math.round(layoutCheck.lastMedicationBottomY)}mm / 220mm)</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3 h-3 text-rose-600" />
                    <span>تنبيه: تجاوز الفوتر ({Math.round(layoutCheck.lastMedicationBottomY)}mm)</span>
                  </>
                )}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsCalibrationOpen(true)}
                className="bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-bold py-1.5 px-2.5 rounded-lg flex items-center gap-1 transition shadow-3xs"
                title="معايرة الطباعة"
              >
                <Sliders className="w-3.5 h-3.5 text-indigo-600" /> المعايرة
              </button>

              {onPrint && (
                <button
                  type="button"
                  onClick={onPrint}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black py-1.5 px-3 rounded-lg flex items-center gap-1.5 transition shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" /> طباعة الروشتة
                </button>
              )}
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {items.map((item, index) => (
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
                    onClick={() => handleEdit(item)}
                    className="p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg transition"
                    title="تعديل الدواء"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition"
                    title="حذف الدواء"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Prescription Calibration Modal */}
      <PrescriptionCalibrationModal
        isOpen={isCalibrationOpen}
        onClose={() => setIsCalibrationOpen(false)}
        currentPatient={patient}
        currentItems={items}
      />

      {/* Quick Drug Database Modal */}
      {isDrugDbModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-right">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-black text-rose-900 flex items-center gap-2">
                <Pill className="w-5 h-5 text-rose-600" />
                <span>قاعدة بيانات الأدوية للروشتة (Medications Database)</span>
              </h4>
              <button
                type="button"
                onClick={() => setIsDrugDbModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Notification message */}
            {builderActionMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs font-bold flex items-center justify-between">
                <span>{builderActionMsg.text}</span>
                <button type="button" onClick={() => setBuilderActionMsg(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Stats Card */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-700">إجمالي الأدوية المسجلة حالياً:</div>
                <div className="text-lg font-black text-rose-900 mt-0.5">
                  {dbDrugCount.toLocaleString()} صنف دواء
                </div>
              </div>
              <button
                type="button"
                onClick={refreshBuilderDrugCount}
                className="p-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>تحديث</span>
              </button>
            </div>

            {/* Import Dropzone */}
            <div className="bg-gradient-to-br from-rose-50/50 to-slate-50 p-4 rounded-xl border-2 border-dashed border-rose-300 text-center space-y-2">
              <input
                type="file"
                ref={builderFileInputRef}
                onChange={handleBuilderFileUpload}
                accept=".csv, .json, .txt, text/csv, application/json"
                className="hidden"
                id="builder-drug-file-input"
                disabled={isImportingFromBuilder}
              />
              
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                <Upload className="w-5 h-5" />
              </div>
              
              <div className="text-xs font-bold text-slate-800">
                رفع ملف الأدوية (CSV أو JSON أو TXT)
              </div>
              <div className="text-[11px] text-slate-500">
                يدعم الملفات الضخمة (17,000+ دواء) مع الحفظ الفوري على السيرفر
              </div>

              {/* Progress */}
              {isImportingFromBuilder && builderImportProgress && (
                <div className="bg-white p-2.5 rounded-lg border border-rose-200 text-xs font-bold text-rose-800 space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span>جاري الحفظ...</span>
                    <span>{Math.round((builderImportProgress.done / (builderImportProgress.total || 1)) * 100)}% ({builderImportProgress.done.toLocaleString()} / {builderImportProgress.total.toLocaleString()})</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div 
                      className="bg-rose-600 h-2 rounded-full transition-all duration-150"
                      style={{ width: `${Math.min(100, Math.round((builderImportProgress.done / (builderImportProgress.total || 1)) * 100))}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-center gap-2 pt-1">
                <label
                  htmlFor="builder-drug-file-input"
                  className={`cursor-pointer px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 ${isImportingFromBuilder ? 'opacity-50 pointer-events-none' : ''}`}
                >
                  <FileUp className="w-3.5 h-3.5" />
                  <span>اختيار ورفع الملف</span>
                </label>
                <button
                  type="button"
                  onClick={() => downloadSampleDrugTemplate()}
                  className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-bold shadow-xs flex items-center gap-1"
                >
                  <Download className="w-3 h-3 text-slate-500" />
                  <span>قالب CSV</span>
                </button>
              </div>
            </div>

            {/* Seed Essential Button */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={handleBuilderSeed}
                disabled={isImportingFromBuilder}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>تحميل الأدوية المصرية الأساسية (120+ صنف)</span>
              </button>

              <button
                type="button"
                onClick={() => setIsDrugDbModalOpen(false)}
                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});