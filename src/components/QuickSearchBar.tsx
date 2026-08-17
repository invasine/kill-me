import { DebouncedInput } from './DebouncedInput';
import React, { useState, useEffect, useRef, useMemo, useDeferredValue } from 'react';
import { 
  Search, 
  X, 
  User, 
  Phone, 
  Calendar, 
  History, 
  Eye, 
  Edit, 
  ChevronLeft, 
  FileText, 
  CheckCircle, 
  CreditCard, 
  Coins,
  Stethoscope,
  Cloud,
  UserPlus,
  Activity
} from 'lucide-react';
import { Patient, Appointment, LabRecord } from '../types';
import { MedicalRecord } from '../types/medical';
import { searchPatientsUnified } from '../services/unifiedSearchService';
import { getLocalDateString } from '../utils';

interface QuickSearchBarProps {
  patients: Patient[];
  archivedPatients: Patient[];
  appointments: Appointment[];
  labRecords: LabRecord[];
  queueNumbers?: Record<string, number>;
  onOpenPatientHistory: (patient: Patient) => void;
  onOpenEmrWorkspace?: (patientId?: string) => void;
  onRegisterVisit?: (patientInfo: {
    name: string;
    age?: string;
    phone?: string;
    dob?: string;
    gender?: string;
    primary?: any;
    secondary?: any;
    status?: any;
    offset?: number;
  }) => void;
  onEditPatient: (patientId: string) => void;
  onUpdatePatientInfo?: (updatedInfo: Partial<Patient> & { id: string }) => void;
  onUpdateLabRecord?: (record: LabRecord) => void;
  setSelectedDate: (dateStr: string) => void;
  selectedDate: string;
  userRole?: 'admin' | 'secretariat';
}

// Arabic text normalization for smarter searching
function normalizeArabic(text: string): string {
  if (!text) return '';
  if (typeof text !== 'string') return String(text);
  return text
    .toLowerCase()
    .replace(/[أإآا]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىي]/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '') // Remove diacritics (harakat)
    .trim();
}

