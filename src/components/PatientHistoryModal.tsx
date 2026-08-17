import React, { useState, useMemo } from 'react';
import { 
  X, 
  Search, 
  ClipboardList, 
  Calendar, 
  DollarSign, 
  Clock, 
  ArrowRight, 
  Activity, 
  CheckCircle2, 
  User, 
  Phone, 
  FileSpreadsheet, 
  Users 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Patient, LabRecord } from '../types';

interface PatientHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  patients: Patient[];
  archivedPatients: Patient[];
  labRecords: LabRecord[];
  initialPatient: Patient | null;
}

// Arabic search text normalization to ignore diacritics and Alef variants
function normalizeArabicText(text: string): string {
  if (!text) return '';
  if (typeof text !== 'string') return String(text);
  return text
    .replace(/[ًٌٍَُِّْ]/g, '') // Remove diacritics
    .replace(/[أإآ]/g, 'ا')     // Normalize Alefs
    .replace(/ة/g, 'ه')         // Normalize Heh/Teh Marbuta
    .replace(/ى/g, 'ي')         // Normalize Yeh
    .trim()
    .toLowerCase();
}

function formatDuration(ms: number | undefined): string {
  if (!ms || ms <= 0) return '-';
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  if (minutes > 0) {
    return `${minutes} دقيقة`;
  }
  return `${totalSeconds} ثانية`;
}

