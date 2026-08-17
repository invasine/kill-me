import React, { useState, useMemo } from 'react';
import { MedicalRecord, MedicalSettings } from '../types/medical';
import { LAB_TESTS_REFERENCE } from './labTestsData';
import { Activity, X, Plus, Search, Layers, Image as ImageIcon } from 'lucide-react';

export const InvestigationsBuilder = ({
  record,
  setRecord,
  settings
}: {
  record: MedicalRecord,
  setRecord: any,
  settings: MedicalSettings
}) => {
  const [labSearch, setLabSearch] = useState('');
  
  const currentPrescription = useMemo(() => {
    return (record.prescriptions || []).length > 0
      ? record.prescriptions[(record.prescriptions || []).length - 1]
      : { id: Date.now().toString(), date: new Date().toISOString(), items: [], notes: '', requestedLabs: [], requestedScans: [] };
  }, [record.prescriptions]);

  const updatePrescription = (updated: any) => {
    const newPrescriptions = [...(record.prescriptions || [])];
    if (newPrescriptions.length === 0) newPrescriptions.push(updated);
    else newPrescriptions[newPrescriptions.length - 1] = updated;
    setRecord({ ...record, prescriptions: newPrescriptions });
  };

  const filteredLabs = useMemo(() => {
    if (!labSearch.trim()) return [];
    return LAB_TESTS_REFERENCE.filter(t => t.name.toLowerCase().includes(labSearch.toLowerCase()));
  }, [labSearch]);

  const addLab = (labName: string) => {
    if (!labName.trim()) return;
    const currentLabs = currentPrescription.requestedLabs || [];
    if (!currentLabs.includes(labName)) {
      updatePrescription({ ...currentPrescription, requestedLabs: [...currentLabs, labName] });
    }
    setLabSearch('');
  };

  const removeLab = (idx: number) => {
    const updated = { ...currentPrescription, requestedLabs: (currentPrescription.requestedLabs || []).filter((_, i) => i !== idx) };
    updatePrescription(updated);
  };

  const addScan = (scanName: string) => {
    if (!scanName.trim()) return;
    const currentScans = currentPrescription.requestedScans || [];
    if (!currentScans.includes(scanName)) {
      updatePrescription({ ...currentPrescription, requestedScans: [...currentScans, scanName] });
    }
  };

  const removeScan = (idx: number) => {
    const updated = { ...currentPrescription, requestedScans: (currentPrescription.requestedScans || []).filter((_, i) => i !== idx) };
    updatePrescription(updated);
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

  const [activeCategory, setActiveCategory] = useState<string>('الأشعة المقطعية (CT)');

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <h2 className="text-2xl font-black text-indigo-900 flex items-center gap-2 mb-6">
        <Activity className="w-6 h-6 text-indigo-500" /> التحاليل والأشعات المطلوبة
      </h2>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Labs Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-[600px]">
          <div className="bg-indigo-50 p-4 border-b border-slate-200">
            <h3 className="font-bold text-indigo-900 flex items-center gap-2">
              <Search className="w-5 h-5 text-indigo-500" /> إضافة تحليل طبي
            </h3>
            <p className="text-xs text-slate-500 mt-1">ابحث عن التحليل واضغط Enter لإضافته</p>
          </div>
          
          <div className="p-4 border-b border-slate-100 relative z-10">
            <div className="relative">
              <input 
                type="text" 
                value={labSearch}
                onChange={e => setLabSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (filteredLabs.length > 0) {
                      addLab(filteredLabs[0].name);
                    } else if (labSearch.trim()) {
                      addLab(labSearch.trim());
                    }
                  }
                }}
                className="w-full border-2 border-slate-200 focus:border-indigo-500 rounded-xl p-3 pl-10 outline-none transition font-bold text-sm"
                placeholder="ابحث هنا... (مثال: CBC)"
              />
              <Search className="w-5 h-5 text-slate-400 absolute left-3 top-3.5" />
              
              {/* Autocomplete Dropdown */}
              {labSearch.trim() && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-60 overflow-y-auto z-50">
                  {filteredLabs.length > 0 ? (
                    filteredLabs.map((lab, idx) => (
                      <button
                        key={idx}
                        onClick={() => addLab(lab.name)}
                        className="w-full text-left px-4 py-3 hover:bg-indigo-50 border-b border-slate-50 last:border-0 flex items-center justify-between group transition"
                      >
                        <span className="font-bold text-slate-700 group-hover:text-indigo-700">{lab.name}</span>
                        <Plus className="w-4 h-4 text-slate-300 group-hover:text-indigo-500" />
                      </button>
                    ))
                  ) : (
                    <button
                      onClick={() => addLab(labSearch.trim())}
                      className="w-full text-left px-4 py-3 hover:bg-indigo-50 text-indigo-600 font-bold flex items-center gap-2"
                    >
                      <Plus className="w-4 h-4" /> إضافة "{labSearch}" كتحليل جديد
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 bg-slate-50">
            <div className="flex flex-wrap gap-2">
              {(currentPrescription.requestedLabs || []).map((lab: string, i: number) => (
                <div key={i} className="bg-white border-2 border-indigo-100 shadow-sm rounded-lg pl-2 pr-3 py-1.5 flex items-center gap-2 animate-in fade-in zoom-in duration-200">
                  <span className="font-bold text-indigo-900 text-sm">{lab}</span>
                  <button 
                    onClick={() => removeLab(i)}
                    className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-md p-1 transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {(currentPrescription.requestedLabs || []).length === 0 && (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 opacity-50 space-y-2 mt-20">
                  <Activity className="w-12 h-12" />
                  <p className="font-bold">لم يتم طلب تحاليل</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Scans Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-[600px]">
          <div className="bg-emerald-50 p-4 border-b border-slate-200">
            <h3 className="font-bold text-emerald-900 flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-emerald-500" /> طلب أشعة
            </h3>
            <p className="text-xs text-slate-500 mt-1">اختر نوع الأشعة لطلبها فوراً</p>
          </div>

          <div className="flex flex-1 overflow-hidden">
            {/* Categories Sidebar */}
            <div className="w-1/3 border-l border-slate-100 bg-slate-50 p-2 space-y-1 overflow-y-auto">
              {Object.keys(SCAN_CATEGORIES).map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`w-full text-right px-3 py-3 rounded-lg text-xs font-bold transition-all ${activeCategory === cat ? 'bg-emerald-100 text-emerald-800 shadow-sm' : 'text-slate-600 hover:bg-slate-200'}`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Scans List */}
            <div className="w-2/3 p-2 overflow-y-auto bg-white">
              <div className="space-y-2">
                {(SCAN_CATEGORIES as any)[activeCategory].map((scan: string, idx: number) => {
                  const isSelected = (currentPrescription.requestedScans || []).includes(scan);
                  return (
                    <button
                      key={idx}
                      onClick={() => isSelected ? removeScan((currentPrescription.requestedScans || []).indexOf(scan)) : addScan(scan)}
                      className={`w-full text-left p-3 rounded-xl border-2 transition-all flex items-center justify-between group ${isSelected ? 'border-emerald-500 bg-emerald-50' : 'border-slate-100 hover:border-emerald-200 hover:bg-slate-50'}`}
                    >
                      <span className={`font-bold text-sm ${isSelected ? 'text-emerald-700' : 'text-slate-700'}`}>{scan}</span>
                      {isSelected ? (
                        <div className="bg-emerald-500 rounded-full p-0.5">
                          <X className="w-3 h-3 text-white" />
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

          {/* Requested Scans Summary */}
          {(currentPrescription.requestedScans || []).length > 0 && (
            <div className="p-4 border-t border-slate-100 bg-slate-50">
              <div className="text-xs font-bold text-slate-500 mb-2">الأشعات المطلوبة:</div>
              <div className="flex flex-wrap gap-2">
                {(currentPrescription.requestedScans || []).map((scan: string, i: number) => (
                  <div key={i} className="bg-white border-2 border-emerald-100 shadow-sm rounded-lg pl-2 pr-3 py-1.5 flex items-center gap-2 animate-in fade-in zoom-in duration-200">
                    <span className="font-bold text-emerald-900 text-xs">{scan}</span>
                    <button 
                      onClick={() => removeScan(i)}
                      className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-md p-1 transition"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