export const QuickSearchBar: React.FC<QuickSearchBarProps> = React.memo(({
  patients,
  archivedPatients,
  appointments,
  labRecords = [],
  queueNumbers = {},
  onOpenPatientHistory,
  onOpenEmrWorkspace,
  onRegisterVisit,
  onEditPatient,
  onUpdatePatientInfo,
  onUpdateLabRecord,
  setSelectedDate,
  selectedDate,
  userRole = 'secretariat',
}) => {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [isOpen, setIsOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const [serverPatientResults, setServerPatientResults] = useState<any[]>([]);
  const searchAbortRef = useRef<AbortController | null>(null);

  // Lab Record Modal local state
  const [selectedLabRecord, setSelectedLabRecord] = useState<LabRecord | null>(null);
  const [settleAmount, setSettleAmount] = useState<string>('');
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const todayPatients = useMemo(() => {
    const today = getLocalDateString(new Date());
    return (Array.isArray(patients) ? patients : []).filter(p => {
      if (!p) return false;
      return String(p.registrationTime || '').startsWith(today);
    }).slice(0, 500);
  }, [patients]);

  useEffect(() => {
    const q = String(deferredQuery || '').trim();
    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
      searchAbortRef.current = null;
    }
    if (q.length < 2) {
      setServerPatientResults([]);
      return;
    }
    const controller = new AbortController();
    searchAbortRef.current = controller;
    const timer = setTimeout(async () => {
      try {
        const results = await searchPatientsUnified(q, 50, controller.signal);
        if (!controller.signal.aborted) setServerPatientResults(results);
      } catch (err: any) {
        if (err?.name !== 'AbortError' && !controller.signal.aborted) setServerPatientResults([]);
      }
    }, 300);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [deferredQuery]);

  const getPatientVisitsCount = (p: Patient) => {
    if (typeof (p as any).visitsCount === 'number') return (p as any).visitsCount;
    if (typeof (p as any).visitCount === 'number') return (p as any).visitCount;
    if ((p as any).visits && Array.isArray((p as any).visits)) return (p as any).visits.length;
    return 0;
  };

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Unified search: server-side for the patient archive; local state is limited to today's patients.
  const searchResults = useMemo(() => {
    const trimmed = deferredQuery?.trim() || '';
    if (trimmed.length < 2) return null;

    const normQuery = normalizeArabic(trimmed);
    const matchesNameOrPhone = (name: string, phone?: string) => {
      const normName = normalizeArabic(name || '');
      return normName.includes(normQuery) || (!!phone && String(phone).includes(trimmed));
    };

    const todayMatches = todayPatients
      .filter(p => matchesNameOrPhone(p.name, p.phone))
      .slice(0, 15);

    const todayNames = new Set(todayPatients.map(p => normalizeArabic(p.name)));
    const appointmentMatches = (Array.isArray(appointments) ? appointments : [])
      .filter(app => !todayNames.has(normalizeArabic(app.patientName)) && matchesNameOrPhone(app.patientName, app.phone))
      .slice(0, 15);

    const archiveMatches: Patient[] = serverPatientResults
      .filter(r => !todayNames.has(normalizeArabic(r.name)))
      .slice(0, 15)
      .map((r: any) => ({
        id: String(r.patientId),
        name: String(r.name || ''),
        phone: r.phone || '',
        age: r.age || '',
        dob: r.dob || '',
        gender: r.gender === 'أنثى' || r.gender === 'female' ? 'female' : 'male',
        registrationTime: r.date || '',
        visitCount: Number(r.visitCount || 0),
        visitsCount: Number(r.visitCount || 0),
        primaryService: 'كشف',
        primaryServiceValue: 0,
        secondaryService: 'لا يوجد',
        secondaryServiceValue: 0,
        status: 'خارج العيادة',
      } as any));

    const slicedLabs = (Array.isArray(labRecords) ? labRecords : [])
      .filter(record => normalizeArabic(record.patientName).includes(normQuery))
      .slice(0, 15);

    const totalCount = todayMatches.length + appointmentMatches.length + archiveMatches.length + slicedLabs.length;
    return { todayMatches, appointmentMatches, archiveMatches, labMatches: slicedLabs, totalCount };
  }, [deferredQuery, todayPatients, appointments, labRecords, serverPatientResults]);

  const handleClear = () => {
    setQuery('');
    setIsOpen(false);
    setIsMobileSearchOpen(false);
  };

  const [editModalPatient, setEditModalPatient] = useState<Patient | null>(null);
  const [editForm, setEditForm] = useState({ name: '', phone: '', age: '', gender: 'male' });

  const openEditModal = (p: Patient) => {
    setEditModalPatient(p);
    setEditForm({
      name: p.name || '',
      phone: p.phone || '',
      age: p.age || '',
      gender: p.gender || 'male'
    });
  };

  const submitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModalPatient) return;
    
    if (onUpdatePatientInfo) {
      onUpdatePatientInfo({
        ...editModalPatient,
        name: editForm.name,
        phone: editForm.phone,
        age: editForm.age,
        gender: editForm.gender
      });
    } else {
      // Fallback
      onEditPatient(editModalPatient.id);
    }
    setEditModalPatient(null);
    handleClear();
  };

  const handlePatientClick = (patient: Patient, source: 'today' | 'archive') => {
    // Open history file
    onOpenPatientHistory(patient);
    
    // If archive, let's offer changing date or just view file
    if (source === 'today') {
      // scroll to patient element if present or blink it
      const element = document.getElementById(`patient-row-${patient.id}`);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        element.classList.add('bg-amber-50', 'transition-colors', 'duration-500');
        setTimeout(() => {
          element.classList.remove('bg-amber-50');
        }, 3000);
      }
    }
    handleClear();
  };

  const handleAppointmentClick = (app: Appointment) => {
    // Create a temporary Patient object for history viewer
    const tempPatient: Patient = {
      id: app.patientId || `app-temp-${app.id}`,
      name: app.patientName,
      phone: app.phone,
      age: app.age,
      registrationTime: app.dateTime,
      primaryService: app.type,
      primaryServiceValue: 0,
      secondaryService: app.secondaryService || 'لا يوجد',
      secondaryServiceValue: 0,
      status: 'بالانتظار',
    };
    onOpenPatientHistory(tempPatient);
    handleClear();
  };

  const handleLabRecordClick = (record: LabRecord) => {
    setSelectedLabRecord(record);
    setSettleAmount(record.remainingAmount.toString());
    handleClear();
  };

  const handleSaveSettleDebt = () => {
    if (!selectedLabRecord || !onUpdateLabRecord) return;
    const amountToPay = parseFloat(settleAmount);
    if (isNaN(amountToPay) || amountToPay < 0) {
      alert('الرجاء إدخال قيمة سداد صحيحة.\nPlease enter a valid payment value.');
      return;
    }

    if (amountToPay > selectedLabRecord.remainingAmount) {
      alert('لا يمكن سداد مبلغ أكبر من المديونية المتبقية.\nCannot pay more than the remaining balance.');
      return;
    }

    const todayStr = selectedDate || getLocalDateString(new Date());
    const newPaidAmount = selectedLabRecord.paidAmount + amountToPay;
    const newRemainingAmount = Math.max(0, selectedLabRecord.remainingAmount - amountToPay);

    const updatedRecord: LabRecord = {
      ...selectedLabRecord,
      paidAmount: newPaidAmount,
      remainingAmount: newRemainingAmount,
      isSettled: newRemainingAmount === 0,
      settledAmount: amountToPay,
      settlementDate: todayStr,
      previousPaidAmount: selectedLabRecord.paidAmount
    };

    onUpdateLabRecord(updatedRecord);
    
    // Update local modal view state so it reflects live
    setSelectedLabRecord(updatedRecord);

    setSuccessToast('💵 تم تسجيل السداد وتسوية مديونية الفحص بنجاح!');
    setTimeout(() => setSuccessToast(null), 4000);
  };

  const handleSettleFullDebt = () => {
    if (!selectedLabRecord || !onUpdateLabRecord) return;
    const remaining = selectedLabRecord.remainingAmount;
    const todayStr = selectedDate || getLocalDateString(new Date());
    const newPaidAmount = selectedLabRecord.paidAmount + remaining;

    const updatedRecord: LabRecord = {
      ...selectedLabRecord,
      paidAmount: newPaidAmount,
      remainingAmount: 0,
      isSettled: true,
      settledAmount: remaining,
      settlementDate: todayStr,
      previousPaidAmount: selectedLabRecord.paidAmount
    };

    onUpdateLabRecord(updatedRecord);
    setSelectedLabRecord(updatedRecord);
    setSettleAmount('0');

    setSuccessToast('🎉 تم سداد وتسوية كامل المديونية المتبقية للمريض بنجاح!');
    setTimeout(() => setSuccessToast(null), 4000);
  };

  return (
    <div ref={containerRef} className="relative flex-1 min-w-[200px] max-w-md mx-4 md:mx-10" style={{ direction: 'rtl' }}>
      {/* Desktop Search Input */}
      <div className="hidden md:block relative w-full">
        <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none text-slate-400">
          <Search className="w-4 h-4" />
        </div>
        <input dir="rtl" ref={inputRef} type="text" value={query} onChange={(e) => { setQuery(e.target.value); setIsOpen(true); }}
          onFocus={() => setIsOpen(true)}
          placeholder="بحث سريع بالاسم أو رقم الهاتف..."
          className="w-full h-9 pr-9 pl-9 bg-slate-100 hover:bg-slate-150 focus:bg-white text-slate-900 text-sm font-bold rounded-full border border-transparent focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition-all placeholder:text-slate-400 text-right outline-hidden"
        />
        {query && (
          <button
            onClick={handleClear}
            className="absolute inset-y-0 left-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Mobile Search Button & Slide-down overlay */}
      <div className="md:hidden flex items-center">
        <button
          onClick={() => {
            setIsMobileSearchOpen(true);
            setTimeout(() => mobileInputRef.current?.focus(), 150);
          }}
          className="p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 cursor-pointer"
          title="بحث عن مريض"
        >
          <Search className="w-5 h-5" />
        </button>

        {isMobileSearchOpen && (
          <div className="fixed inset-x-0 top-0 h-16 bg-white border-b border-slate-200 z-[99] px-4 flex items-center gap-2 shadow-md">
            <button
              onClick={() => setIsMobileSearchOpen(false)}
              className="p-2 text-slate-500 hover:text-slate-800"
            >
              <ChevronLeft className="w-5 h-5 rotate-180" />
            </button>
            <div className="relative flex-1">
              <input dir="rtl"
                ref={mobileInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث باسم المريض أو رقم جواله..."
                className="w-full h-10 pr-4 pl-9 bg-slate-100 text-slate-900 text-base font-bold rounded-lg border border-transparent focus:bg-white focus:border-indigo-400 text-right outline-hidden"
              />
              {query && (
                <button
                  onClick={handleClear}
                  className="absolute inset-y-0 left-3 flex items-center text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Results Dropdown Container */}
      {(isOpen || isMobileSearchOpen) && searchResults && (
        <div className={`absolute ${isMobileSearchOpen ? 'fixed inset-x-0 top-16 bottom-0 z-[98] max-w-full' : 'top-11 right-0 w-[480px] z-50 max-h-[480px] rounded-2xl border border-slate-200 shadow-2xl'} bg-white flex flex-col overflow-hidden animate-fadeIn`}>
          {/* Header summary */}
          <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex justify-between items-center shrink-0">
            <span className="text-[10px] font-black text-slate-500 tracking-wider">نتائج البحث المباشر الشامل</span>
            <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full font-bold">
              {searchResults.totalCount} نتائج مطابقة
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2 space-y-2">
            {searchResults.totalCount === 0 && (
              <div className="flex flex-col items-center justify-center py-12 text-slate-400 space-y-2">
                <Search className="w-8 h-8 opacity-40" />
                <p className="text-xs font-bold">لا يوجد نتائج مطابقة للبحث!</p>
                <p className="text-[10px]">تأكد من كتابة الاسم بشكل صحيح أو كتابة أرقام الهاتف بشكل كامل.</p>
              </div>
            )}

            {/* 1. All Patients Matches (Today & Archive unified) */}
            {(searchResults.todayMatches.length > 0 || searchResults.archiveMatches.length > 0) && (
              <div className="space-y-1 pt-1.5 first:pt-0">
                <div className="flex items-center gap-1.5 px-2.5 pb-1 text-indigo-900">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></span>
                  <span className="text-[10px] font-black">المرضى (Patients) ({searchResults.todayMatches.length + searchResults.archiveMatches.length})</span>
                </div>
                {[...searchResults.todayMatches, ...searchResults.archiveMatches].map((p, pIdx) => {
                  const isToday = searchResults.todayMatches.some(t => t.id === p.id);
                  const queueNo = isToday ? queueNumbers[p.id] : null;
                  const totalVisits = getPatientVisitsCount(p);

                  return (
                  <div key={p.id ? `quick-p-${p.id}-${pIdx}` : `quick-p-idx-${pIdx}`} className="group flex items-center justify-between p-2.5 hover:bg-slate-50 rounded-xl border border-transparent hover:border-slate-100 transition duration-150">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-8 h-8 rounded-full ${isToday ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700'} flex items-center justify-center font-bold text-xs shrink-0`}>
                        <User className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-black text-slate-800 truncate">{p.name}</p>
                          {queueNo ? (
                            <span className="bg-amber-100 text-amber-900 border border-amber-300 font-black text-[9.5px] px-1.5 py-0.2 rounded-md shadow-2xs">
                              الدور لليوم: #{queueNo}
                            </span>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 font-bold mt-0.5">
                          {p.phone && (
                            <span className="flex items-center gap-0.5">
                              <Phone className="w-2.5 h-2.5 text-slate-400" />
                              {p.phone}
                            </span>
                          )}
                          {p.age && (
                            <span>العمر: {p.age}</span>
                          )}
                          <span className="bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded text-[9px] font-extrabold border border-indigo-100">
                            {totalVisits} {totalVisits === 1 ? 'زيارة' : 'زيارات'}
                          </span>
                          {!isToday && (
                            <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded text-[9px] font-extrabold border border-slate-200">
                              غير مسجل بدور اليوم
                            </span>
                          )}
                          {isToday && (
                            <span className="bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded text-[9px] font-extrabold border border-emerald-200">
                              مسجل بالدور اليوم
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 opacity-100 md:opacity-0 group-hover:opacity-100 transition duration-150">
                      {!isToday && onRegisterVisit && (
                        <button
                          type="button"
                          onClick={() => {
                            onRegisterVisit({
                              name: p.name,
                              age: p.age || '',
                              phone: p.phone || '',
                              dob: p.registrationTime || '',
                              gender: p.gender === 'female' ? 'female' : 'male',
                              primary: 'كشف',
                              secondary: 'لا يوجد',
                              status: 'بالانتظار',
                              offset: 0
                            });
                            handleClear();
                          }}
                          className="h-7 px-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-black rounded-lg text-[10px] flex items-center gap-1 transition border border-emerald-200/80 cursor-pointer"
                          title="تسجيل المريض بكشف/دور اليوم"
                        >
                          <UserPlus className="w-3 h-3 text-emerald-600" />
                          تسجيل دور
                        </button>
                      )}
                      {userRole === 'admin' && onOpenEmrWorkspace && (
                        <button
                          type="button"
                          onClick={() => {
                            const patientId = String((p as any)?.patientId || p?.id || '').trim();
                            if (patientId) {
                              onOpenEmrWorkspace(patientId);
                            }
                            handleClear();
                          }}
                          className="h-7 px-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-lg text-[10px] flex items-center gap-1 transition shadow-3xs cursor-pointer"
                          title="فتح العيادة الإلكترونية EMR وإدارة الزيارات والروشتات"
                        >
                          <Stethoscope className="w-3 h-3" />
                          فتح EMR
                        </button>
                      )}
                      <button
                        onClick={() => handlePatientClick(p, isToday ? 'today' : 'archive')}
                        className="h-7 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-black rounded-lg text-[10px] flex items-center gap-1 transition select-none cursor-pointer"
                        title="الملف المختصر"
                      >
                        <Eye className="w-3" />
                        الملف الطبي
                      </button>
                      <button
                        onClick={() => {
                          openEditModal(p);
                        }}
                        className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg hover:text-slate-800 transition cursor-pointer"
                        title="تعديل بيانات المريض"
                      >
                        <Edit className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )})}
              </div>
            )}

            {/* 2. Lab Portal Patient Matches 🧪 */}
            {searchResults.labMatches.length > 0 && (
              <div className="space-y-1 pt-2">
                <div className="flex items-center gap-1.5 px-2.5 pb-1 text-purple-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse"></span>
                  <span className="text-[10px] font-black">مرضى معمل الفجر للتحاليل ({searchResults.labMatches.length}) 🧪</span>
                </div>
                {searchResults.labMatches.map((record, lIdx) => {
                  const hasDebt = record.remainingAmount > 0;
                  return (
                    <div key={record.id ? `quick-lab-${record.id}-${lIdx}` : `quick-lab-idx-${lIdx}`} className="group flex items-center justify-between p-2.5 hover:bg-slate-50 rounded-xl border border-transparent hover:border-slate-100 transition duration-150">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-purple-50 text-purple-700 flex items-center justify-center font-bold text-xs shrink-0">
                          <FileText className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-black text-slate-800 truncate">{record.patientName}</p>
                          <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 font-bold mt-0.5">
                            <span className="text-purple-700 bg-purple-50 px-1 py-0.5 rounded-sm truncate max-w-[150px]" title={record.tests}>
                              {record.tests}
                            </span>
                            <span className="text-slate-400">|</span>
                            <span>{record.date}</span>
                            {hasDebt ? (
                              <span className="bg-rose-50 border border-rose-200 text-rose-600 px-1.5 py-0.5 rounded-xs font-bold text-[9px]">
                                مديونية: {record.remainingAmount} ج.م
                              </span>
                            ) : (
                              <span className="bg-emerald-50 text-emerald-600 px-1.5 py-0.5 rounded-xs font-bold text-[9px]">
                                مسدد بالكامل
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 opacity-100 md:opacity-0 group-hover:opacity-100 transition duration-150">
                        {onOpenEmrWorkspace && (
                          <button
                            type="button"
                            onClick={() => {
                              const pName = (record?.patientName || '').trim();
                              if (pName) {
                                onOpenEmrWorkspace(String((p as any)?.patientId || p?.id || '').trim());
                              }
                              handleClear();
                            }}
                            className="h-7 px-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-lg text-[10px] flex items-center gap-1 transition shadow-3xs cursor-pointer"
                            title="فتح العيادة الإلكترونية EMR وإدارة الزيارات والروشتات"
                          >
                            <Stethoscope className="w-3 h-3" />
                            فتح EMR
                          </button>
                        )}
                        <button
                          onClick={() => handleLabRecordClick(record)}
                          className={`h-7 px-2.5 ${hasDebt ? 'bg-rose-500 hover:bg-rose-600 text-white' : 'bg-purple-50 hover:bg-purple-100 text-purple-700'} font-black rounded-lg text-[10px] flex items-center gap-1 transition select-none cursor-pointer`}
                          title="عرض ملف التحاليل وسداد الديون"
                        >
                          <CreditCard className="w-3" />
                          {hasDebt ? 'سداد المديونية' : 'تفاصيل التحاليل'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 3. Appointment Matches */}
            {searchResults.appointmentMatches.length > 0 && (
              <div className="space-y-1 pt-2">
                <div className="flex items-center gap-1.5 px-2.5 pb-1 text-indigo-900">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                  <span className="text-[10px] font-black">جدول الحجوزات والمواعيد ({searchResults.appointmentMatches.length})</span>
                </div>
                {searchResults.appointmentMatches.map((app, aIdx) => (
                  <div key={app.id ? `quick-app-${app.id}-${aIdx}` : `quick-app-idx-${aIdx}`} className="group flex items-center justify-between p-2.5 hover:bg-slate-50 rounded-xl border border-transparent hover:border-slate-100 transition duration-150">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0">
                        <Calendar className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-800 truncate">{app.patientName}</p>
                        <div className="flex items-center gap-3 text-[10px] text-slate-500 font-bold mt-0.5">
                          {app.phone && (
                            <span className="flex items-center gap-0.5">
                              <Phone className="w-2.5 h-2.5 text-slate-400" />
                              {app.phone}
                            </span>
                          )}
                          <span className="text-indigo-600">
                            {app.dateTime.split('T')[0]} {app.dateTime.split('T')[1]?.slice(0, 5) || ''}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 opacity-100 md:opacity-0 group-hover:opacity-100 transition duration-150">
                      {onOpenEmrWorkspace && (
                        <button
                          type="button"
                          onClick={() => {
                            const pName = (app?.patientName || '').trim();
                            if (pName) {
                              onOpenEmrWorkspace(String((p as any)?.patientId || p?.id || '').trim());
                            }
                            handleClear();
                          }}
                          className="h-7 px-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-lg text-[10px] flex items-center gap-1 transition shadow-3xs cursor-pointer"
                          title="فتح العيادة الإلكترونية EMR وإدارة الزيارات والروشتات"
                        >
                          <Stethoscope className="w-3 h-3" />
                          فتح EMR
                        </button>
                      )}
                      <button
                        onClick={() => handleAppointmentClick(app)}
                        className="h-7 px-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-black rounded-lg text-[10px] flex items-center gap-1 transition select-none cursor-pointer"
                      >
                        <Eye className="w-3" />
                        عرض الحجز
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}


          </div>
        </div>
      )}

      {/* 🧪 LIVE LAB PATIENT MEDICAL FILE & DEBT SETTLEMENT MODAL */}
      {selectedLabRecord && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[9999] p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg border border-slate-200 shadow-2xl overflow-hidden flex flex-col text-right animate-scaleUp">
            
            {/* Header */}
            <div className="bg-purple-900 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-purple-200" />
                <h3 className="text-base font-black">الملف المالي والطبي لمرضى المعمل 🧪</h3>
              </div>
              <button 
                onClick={() => setSelectedLabRecord(null)}
                className="text-white/80 hover:text-white p-1 hover:bg-white/10 rounded-full transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 overflow-y-auto max-h-[80vh]">
              {/* Success Alert inside modal */}
              {successToast && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold p-3 rounded-lg flex items-center gap-2 animate-fadeIn">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{successToast}</span>
                </div>
              )}

              {/* Patient Basic Info */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-150 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-500 font-bold">اسم المريض:</span>
                  <span className="text-sm font-black text-slate-800">{selectedLabRecord.patientName}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-500 font-bold">تاريخ التسجيل:</span>
                  <span className="text-xs font-bold text-slate-600">{selectedLabRecord.date} ({selectedLabRecord.registrationTime.split('T')[1]?.slice(0, 5) || ''})</span>
                </div>
                <div className="border-t border-slate-200 pt-3">
                  <span className="text-xs text-slate-500 font-bold block mb-1">الفحوصات والتحاليل المطلوبة:</span>
                  <div className="bg-white border border-slate-200 p-2.5 rounded text-xs font-black text-purple-800 text-right">
                    {selectedLabRecord.tests}
                  </div>
                </div>
              </div>

              {/* Cost Summary Info */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
                  <span className="text-[10px] text-slate-500 font-bold block mb-1">المبلغ النهائي</span>
                  <strong className="text-xs font-black text-slate-800">{selectedLabRecord.finalAmount.toLocaleString()} ج.م</strong>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
                  <span className="text-[10px] text-slate-500 font-bold block mb-1">المدفوع نقداً</span>
                  <strong className="text-xs font-black text-emerald-700">{selectedLabRecord.paidAmount.toLocaleString()} ج.م</strong>
                </div>
                <div className={`rounded-xl p-3 text-center border ${selectedLabRecord.remainingAmount > 0 ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
                  <span className="text-[10px] font-bold block mb-1">المديونية المتبقية</span>
                  <strong className="text-xs font-black">{selectedLabRecord.remainingAmount.toLocaleString()} ج.م</strong>
                </div>
              </div>

              {/* Action - Settlement Section */}
              {selectedLabRecord.remainingAmount > 0 ? (
                <div className="border-t border-slate-200 pt-5 space-y-4">
                  <div className="flex items-center gap-2 text-rose-800 mb-1">
                    <Coins className="w-4 h-4" />
                    <h4 className="text-xs font-black">بوابة تحصيل وسداد المديونية المتبقية</h4>
                  </div>

                  <div className="bg-rose-50/50 border border-rose-100 rounded-xl p-4 space-y-4">
                    {/* Custom Payment Input */}
                    <div className="flex items-center gap-3">
                      <div className="flex-1">
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">المبلغ المراد تحصيله وسداده الآن:</label>
                        <div className="relative">
                          <input dir="rtl"
                            type="number"
                            value={settleAmount}
                            onChange={(e) => setSettleAmount(e.target.value)}
                            max={selectedLabRecord.remainingAmount}
                            min="1"
                            placeholder="مثال: 100"
                            className="w-full h-10 pr-3 pl-12 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-hidden"
                          />
                          <span className="absolute left-3 inset-y-0 flex items-center text-[10px] text-slate-400 font-bold pointer-events-none">ج.م</span>
                        </div>
                      </div>

                      <button
                        onClick={handleSaveSettleDebt}
                        disabled={!settleAmount || parseFloat(settleAmount) <= 0}
                        className="h-10 px-5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg transition shrink-0 cursor-pointer"
                      >
                        سداد المبلغ المحدد
                      </button>
                    </div>

                    <div className="relative flex py-2 items-center">
                      <div className="flex-grow border-t border-slate-200"></div>
                      <span className="flex-shrink mx-4 text-[9px] text-slate-400 font-black">أو سداد فوري كامل</span>
                      <div className="flex-grow border-t border-slate-200"></div>
                    </div>

                    {/* Quick settle full button */}
                    <button
                      onClick={handleSettleFullDebt}
                      className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-lg transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                    >
                      <CreditCard className="w-4 h-4" />
                      سداد كامل المديونية المتبقية فوراً ({selectedLabRecord.remainingAmount.toLocaleString()} ج.م)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center space-y-2 pt-6">
                  <CheckCircle className="w-10 h-10 text-emerald-600 mx-auto" />
                  <h4 className="text-xs font-black text-emerald-900">حالة الفاتورة: مسددة بالكامل</h4>
                  <p className="text-[10px] text-emerald-700 font-bold">لا توجد أي مستحقات مالية أو مديونيات معلقة على هذا الفحص المخبري.</p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setSelectedLabRecord(null)}
                className="h-9 px-4 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs rounded-lg transition cursor-pointer"
              >
                إغلاق النافذة
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Edit Patient Info Modal */}
      {editModalPatient && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[9999] p-4 font-sans text-right">
          <div className="bg-white rounded-2xl w-full max-w-sm border border-slate-200 shadow-2xl overflow-hidden flex flex-col animate-scaleUp">
            
            <div className="bg-indigo-900 text-white px-5 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit className="w-4 h-4 text-indigo-200" />
                <h3 className="text-sm font-black">تعديل بيانات المريض</h3>
              </div>
              <button 
                onClick={() => setEditModalPatient(null)}
                className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            <form onSubmit={submitEdit} className="p-5 space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">اسم المريض</label>
                <input 
                  type="text" 
                  value={editForm.name}
                  onChange={(e) => setEditForm(prev => ({...prev, name: e.target.value}))}
                  required
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-hidden"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">العمر / السن</label>
                  <input 
                    type="text" 
                    value={editForm.age}
                    onChange={(e) => setEditForm(prev => ({...prev, age: e.target.value}))}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">الجنس</label>
                  <select 
                    value={editForm.gender}
                    onChange={(e) => setEditForm(prev => ({...prev, gender: e.target.value}))}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-hidden"
                  >
                    <option value="male">ذكر</option>
                    <option value="female">أنثى</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">رقم الهاتف (اختياري)</label>
                <input 
                  type="tel" 
                  value={editForm.phone}
                  onChange={(e) => setEditForm(prev => ({...prev, phone: e.target.value}))}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-hidden"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditModalPatient(null)}
                  className="h-9 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition shadow-xs cursor-pointer"
                >
                  حفظ التعديلات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
});