export const PatientHistoryModal = React.memo(function PatientHistoryModal({
  isOpen,
  onClose,
  patients,
  archivedPatients,
  labRecords,
  initialPatient
}: PatientHistoryModalProps) {
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(initialPatient);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [visibleLimit, setVisibleLimit] = useState(50);
  React.useEffect(() => { setVisibleLimit(50); }, [searchTerm]);

  // On opening, if there is an initial patient, reset to them
  React.useEffect(() => {
    if (initialPatient) {
      setSelectedPatient(initialPatient);
    } else {
      setSelectedPatient(null);
    }
  }, [initialPatient, isOpen]);

  // Combine all patients from active and archived lists
  const allVisits = useMemo(() => {
    const safePatients = Array.isArray(patients) ? patients : [];
    const safeArchived = Array.isArray(archivedPatients) ? archivedPatients : [];
    const safeLabs = Array.isArray(labRecords) ? labRecords : [];
    
    const mappedLabRecords: Patient[] = safeLabs.map(r => ({
      id: r.id,
      name: r.patientName,
      age: '',
      phone: '',
      dob: '',
      primaryService: 'كشف',
      primaryServiceValue: 0,
      secondaryService: 'لا يوجد',
      secondaryServiceValue: 0,
      status: 'خارج العيادة',
      registrationTime: r.registrationTime,
      date: r.date
    }));
    return [...safePatients, ...safeArchived, ...mappedLabRecords];
  }, [patients, archivedPatients, labRecords]);

  // Get unique patient profiles sorted by latest visit
  const uniquePatients = useMemo(() => {
    const seen = new Set<string>();
    const result: Patient[] = [];
    
    const sorted = [...allVisits].sort((a, b) => {
      const timeA = a.registrationTime ? new Date(a.registrationTime).getTime() : 0;
      const timeB = b.registrationTime ? new Date(b.registrationTime).getTime() : 0;
      return timeB - timeA;
    });

    for (const p of sorted) {
      if (!p || !p.name) continue;
      const key = (p.name || '').trim().toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        result.push(p);
      }
    }
    return result;
  }, [allVisits]);

  // Filter the unique patients for directory search
  const filteredDirectory = useMemo(() => {
    const query = normalizeArabicText(searchTerm || '').trim();
    if (!query) return uniquePatients;

    return uniquePatients.filter(p => {
      if (!p) return false;
      const normName = normalizeArabicText(p.name || '');
      const phoneMatch = p.phone && p.phone.includes((searchTerm || '').trim());
      const idMatch = p.id && String(p.id).toLowerCase().includes((searchTerm || '').trim().toLowerCase());
      return normName.includes(query) || phoneMatch || idMatch;
    });
  }, [searchTerm, uniquePatients]);

  // Retrieve all visits for the selected patient (matching by name or phone)
  const patientVisits = useMemo(() => {
    if (!selectedPatient) return [];
    const selName = (selectedPatient.name || '').trim().toLowerCase();
    const selPhone = (selectedPatient.phone || '').trim();
    return allVisits.filter(p => {
      if (!p) return false;
      const pName = (p.name || '').trim().toLowerCase();
      const pPhone = (p.phone || '').trim();
      const nameMatch = selName && pName === selName;
      const phoneMatch = selPhone && pPhone && pPhone === selPhone;
      return nameMatch || phoneMatch;
    }).sort((a, b) => new Date(b.registrationTime).getTime() - new Date(a.registrationTime).getTime());
  }, [selectedPatient, allVisits]);

  // Calculated overall metrics for the selected patient
  const patientStats = useMemo(() => {
    if (patientVisits.length === 0) return { totalPaid: 0, avgWait: 0 };
    let totalPaid = 0;
    let totalWait = 0;
    let countedWait = 0;

    for (const v of patientVisits) {
      totalPaid += (v.primaryServiceValue || 0) + (v.secondaryServiceValue || 0);
      
      // Calculate wait milliseconds
      if (v.statusChangeTimes?.waiting && v.statusChangeTimes?.examining) {
        const waitTime = new Date(v.statusChangeTimes.examining).getTime() - new Date(v.statusChangeTimes.waiting).getTime();
        if (waitTime > 0) {
          totalWait += waitTime;
          countedWait++;
        }
      }
    }

    return {
      totalPaid,
      avgWait: countedWait > 0 ? Math.round(totalWait / countedWait) : 0
    };
  }, [patientVisits]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-55 flex items-center justify-center overflow-y-auto" style={{ direction: 'rtl' }}>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/75"
      />

      {/* Modal Container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 10 }}
        transition={{ type: 'tween', ease: 'easeOut', duration: 0.15 }}
        className="relative bg-slate-50 rounded-2xl border border-slate-300 shadow-2xl max-w-4xl w-full mx-4 overflow-hidden z-10 flex flex-col h-[85vh] max-h-[750px]"
      >
        {/* Header */}
        <div className="bg-indigo-900 text-white p-4 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2.5">
            <ClipboardList className="w-5 h-5 text-indigo-200" />
            <div>
              <h2 className="text-sm font-black tracking-tight">سجل المرضى وأرشيف الزيارات الطبية الشامل</h2>
              <p className="text-[10px] text-indigo-200 font-bold">متابعة دقيقة لكل مريض: تاريخ المجيء، الخدمات الطبية، والمدفوعات</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-white/10 text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {!selectedPatient ? (
            /* ================= DIRECTORY / SEARCH VIEW ================= */
            <div className="flex-1 flex flex-col p-4 overflow-hidden">
              {/* Search Bar */}
              <div className="relative mb-3.5">
                <span className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-slate-400">
                  <Search className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  placeholder="ابحث عن مريض بالاسم، رقم الهاتف، أو كود الملف الطبي..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-white text-xs font-bold border border-slate-300 rounded-xl pr-9 pl-4 py-2.5 outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition font-sans text-slate-800 placeholder-slate-400 shadow-3xs"
                />
              </div>

              {/* Patient List */}
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {filteredDirectory.length === 0 ? (
                  <div className="p-12 text-center text-slate-400 bg-white rounded-xl border border-dashed border-slate-250 flex flex-col items-center justify-center space-y-2">
                    <Users className="w-10 h-10 text-slate-300 stroke-1" />
                    <p className="text-xs font-bold text-slate-500">لا توجد سجلات مطابقة للبحث</p>
                    <p className="text-[10px] text-slate-405">تأكد من كتابة الاسم أو رقم الهاتف بشكل صحيح</p>
                  </div>
                ) : (
                  <>
                  {filteredDirectory.slice(0, visibleLimit).map((p) => {
                    const pName = (p.name || '').trim().toLowerCase();
                    const pPhone = (p.phone || '').trim();
                    const visits = allVisits.filter(v => {
                      if (!v) return false;
                      const vName = (v.name || '').trim().toLowerCase();
                      const vPhone = (v.phone || '').trim();
                      return (pName && vName === pName) || (pPhone && vPhone && vPhone === pPhone);
                    });
                    return (
                      <div
                        key={p.id}
                        onClick={() => setSelectedPatient(p)}
                        className="p-3 bg-white hover:bg-indigo-50/50 border border-slate-200 hover:border-indigo-200 rounded-xl transition duration-150 flex items-center justify-between cursor-pointer group shadow-3xs"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xs shrink-0 select-none">
                            <User className="w-4 h-4" />
                          </div>
                          <div className="text-right">
                            <h4 className="text-xs font-black text-slate-800 group-hover:text-indigo-900 transition font-sans">{p.name}</h4>
                            <div className="flex items-center gap-3 mt-0.5 text-[10px] text-slate-500 font-mono">
                              {p.phone ? (
                                <span className="flex items-center gap-0.5">📞 {p.phone}</span>
                              ) : (
                                <span className="text-slate-400">بلا هاتف</span>
                              )}
                              <span>•</span>
                              <span>السن: {p.age || 'غير محدد'}</span>
                              {p.dob && (
                                <>
                                  <span>•</span>
                                  <span>الميلاد: {p.dob.split('-')[0]}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3.5">
                          <div className="text-left shrink-0">
                            <span className="inline-block bg-indigo-50 border border-indigo-100 text-indigo-800 text-[10px] font-black px-2 py-0.5 rounded-full font-mono">
                              {visits.length} زيارات 📜
                            </span>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-500 group-hover:translate-x-1 transition shrink-0" />
                        </div>
                      </div>
                    );
                  })}
                  {filteredDirectory.length > visibleLimit && (
                    <button
                      onClick={() => setVisibleLimit(prev => prev + 50)}
                      className="w-full py-2.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-100 text-indigo-700 text-[11px] font-bold rounded-lg transition-colors flex items-center justify-center mt-2"
                    >
                      إظهار المزيد (المتبقي: {filteredDirectory.length - visibleLimit})
                    </button>
                  )}
                  </>
                )}
              </div>
            </div>
          ) : (
            /* ================= DETAILED VISITS VIEW ================= */
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Navigation Back Panel */}
              <div className="bg-slate-100 border-b border-slate-200 p-2.5 px-4 flex items-center justify-between shrink-0 select-none">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPatient(null);
                    setSearchTerm('');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-900 transition cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>الرجوع لدليل البحث والمرضى الشامل</span>
                </button>
                <span className="text-[10px] font-mono font-bold text-slate-500">كود المريض: #{selectedPatient.id}</span>
              </div>

              {/* Patient Core Summary Card */}
              <div className="p-4 bg-white border-b border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-3.5 shrink-0 select-text">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700 shrink-0 font-bold text-sm">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="text-right">
                    <h3 className="text-xs font-black text-slate-800 font-sans leading-snug">{selectedPatient.name}</h3>
                    <div className="flex items-center gap-2 mt-0.5 text-[10.5px] text-slate-500 font-mono">
                      {selectedPatient.phone ? (
                        <span className="flex items-center gap-0.5 font-bold text-slate-600">📞 {selectedPatient.phone}</span>
                      ) : (
                        <span className="text-slate-400">بدون هاتف</span>
                      )}
                      <span>|</span>
                      <span>السن: {selectedPatient.age || 'غير مسجل'}</span>
                    </div>
                  </div>
                </div>

                {/* Overall Stats Cards */}
                <div className="grid grid-cols-2 gap-2.5 col-span-2 select-none">
                  <div className="bg-indigo-50/50 border border-indigo-100/70 p-2 rounded-xl text-right">
                    <span className="block text-[9.5px] font-black text-indigo-700 flex items-center gap-0.5">
                      <Activity className="w-3 h-3 text-indigo-500" /> عدد الزيارات الكلي
                    </span>
                    <span className="text-base font-black text-indigo-900 font-mono">{patientVisits.length}</span>
                    <span className="text-[9px] text-slate-450 mr-1.5 font-bold">زيارات مسجلة</span>
                  </div>

                  <div className="bg-emerald-50/50 border border-emerald-100/70 p-2 rounded-xl text-right">
                    <span className="block text-[9.5px] font-black text-emerald-700 flex items-center gap-0.5">
                      <DollarSign className="w-3 h-3 text-emerald-500" /> إجمالي المدفوعات ج.م
                    </span>
                    <span className="text-base font-black text-emerald-900 font-mono">{patientStats.totalPaid} ج.م</span>
                    <span className="text-[9px] text-slate-450 mr-1.5 font-bold">شامل الكشف والسونار</span>
                  </div>
                </div>
              </div>

              {/* Visits History Table / Grid */}
              <div className="flex-1 overflow-y-auto p-4 select-text">
                <h4 className="text-xs font-black text-slate-700 mb-2.5 flex items-center gap-1.5 select-none">
                  <FileSpreadsheet className="w-4 h-4 text-slate-500" />
                  <span>تاريخ الجلسات والزيارات الطبية المفصلة ({patientVisits.length})</span>
                </h4>

                <div className="border border-slate-250 rounded-xl overflow-hidden bg-white shadow-3xs">
                  <table className="w-full text-right border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-250 select-none text-[10.5px]">
                        <th className="p-2 text-center border-l border-slate-200 w-10">#</th>
                        <th className="p-2 border-l border-slate-200">تاريخ ووقت المجيء 📅</th>
                        <th className="p-2 border-l border-slate-200 text-center">النوع / الخدمة الأساسية 🩺</th>
                        <th className="p-2 border-l border-slate-200 text-center">الفحص المساعد 🩻</th>
                        <th className="p-2 border-l border-slate-200 text-center">المبلغ الإجمالي 💰</th>
                        <th className="p-2 border-l border-slate-200 text-center">حالة الزيارة🚪</th>
                        <th className="p-2 text-center">مده الانتظار والكشف ⏱️</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-150 text-[11px] font-mono">
                      {patientVisits.map((visit, idx) => {
                        const totalCost = (visit.primaryServiceValue || 0) + (visit.secondaryServiceValue || 0);
                        const dateObj = new Date(visit.registrationTime);
                        
                        // Beautifully formatted Arabic date & time
                        const formattedDate = dateObj.toLocaleDateString('ar-EG', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        });
                        const formattedTime = dateObj.toLocaleTimeString('ar-EG', {
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true
                        });

                        // Calculate waiting time and exam time from session logs if available
                        let waitMs = 0;
                        let examMs = 0;

                        if (visit.statusChangeTimes?.waiting && visit.statusChangeTimes?.examining) {
                          waitMs = new Date(visit.statusChangeTimes.examining).getTime() - new Date(visit.statusChangeTimes.waiting).getTime();
                        }
                        if (visit.statusChangeTimes?.examining && visit.statusChangeTimes?.left) {
                          examMs = new Date(visit.statusChangeTimes.left).getTime() - new Date(visit.statusChangeTimes.examining).getTime();
                        }

                        // Badges for status
                        let statusBadge = "";
                        if (visit.status === 'بالانتظار') {
                          statusBadge = "bg-amber-50 text-amber-700 border-amber-200";
                        } else if (visit.status === 'فى غرفة الكشف') {
                          statusBadge = "bg-teal-50 text-teal-700 border-teal-200";
                        } else {
                          statusBadge = "bg-emerald-50 text-emerald-700 border-emerald-200";
                        }

                        return (
                          <tr key={visit.id} className="hover:bg-slate-50 transition duration-100">
                            {/* Visit Index */}
                            <td className="p-2 text-center border-l border-slate-200 bg-slate-50 text-slate-500 font-bold w-10 select-none">
                              {patientVisits.length - idx}
                            </td>

                            {/* Date of visit */}
                            <td className="p-2 border-l border-slate-200 text-right">
                              <div className="font-bold text-slate-800">{formattedDate}</div>
                              <div className="text-[9.5px] text-slate-450 mt-0.5">وقت الدخول: {formattedTime}</div>
                            </td>

                            {/* Primary Service */}
                            <td className="p-2 border-l border-slate-200 text-center font-sans">
                              <span className="font-bold text-slate-700 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded text-[10px]">
                                {visit.primaryService} ({visit.primaryServiceValue} ج.م)
                              </span>
                            </td>

                            {/* Secondary Service */}
                            <td className="p-2 border-l border-slate-200 text-center font-sans">
                              {visit.secondaryService !== 'لا يوجد' ? (
                                <span className="font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded text-[10px]">
                                  {visit.secondaryService} ({visit.secondaryServiceValue} ج.م)
                                </span>
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>

                            {/* Total Price */}
                            <td className="p-2 border-l border-slate-200 text-center font-bold text-emerald-700 bg-emerald-50/20 text-[11.5px]">
                              {totalCost} ج.م
                            </td>

                            {/* Status */}
                            <td className="p-2 border-l border-slate-200 text-center font-sans select-none">
                              <span className={`inline-block border px-2 py-0.5 rounded-md text-[9.5px] font-black ${statusBadge}`}>
                                {visit.status === 'خارج العيادة' ? 'تم الكشف والمغادرة ✓' : visit.status}
                              </span>
                            </td>

                            {/* Durations */}
                            <td className="p-2 text-center select-none text-[10px] leading-relaxed">
                              {waitMs > 0 && (
                                <div className="text-slate-600 flex items-center justify-center gap-0.5">
                                  <span>⌚ الانتظار:</span>
                                  <span className="font-bold">{formatDuration(waitMs)}</span>
                                </div>
                              )}
                              {examMs > 0 ? (
                                <div className="text-teal-700 flex items-center justify-center gap-0.5 font-bold">
                                  <span>🩺 الكشف:</span>
                                  <span>{formatDuration(examMs)}</span>
                                </div>
                              ) : (
                                visit.status === 'خارج العيادة' && (
                                  <span className="text-slate-400 text-[9px]">غير مسجل بدقة</span>
                                )
                              )}
                              {waitMs <= 0 && examMs <= 0 && (
                                <span className="text-slate-400 text-[9px]">-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-100 border-t border-slate-250 p-3.5 px-4 flex items-center justify-end select-none">
          <button
            type="button"
            onClick={onClose}
            className="bg-slate-600 hover:bg-slate-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer"
          >
            إغلاق النافذة 💾
          </button>
        </div>
      </motion.div>
    </div>
  );
});
