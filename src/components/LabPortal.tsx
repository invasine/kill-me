// @ts-nocheck
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Beaker, 
  Search, 
  Plus, 
  Trash2, 
  Printer, 
  DollarSign, 
  Percent, 
  CreditCard, 
  FileText, 
  X, 
  TrendingUp, 
  Calendar,
  CheckCircle,
  HelpCircle,
  User,
  Info,
  Layers,
  BookOpen,
  Check,
  Sparkles,
  ChevronDown,
  Filter,
  Lock,
  ShieldAlert,
  Pencil
} from 'lucide-react';
import { LabRecord, ExpenseItem, Patient } from '../types';
import { LAB_TESTS_REFERENCE, LabTestData } from './labTestsData';
import { MabarraLabExpensesWidget } from './MabarraLabExpensesWidget';
import { normalizeArabicSearchText } from '../utils';

interface LabPortalProps {
  patients?: Patient[];
  labRecords: LabRecord[];
  onAddRecord: (record: Omit<LabRecord, 'id' | 'registrationTime'>) => void;
  onDeleteRecord: (id: string) => void;
  onUpdateRecordPayment: (id: string, paidAmount: number) => void;
  onUpdateRecord: (record: LabRecord) => void;
  selectedDate: string;
  userRole: 'admin' | 'secretariat';
  customLabName: string;
  labTestsCatalog: LabTestData[];
  labViewPermission: 'all' | 'admin_only';
  labEditPermission: 'all' | 'admin_only';
  labDeletePermission: 'all' | 'admin_only';
  labModifyRecordPermission: 'all' | 'admin_only';
  showToast?: (msg: string) => void;
  expenseItems: ExpenseItem[];
  onSaveMabarraExpenses: (morningAmount: number, eveningAmount: number) => void;
}

export const LabPortal: React.FC<LabPortalProps> = React.memo(({
  patients = [],
  labRecords,
  onAddRecord,
  onDeleteRecord,
  onUpdateRecordPayment,
  onUpdateRecord,
  selectedDate,
  userRole,
  customLabName,
  labTestsCatalog,
  labViewPermission,
  labEditPermission,
  labDeletePermission,
  labModifyRecordPermission,
  showToast,
  expenseItems,
  onSaveMabarraExpenses
}) => {
  // Local state for recording test
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [tests, setTests] = useState('');
  const [totalAmount, setTotalAmount] = useState<number | ''>('');
  const [discountPercentage, setDiscountPercentage] = useState<number>(0);
  const [discountPctStr, setDiscountPctStr] = useState('0');
  const [discountAmtStr, setDiscountAmtStr] = useState('0');
  const [paidAmount, setPaidAmount] = useState<number | ''>('');

  // Local state for editing a record
  const [editingRecord, setEditingRecord] = useState<LabRecord | null>(null);
  const [inlineEditingPatientId, setInlineEditingPatientId] = useState<string | null>(null);
  const [inlineEditingPatientName, setInlineEditingPatientName] = useState<string>('');
  const [isSettledDebtsModalOpen, setIsSettledDebtsModalOpen] = useState(false);
  const [editPatientName, setEditPatientName] = useState('');
  const [editPatientPhone, setEditPatientPhone] = useState('');
  const [editTests, setEditTests] = useState('');
  const [editTotalAmount, setEditTotalAmount] = useState<number | ''>('');
  const [editDiscountPercentage, setEditDiscountPercentage] = useState<number>(0);
  const [editDiscountPctStr, setEditDiscountPctStr] = useState('0');
  const [editDiscountAmtStr, setEditDiscountAmtStr] = useState('0');
  const [editPaidAmount, setEditPaidAmount] = useState<number | ''>('');
  const [editDate, setEditDate] = useState('');

  // Sync Create Record discount strings when totalAmount changes
  useEffect(() => {
    const rawTotal = typeof totalAmount === 'number' ? totalAmount : 0;
    const amt = (discountPercentage / 100) * rawTotal;
    const formattedAmt = amt % 1 === 0 ? amt.toString() : Number(amt.toFixed(2)).toString();
    setDiscountAmtStr(formattedAmt);
    setDiscountPctStr(discountPercentage % 1 === 0 ? discountPercentage.toString() : Number(discountPercentage.toFixed(2)).toString());
  }, [totalAmount]);

  // Sync Edit Record discount strings when editTotalAmount changes
  useEffect(() => {
    const total = typeof editTotalAmount === 'number' ? editTotalAmount : 0;
    const amt = (editDiscountPercentage / 100) * total;
    const formattedAmt = amt % 1 === 0 ? amt.toString() : Number(amt.toFixed(2)).toString();
    setEditDiscountAmtStr(formattedAmt);
    setEditDiscountPctStr(editDiscountPercentage % 1 === 0 ? editDiscountPercentage.toString() : Number(editDiscountPercentage.toFixed(2)).toString());
  }, [editTotalAmount]);

  const handlePctChange = (valStr: string) => {
    setDiscountPctStr(valStr);
    const parsedPct = parseFloat(valStr);
    if (!isNaN(parsedPct) && parsedPct >= 0) {
      setDiscountPercentage(parsedPct);
      const rawTotal = typeof totalAmount === 'number' ? totalAmount : 0;
      const amt = (parsedPct / 100) * rawTotal;
      const formattedAmt = amt % 1 === 0 ? amt.toString() : Number(amt.toFixed(2)).toString();
      setDiscountAmtStr(formattedAmt);
    } else {
      setDiscountPercentage(0);
      setDiscountAmtStr('0');
    }
  };

  const handleAmtChange = (valStr: string) => {
    setDiscountAmtStr(valStr);
    const parsedAmt = parseFloat(valStr);
    const rawTotal = typeof totalAmount === 'number' ? totalAmount : 0;
    if (!isNaN(parsedAmt) && parsedAmt >= 0) {
      if (rawTotal > 0) {
        const pct = (parsedAmt / rawTotal) * 100;
        setDiscountPercentage(pct);
        const formattedPct = pct % 1 === 0 ? pct.toString() : Number(pct.toFixed(2)).toString();
        setDiscountPctStr(formattedPct);
      } else {
        setDiscountPercentage(0);
        setDiscountPctStr('0');
      }
    } else {
      setDiscountPercentage(0);
      setDiscountPctStr('0');
    }
  };

  const handlePresetDiscount = (perc: number) => {
    setDiscountPercentage(perc);
    setDiscountPctStr(perc.toString());
    const rawTotal = typeof totalAmount === 'number' ? totalAmount : 0;
    const amt = (perc / 100) * rawTotal;
    const formattedAmt = amt % 1 === 0 ? amt.toString() : Number(amt.toFixed(2)).toString();
    setDiscountAmtStr(formattedAmt);
  };

  const handleEditPctChange = (valStr: string) => {
    setEditDiscountPctStr(valStr);
    const parsedPct = parseFloat(valStr);
    if (!isNaN(parsedPct) && parsedPct >= 0) {
      setEditDiscountPercentage(parsedPct);
      const total = typeof editTotalAmount === 'number' ? editTotalAmount : 0;
      const amt = (parsedPct / 100) * total;
      const formattedAmt = amt % 1 === 0 ? amt.toString() : Number(amt.toFixed(2)).toString();
      setEditDiscountAmtStr(formattedAmt);
    } else {
      setEditDiscountPercentage(0);
      setEditDiscountAmtStr('0');
    }
  };

  const handleEditAmtChange = (valStr: string) => {
    setEditDiscountAmtStr(valStr);
    const parsedAmt = parseFloat(valStr);
    const total = typeof editTotalAmount === 'number' ? editTotalAmount : 0;
    if (!isNaN(parsedAmt) && parsedAmt >= 0) {
      if (total > 0) {
        const pct = (parsedAmt / total) * 100;
        setEditDiscountPercentage(pct);
        const formattedPct = pct % 1 === 0 ? pct.toString() : Number(pct.toFixed(2)).toString();
        setEditDiscountPctStr(formattedPct);
      } else {
        setEditDiscountPercentage(0);
        setEditDiscountPctStr('0');
      }
    } else {
      setEditDiscountPercentage(0);
      setEditDiscountPctStr('0');
    }
  };

  const editFinalAmount = useMemo(() => {
    const total = typeof editTotalAmount === 'number' ? editTotalAmount : 0;
    return Math.round(total * (1 - editDiscountPercentage / 100));
  }, [editTotalAmount, editDiscountPercentage]);

  const editRemainingAmount = useMemo(() => {
    const paid = typeof editPaidAmount === 'number' ? editPaidAmount : 0;
    return Math.max(0, editFinalAmount - paid);
  }, [editFinalAmount, editPaidAmount]);

  const handleStartEdit = (record: LabRecord) => {
    setEditingRecord(record);
    setEditPatientName(record.patientName);
    setEditPatientPhone(record.phone || '');
    setEditTests(record.tests);
    setEditTotalAmount(record.totalAmount);
    setEditDiscountPercentage(record.discountPercentage);
    setEditPaidAmount(record.paidAmount);
    setEditDate(record.date || '');

    // Initialize string states
    setEditDiscountPctStr(record.discountPercentage.toString());
    const amt = (record.discountPercentage / 100) * record.totalAmount;
    const formattedAmt = amt % 1 === 0 ? amt.toString() : Number(amt.toFixed(2)).toString();
    setEditDiscountAmtStr(formattedAmt);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    if (!editPatientName.trim()) return;
    if (!editTests.trim()) return;
    const finalTotal = typeof editTotalAmount === 'number' ? editTotalAmount : 0;
    if (finalTotal <= 0) return;

    // Detect if this edit settled an outstanding debt
    const wasDebtBefore = (editingRecord.remainingAmount || 0) > 0;
    const isPaidInFullNow = editRemainingAmount === 0;
    const newPaidVal = typeof editPaidAmount === 'number' ? editPaidAmount : 0;
    const hasIncreasedPayment = newPaidVal > (editingRecord.paidAmount || 0);

    let isSettled = editingRecord.isSettled;
    let settledAmount = editingRecord.settledAmount;
    let settlementDate = editingRecord.settlementDate;
    let previousPaidAmount = editingRecord.previousPaidAmount;

    if (wasDebtBefore && isPaidInFullNow && hasIncreasedPayment) {
      isSettled = true;
      settledAmount = editFinalAmount - (editingRecord.paidAmount || 0);
      settlementDate = editDate || selectedDate || getLocalDateString(new Date());
      previousPaidAmount = editingRecord.paidAmount;
      if (showToast) {
        showToast(`🔬 تم سداد وتسوية كامل دين الفحص للمريض "${editPatientName.trim()}" بقيمة ${settledAmount} ج.م.`);
      }
    } else if (!isPaidInFullNow) {
      // If there is still a remaining amount, clear the settlement status
      isSettled = false;
      settledAmount = 0;
      settlementDate = undefined;
      previousPaidAmount = undefined;
    }

    onUpdateRecord({
      ...editingRecord,
      patientName: editPatientName.trim(),
      phone: editPatientPhone.trim() || undefined,
      tests: editTests.trim(),
      totalAmount: finalTotal,
      discountPercentage: editDiscountPercentage,
      finalAmount: editFinalAmount,
      paidAmount: newPaidVal,
      remainingAmount: editRemainingAmount,
      date: editDate || editingRecord.date,
      registrationTime: editingRecord.date !== editDate ? `${editDate}T12:00:00.000Z` : editingRecord.registrationTime,
      isSettled,
      settledAmount,
      settlementDate,
      previousPaidAmount
    });

    setEditingRecord(null);
  };

  // Selected tests from the official reference table
  const [selectedReferenceTests, setSelectedReferenceTests] = useState<LabTestData[]>([]);
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('');
  const [showCatalogDropdown, setShowCatalogDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowCatalogDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Synchronize filterDate with selectedDate so dashboard displays the selected day by default
  useEffect(() => {
    if (selectedDate) {
      setFilterDate(selectedDate);
    }
  }, [selectedDate]);

  
  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'unpaid' | 'paid'>('all');
  
  // Print receipt state

  // Auto Calculations
  const calculatedFinalAmount = useMemo(() => {
    const rawTotal = typeof totalAmount === 'number' ? totalAmount : 0;
    const desc = (discountPercentage / 100) * rawTotal;
    return Math.max(0, Math.round(rawTotal - desc));
  }, [totalAmount, discountPercentage]);

  const calculatedRemainingAmount = useMemo(() => {
    const rawPaid = typeof paidAmount === 'number' ? paidAmount : 0;
    return Math.max(0, calculatedFinalAmount - rawPaid);
  }, [calculatedFinalAmount, paidAmount]);

  const handleSelectReferenceTest = (test: LabTestData) => {
    const alreadySelected = selectedReferenceTests.some(t => t.no === test.no);
    let newSelected: LabTestData[];
    if (alreadySelected) {
      newSelected = selectedReferenceTests.filter(t => t.no !== test.no);
    } else {
      newSelected = [...selectedReferenceTests, test];
    }
    
    setSelectedReferenceTests(newSelected);

    const newTestsString = newSelected.map(t => t.name).join(' + ');
    setTests(newTestsString);

    const newTotalSum = newSelected.reduce((sum, t) => sum + t.price, 0);
    setTotalAmount(newTotalSum);
  };

  const handleRemoveReferenceTest = (testNo: number) => {
    const newSelected = selectedReferenceTests.filter(t => t.no !== testNo);
    setSelectedReferenceTests(newSelected);
    const newTestsString = newSelected.map(t => t.name).join(' + ');
    setTests(newTestsString);
    const newTotalSum = newSelected.reduce((sum, t) => sum + t.price, 0);
    setTotalAmount(newTotalSum);
  };

  const handleClearAllReferenceTests = () => {
    setSelectedReferenceTests([]);
    setTests('');
    setTotalAmount('');
  };

  // Filtered catalog tests matching catalogSearchQuery
  const filteredCatalog = useMemo(() => {
    const query = catalogSearchQuery.trim().toLowerCase();
    if (!query) {
      return labTestsCatalog.slice(0, 15);
    }
    return labTestsCatalog.filter(
      t => t.name.toLowerCase().includes(query) ||
           (t.remarks && t.remarks.toLowerCase().includes(query)) ||
           String(t.no) === query
    );
  }, [catalogSearchQuery, labTestsCatalog]);

  // Submission handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName.trim()) return;
    if (!tests.trim()) return;
    const finalTotal = typeof totalAmount === 'number' ? totalAmount : 0;
    if (finalTotal <= 0) return;

    onAddRecord({
      patientName: patientName.trim(),
      phone: patientPhone.trim() || undefined,
      tests: tests.trim(),
      totalAmount: finalTotal,
      discountPercentage: discountPercentage,
      finalAmount: calculatedFinalAmount,
      paidAmount: typeof paidAmount === 'number' ? paidAmount : 0,
      remainingAmount: calculatedRemainingAmount,
      date: selectedDate || getLocalDateString(new Date())
    });

    // Reset inputs
    setPatientName('');
    setPatientPhone('');
    setTests('');
    setTotalAmount('');
    setDiscountPercentage(0);
    setDiscountPctStr('0');
    setDiscountAmtStr('0');
    setPaidAmount('');
    setSelectedReferenceTests([]);
    setCatalogSearchQuery('');
  };

  // Lab general stats (filtered by selectedDate/filterDate)
  const stats = useMemo(() => {
    const targetDate = filterDate || selectedDate;
    
    // 1. Records created on the target date
    const recordsCreatedOnDate = labRecords.filter(r => !targetDate || r.date === targetDate);
    
    const totals = recordsCreatedOnDate.reduce((sum, r) => sum + (r.totalAmount || 0), 0);
    const finals = recordsCreatedOnDate.reduce((sum, r) => sum + (r.finalAmount || 0), 0);
    const discounts = totals - finals;
    const remaining = recordsCreatedOnDate.reduce((sum, r) => sum + (r.remainingAmount || 0), 0);

    // 2. Cash physically collected on target date (incorporating late settlements into their actual payment day)
    const paids = labRecords.reduce((sum, r) => {
      let amt = 0;
      if (!targetDate) {
        // If there is no date filter, simply return cumulative total paid amounts
        return sum + (r.paidAmount || 0);
      }
      
      // Part A: Initial payment made on the day of creating the analysis
      if (r.date === targetDate) {
        const initialPaid = r.paidAmount - (r.isSettled && r.settlementDate !== r.date ? (r.settledAmount || 0) : 0);
        amt += initialPaid;
      }
      
      // Part B: Late settlement payment made on this target date
      if (r.isSettled && r.settlementDate === targetDate && r.settlementDate !== r.date) {
        amt += (r.settledAmount || 0);
      }
      
      return sum + amt;
    }, 0);

    return {
      count: recordsCreatedOnDate.length,
      totals,
      finals,
      paids,
      remaining,
      discounts
    };
  }, [labRecords, filterDate, selectedDate]);

  // Filtered Records (defaults to selectedDate/filterDate)
  const filteredRecords = useMemo(() => {
    const isAllDates = filterDate === 'all';
    const targetDate = filterDate && filterDate !== 'all' ? filterDate : (isAllDates ? null : selectedDate);
    
    // Normalize search query
    const normSearchQuery = normalizeArabicSearchText(searchTerm);
    const searchTerms = normSearchQuery.split(' ').filter(Boolean);

    return labRecords.filter(r => {
      // Date filter
      const matchDate = targetDate ? r.date === targetDate : true;
      const matchSettlement = targetDate ? (r.settlementDate === targetDate && r.date !== targetDate) : false;
      if (!matchDate && !matchSettlement) return false;

      // Payment Status filter
      if (paymentFilter === 'unpaid' && r.remainingAmount <= 0) return false;
      if (paymentFilter === 'paid' && r.remainingAmount > 0) return false;

      // Text filter
      if (searchTerms.length === 0) return true;

      const normPatientName = normalizeArabicSearchText(r.patientName);
      const normTests = normalizeArabicSearchText(r.tests);
      const combinedText = `${normPatientName} ${normTests}`;

      return searchTerms.every(term => combinedText.includes(term));
    });
  }, [labRecords, searchTerm, filterDate, selectedDate, paymentFilter]);

  // Handle Quick Settle Debt
  const handleQuickSettle = (record: LabRecord) => {
    if (record.remainingAmount <= 0) return;
    const newPaidAmount = record.paidAmount + record.remainingAmount;
    const todayStr = selectedDate || getLocalDateString(new Date());
    onUpdateRecord({
      ...record,
      paidAmount: newPaidAmount,
      remainingAmount: 0,
      isSettled: true,
      settledAmount: record.remainingAmount,
      settlementDate: todayStr,
      previousPaidAmount: record.paidAmount
    });
    if (showToast) {
      showToast('💵 تم تحصيل وتسوية الديون الآجلة للفحص بنجاح.');
    }
  };

  // Handle Undo Settle (Revert settlement)
  const handleUndoSettle = (record: LabRecord) => {
    if (userRole !== 'admin') {
      if (showToast) {
        showToast('🔒 عذراً، التراجع عن تسوية الديون مقتصر على حساب المدير والأدمن فقط.');
      }
      return;
    }
    const restoredPaid = record.previousPaidAmount !== undefined ? record.previousPaidAmount : 0;
    const restoredRemaining = Math.max(0, record.finalAmount - restoredPaid);
    onUpdateRecord({
      ...record,
      paidAmount: restoredPaid,
      remainingAmount: restoredRemaining,
      isSettled: false,
      settledAmount: 0,
      settlementDate: undefined,
      previousPaidAmount: undefined
    });
    if (showToast) {
      showToast('↩️ تم التراجع عن تسوية دين المريض وإعادته كدين مستحق.');
    }
  };

  // 1. Enforce View Permissions (Lock Screen)
  const isViewLocked = userRole === 'secretariat' && labViewPermission === 'admin_only';
  if (isViewLocked) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 animate-fadeIn text-right" style={{ direction: 'rtl' }}>
        <div className="bg-rose-50 border border-rose-200 rounded-3xl p-8 max-w-md w-full text-center space-y-6 shadow-xs">
          <div className="mx-auto w-16 h-16 bg-rose-100 rounded-full flex items-center justify-center text-rose-650">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h3 className="text-base font-black text-slate-900">بوابة التحاليل مغلقة ومحمية بكلمة مرور المدير 🔒</h3>
            <p className="text-xs text-slate-500 leading-relaxed font-semibold">
              لقد قام مدير النظام بتقييد صلاحية عرض بوابة معمل التحاليل وسجلات المقاصة المالية وحصرها بالمدير الطبي فقط لضمان السرية والأمان المالي الكامل.
            </p>
          </div>
          <div className="bg-white border border-rose-150 p-4 rounded-2xl flex items-center gap-3 text-right">
            <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0" />
            <span className="text-[10px] text-slate-600 font-bold leading-relaxed">
              إذا كنت تملك تصريحاً رسمياً، يرجى الطلب من الطبيب تعديل صلاحيات بوابة معمل التحاليل من "إعدادات المختبر" في لوحة التحكم الرئيسية للعيادة.
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6" style={{ direction: 'rtl' }}>
      
      {/* Dynamic Statistics KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        
        {/* KPI 1: Active Cases count */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-3xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 font-sans">إجمالي الفحوصات المسجلة</span>
            <span className="p-1 px-2 rounded-lg bg-indigo-50 text-indigo-600 font-black text-xs font-mono">
              {stats.count} معاملين
            </span>
          </div>
          <div className="mt-2.5">
            <span className="text-2xl font-black text-indigo-950 font-mono">{stats.count}</span>
            <span className="text-xs text-slate-400 font-bold mr-1.5 font-sans">عمليات تحليلية</span>
          </div>
          <div className="border-t border-slate-100 mt-2.5 pt-2 flex items-center justify-between text-[10px] text-slate-400 font-medium">
            <span>مسجلة بقاعدة بيانات {customLabName}</span>
            <Beaker className="w-3.5 h-3.5 text-indigo-400" />
          </div>
        </div>

        {/* KPI 2: Total Test Sales */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-3xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 font-sans">صافي الفواتير المصدرة</span>
            <span className="p-1 px-2 rounded-lg bg-amber-50 text-amber-600 font-black text-[10px] font-sans">
              خصومات: {stats.discounts.toLocaleString()} ج.م
            </span>
          </div>
          <div className="mt-2.5">
            <span className="text-2xl font-black text-slate-900 font-mono">{stats.finals.toLocaleString()}</span>
            <span className="text-xs text-slate-500 font-bold mr-1 font-sans">ج.م</span>
          </div>
          <div className="border-t border-slate-105 border-slate-100 mt-2.5 pt-2 flex items-center justify-between text-[10px] text-slate-400 font-medium">
            <span>الإجمالي بعد تطبيق شروط الخصم</span>
            <Percent className="w-3.5 h-3.5 text-amber-500" />
          </div>
        </div>

        {/* KPI 3: Cash Collected */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-3xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 font-sans">المستلم الفعلي كاش (الخزينة)</span>
            <span className="p-1 px-2 rounded-lg bg-emerald-55 bg-emerald-50 text-emerald-600 font-black text-xs font-sans">
              سيولة حرة
            </span>
          </div>
          <div className="mt-2.5">
            <span className="text-2xl font-black text-emerald-700 font-mono">{stats.paids.toLocaleString()}</span>
            <span className="text-xs text-emerald-600 font-bold mr-1 font-sans">ج.م</span>
          </div>
          <div className="border-t border-slate-100 mt-2.5 pt-2 flex items-center justify-between text-[10px] text-slate-400 font-medium">
            <span>حجم التحصيل الكاش المتوفر بالمعمل</span>
            <DollarSign className="w-3.5 h-3.5 text-emerald-555 text-emerald-500" />
          </div>
        </div>

        {/* KPI 4: Pending debts */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-3xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 font-sans">الآجل والمتبقي للتحصيل</span>
            {stats.remaining > 0 && (
              <span className="p-1 px-2 rounded-lg bg-rose-50 text-rose-600 font-bold text-[9px] font-sans animate-pulse">
                ذمم معلقة ⚠️
              </span>
            )}
          </div>
          <div className="mt-2.5">
            <span className="text-2xl font-black text-rose-650 font-mono">{stats.remaining.toLocaleString()}</span>
            <span className="text-xs text-rose-550 font-bold mr-1 font-sans">ج.م</span>
          </div>
          <div className="border-t border-slate-100 mt-2.5 pt-2 flex items-center justify-between text-[10px] text-slate-400 font-medium">
            <span>مستحقات على المرضى لم تسدد بعد</span>
            <CreditCard className="w-3.5 h-3.5 text-rose-400" />
          </div>
        </div>

      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 md:grid-cols-12 lg:grid-cols-12 gap-5 items-start">
        
        {/* RIGHT COLUMN: Book/Register Lab Patient Tests Form (Span 4) */}
        <div className="sm:col-span-4 md:col-span-4 lg:col-span-4 space-y-4">
          <div className="bg-white border border-slate-300 rounded shadow-xs p-5 space-y-4">
          {userRole === 'secretariat' && labEditPermission === 'admin_only' ? (
            <div className="flex flex-col items-center justify-center text-center py-12 space-y-4">
              <div className="p-3.5 bg-rose-50 text-rose-600 rounded-full">
                <Lock className="w-8 h-8" />
              </div>
              <div className="space-y-1.5 px-2">
                <h4 className="text-xs font-black text-slate-800">التسجيل المالي والتحاليل محظور 🔒</h4>
                <p className="text-[10px] text-slate-450 font-semibold leading-relaxed">لقد تم قصر تسجيل التحاليل والخصومات الطبية وصافي المقاصة على حساب الإدارة والمدير الطبي فقط لضمان سلامة الأرقام المالية.</p>
              </div>
            </div>
          ) : (
            <>
              <div className="border-b border-slate-200 pb-3 flex items-center gap-2">
                <div className="bg-indigo-50 p-1.5 rounded text-indigo-700">
                  <Beaker className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-800">تسجيل وتدوين فحص جديد 📝</h3>
                  <p className="text-[10px] text-slate-400 font-sans mt-0.5">{customLabName}</p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
            
            {/* Patient Name */}
            <div>
              <label className="block text-[11px] font-black text-slate-650 mb-1.5">اسم المريض ثلاثي 👤</label>
              <div className="relative">
                <span className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400">
                  <User className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  required
                  placeholder="مثال: محمد أحمد عبد الرحمن"
                  value={patientName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPatientName(val);
                    if (val.trim()) {
                      const existing = labRecords.find(r => r.patientName === val.trim() && r.phone) || patients.find(p => p.name === val.trim() && p.phone);
                      if (existing && existing.phone && !patientPhone) {
                        setPatientPhone(existing.phone);
                      }
                    }
                  }}
                  list="lab-patient-names"
                  className="w-full bg-slate-50 hover:bg-slate-100 focus:bg-white text-xs border border-slate-300 rounded px-3.5 py-2.5 pr-9 font-sans transition focus:outline-hidden focus:ring-1 focus:ring-indigo-500 font-bold text-slate-700 placeholder-slate-400"
                />
                <datalist id="lab-patient-names">
                  {Array.from(new Set([...labRecords.map(r => r?.patientName), ...patients.map(p => p?.name)]))
                    .filter(Boolean)
                    .map((name, i) => (
                      <option key={`lab-pat-${name}-${i}`} value={name as string} />
                    ))}
                </datalist>
              </div>
            </div>

            {/* Patient Phone */}
            <div>
              <label className="block text-[11px] font-black text-slate-650 mb-1.5">رقم الهاتف 📱</label>
              <input
                type="tel"
                placeholder="مثال: 01001234567"
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value)}
                className="w-full bg-slate-50 hover:bg-slate-100 focus:bg-white text-xs border border-slate-300 rounded px-3.5 py-2.5 font-sans transition focus:outline-hidden focus:ring-1 focus:ring-indigo-500 font-bold text-slate-700 placeholder-slate-400"
              />
            </div>

            {/* Test name or analysis type */}
            <div>
              <label className="block text-[11px] font-black text-slate-650 mb-1.5">التحاليل الطبية والخدمات الخاصة به 🔬</label>
              <input
                type="text"
                required
                placeholder="مثال: صورة دم كاملة CBC + وظائف كبد"
                value={tests}
                onChange={(e) => setTests(e.target.value)}
                className="w-full bg-slate-50 hover:bg-slate-100 focus:bg-white text-xs border border-slate-300 rounded px-3.5 py-2.5 font-sans transition focus:outline-hidden focus:ring-1 focus:ring-indigo-500 font-bold text-slate-700 placeholder-slate-400"
              />
            </div>

            {/* 🔬 Interactive Reference Table Selector */}
            <div className="bg-slate-50 border border-slate-300 rounded-lg p-3 space-y-2.5 relative" ref={dropdownRef}>
              <div className="flex items-center justify-between text-[11px] font-black text-slate-700">
                <span className="flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5 text-indigo-650" />
                  <span>دليل مسعّر تحاليل {customLabName} ({labTestsCatalog.length} فحص)</span>
                </span>
                {selectedReferenceTests.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllReferenceTests}
                    className="text-rose-600 hover:text-rose-800 text-[10px] font-bold cursor-pointer"
                  >
                    مسح الاختيارات ✕
                  </button>
                )}
              </div>

              {/* Search catalog input */}
              <div className="relative">
                <span className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-slate-400">
                  <Search className="w-3.5 h-3.5" />
                </span>
                <input
                  type="text"
                  placeholder="ابحث باسم التحليل (مثال: CBC, ALT, TSH)..."
                  value={catalogSearchQuery}
                  onChange={(e) => {
                    setCatalogSearchQuery(e.target.value);
                    setShowCatalogDropdown(true);
                  }}
                  onFocus={() => setShowCatalogDropdown(true)}
                  className="w-full bg-white text-xs border border-slate-300 rounded px-2.5 py-2 pr-7 font-sans transition focus:outline-hidden focus:ring-1 focus:ring-indigo-500 font-bold text-slate-700 placeholder-slate-400"
                />
                {catalogSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setCatalogSearchQuery('')}
                    className="absolute inset-y-0 left-0 pl-2.5 flex items-center text-slate-450 hover:text-slate-600 font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Suggestions / Search Results Dropdown */}
              {showCatalogDropdown && (
                <div className="absolute z-35 right-0 left-0 max-h-56 overflow-y-auto bg-white border border-slate-300 rounded-lg shadow-xl divide-y divide-slate-100 mt-1 scrollbar-thin text-right">
                  <div className="p-1.5 bg-slate-50 text-[10px] font-black text-slate-500 flex items-center justify-between">
                    <span>نتائج الفهرس الرسمية ({filteredCatalog.length})</span>
                    <button type="button" onClick={() => setShowCatalogDropdown(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">اغلاق ✕</button>
                  </div>
                  {filteredCatalog.length === 0 ? (
                    <div className="p-3 text-center text-slate-400 text-[11px]">
                      لا توجد تحاليل مطابقة للبحث
                    </div>
                  ) : (
                    filteredCatalog.map((t) => {
                      const isSelected = selectedReferenceTests.some(sel => sel.no === t.no);
                      return (
                        <button
                          key={t.no}
                          type="button"
                          onClick={() => handleSelectReferenceTest(t)}
                          className={`w-full text-right px-3 py-2 flex items-center justify-between text-[11px] transition cursor-pointer ${
                            isSelected ? 'bg-indigo-50 text-indigo-950 font-black' : 'hover:bg-slate-50 text-slate-700 font-bold'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                            <span className="font-mono text-[10px] text-slate-400">#{t.no}</span>
                            <span>{t.name}</span>
                          </div>
                          <div className="text-left">
                            <span className="font-mono text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">{t.price} ج.م</span>
                            {t.remarks && <span className="block text-[8px] text-slate-400 mt-0.5 font-sans leading-none">{t.remarks}</span>}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {/* Selected test badges */}
              {selectedReferenceTests.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selectedReferenceTests.map((t) => (
                    <div
                      key={t.no}
                      className="bg-indigo-50 border border-indigo-200 text-indigo-950 text-[11px] px-2 py-0.5 rounded-md flex items-center gap-1 font-bold shadow-3xs"
                    >
                      <span className="font-mono text-[9px] text-indigo-400">#{t.no}</span>
                      <span>{t.name}</span>
                      <span className="font-mono text-indigo-700 text-[10px] bg-white px-1 rounded">({t.price} ج.م)</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveReferenceTest(t.no)}
                        className="text-indigo-400 hover:text-rose-600 transition duration-150 p-0.5 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Total Price before discount */}
            <div>
              <label className="block text-[11px] font-black text-slate-650 mb-1.5">إجمالي قيمة التحاليل (قبل الخصم) 💰</label>
              <div className="relative">
                <input
                  type="number"
                  required
                  min="0"
                  placeholder="أدخل اجمالي السعر قبل التخفيض"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full bg-slate-50 hover:bg-slate-100 focus:bg-white text-xs border border-slate-300 rounded px-3.5 py-2.5 font-sans transition focus:outline-hidden focus:ring-1 focus:ring-indigo-500 font-bold text-slate-700 placeholder-slate-400"
                />
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs text-slate-450 font-bold font-mono">ج.م</span>
              </div>
            </div>

            {/* Discount Percentage % */}
            <div className="space-y-2">
              <div className="flex justify-between items-center mb-1">
                <label className="block text-[11px] font-black text-slate-650">الخصم والتخفيض 🏷️</label>
                <span className="text-[10px] font-mono font-bold bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.2 rounded">
                  خصم {Number(discountPercentage.toFixed(2))}% (يعادل {Math.round((discountPercentage / 100) * (typeof totalAmount === 'number' ? totalAmount : 0))} ج.م)
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[0, 10, 15, 20].map((perc) => (
                  <button
                    type="button"
                    key={perc}
                    onClick={() => handlePresetDiscount(perc)}
                    className={`py-1 text-xs text-center border rounded font-mono font-bold transition cursor-pointer select-none ${
                      discountPercentage === perc 
                        ? 'bg-amber-500 border-amber-600 text-white shadow-3xs' 
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                    }`}
                  >
                    {perc}%
                  </button>
                ))}
              </div>

              {/* Custom manual discount and percent inputs */}
              <div className="grid grid-cols-2 gap-3 mt-1.5 bg-slate-50 p-2 rounded-lg border border-slate-200">
                <div>
                  <span className="block text-[10px] font-bold text-slate-500 mb-1">قيمة الخصم (ج.م) 💸</span>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="خصم يدوي"
                      value={discountAmtStr}
                      onChange={(e) => handleAmtChange(e.target.value)}
                      className="w-full bg-white text-xs border border-slate-300 rounded px-2 py-1 transition focus:outline-hidden focus:ring-1 focus:ring-indigo-500 font-bold font-mono text-slate-700"
                    />
                    <span className="absolute inset-y-0 left-0 pl-2 flex items-center text-[9px] text-slate-400 font-bold font-mono">ج.م</span>
                  </div>
                </div>

                <div>
                  <span className="block text-[10px] font-bold text-slate-500 mb-1">نسبة الخصم (%) 🎚️</span>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      placeholder="نسبة الخصم"
                      value={discountPctStr}
                      onChange={(e) => handlePctChange(e.target.value)}
                      className="w-full bg-white text-xs border border-slate-300 rounded px-2 py-1 transition focus:outline-hidden focus:ring-1 focus:ring-indigo-500 font-bold font-mono text-slate-700"
                    />
                    <span className="absolute inset-y-0 left-0 pl-2 flex items-center text-[9px] text-slate-400 font-bold font-mono">%</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Realtime calculations display */}
            <div className="bg-amber-50/50 border border-amber-200/60 p-3 rounded-lg text-xs space-y-2">
              <div className="flex justify-between items-center text-slate-600">
                <span>الناتج الكلي بعد الخصم:</span>
                <span className="font-mono font-black text-emerald-600">{calculatedFinalAmount.toLocaleString()} ج.م</span>
              </div>
            </div>

            {/* Paid Amount */}
            <div>
              <div className="flex justify-between mb-1">
                <label className="block text-[11px] font-black text-slate-650">المبلغ المدفوع كاش مستلم 💵</label>
                <button
                  type="button"
                  onClick={() => setPaidAmount(calculatedFinalAmount)}
                  className="text-[9px] bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 px-1.5 py-0.5 rounded cursor-pointer select-none font-bold"
                >
                  دفع كامل المبلغ الكلي 💰
                </button>
              </div>
              <div className="relative">
                <input
                  type="number"
                  required
                  min="0"
                  placeholder="مثال: كم دفع المريض حالياً"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full bg-slate-50 hover:bg-slate-100 focus:bg-white text-xs border border-slate-300 rounded px-3.5 py-2.5 font-sans transition focus:outline-hidden focus:ring-1 focus:ring-indigo-500 font-bold text-slate-700 placeholder-slate-400"
                />
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs text-slate-450 font-bold font-mono">ج.م</span>
              </div>
            </div>

            {/* Final dynamic output card */}
            <div className="bg-indigo-50/80 border border-indigo-200 p-3.5 rounded-lg space-y-2.5">
              <div className="flex justify-between items-center text-xs text-slate-700">
                <span>الناتج النهائي (صافي المطلوب):</span>
                <strong className="font-mono text-indigo-900 font-extrabold">{calculatedFinalAmount.toLocaleString()} ج.م</strong>
              </div>
              <div className="flex justify-between items-center text-xs text-slate-700 border-t border-indigo-100 pt-1.5">
                <span>المبلغ المتبقي دين (آجل):</span>
                <strong className={`font-mono text-xs ${calculatedRemainingAmount > 0 ? 'text-rose-650 font-black animate-pulse' : 'text-emerald-600 font-black'}`}>
                  {calculatedRemainingAmount > 0 ? `${calculatedRemainingAmount.toLocaleString()} ج.م` : 'لا يوجد دين (مسدد)'}
                </strong>
              </div>
            </div>

            {/* Action Submit */}
            <button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-750 text-white font-extrabold text-xs py-3 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer shadow-3xs transition-all hover:scale-[1.015]"
            >
              <Plus className="w-4 h-4 text-indigo-100" />
              <span>تسجيل الفحص وإصدار فاتورة المعمل 🧾</span>
            </button>

          </form>
            </>
          )}
          </div>

          {/* 🧪 EXTERNAL LAB (MABARRA LAB-TO-LAB) EXPENSES WIDGET */}
          <MabarraLabExpensesWidget
            expenseItems={expenseItems}
            selectedDate={selectedDate}
            onSaveMabarraExpenses={onSaveMabarraExpenses}
          />
        </div>

        {/* LEFT COLUMN: Spreadsheet and Registry view of previous patient tests (Span 8) */}
        <div className="sm:col-span-8 md:col-span-8 lg:col-span-8 space-y-4">
          
          {/* Search, Filter & Spreadsheet Header */}
          <div className="bg-slate-205 bg-slate-200 p-3 border border-slate-300 rounded flex flex-col md:flex-row items-center justify-between gap-3 shadow-3xs">
            <div className="flex items-center gap-2 flex-wrap">
              <Beaker className="w-4 h-4 text-indigo-600 animate-pulse" />
              <span className="text-xs font-black text-slate-800">سجل محاسبة وفحوصات {customLabName} للمقاصة</span>
              <span className="font-mono text-[9px] bg-slate-300 text-slate-600 px-1.5 py-0.5 rounded font-bold">
                {filteredRecords.length} مسجل
              </span>
              <button
                type="button"
                onClick={() => setIsSettledDebtsModalOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-2.5 py-1 rounded text-[10px] flex items-center gap-1.5 transition duration-150 cursor-pointer shadow-3xs mr-2"
                title="عرض وتفصيل الديون التي تم تحصيلها لاحقاً وتاريخ سدادها"
              >
                <CreditCard className="w-3 h-3" />
                الديون المسددة 📋
              </button>
            </div>

            {/* Filter controls */}
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              
              {/* Dynamic search */}
              <div className="relative flex-1 md:flex-none">
                <span className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-slate-400">
                  <Search className="w-3.5 h-3.5" />
                </span>
                <input
                  type="text"
                  placeholder="ابحث باسم الحالة أو التحليل..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-white text-slate-700 text-xs pl-2 pr-8 py-1.5 border border-slate-300 rounded font-sans transition w-full md:w-48 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 font-medium"
                />
              </div>

              {/* Date selection filter */}
              <div className="flex items-center gap-2">
                <select
                  value={paymentFilter}
                  onChange={(e) => setPaymentFilter(e.target.value as any)}
                  className="bg-white text-slate-700 text-xs px-2 py-1.5 border border-slate-300 rounded font-sans cursor-pointer focus:outline-hidden focus:ring-1 focus:ring-indigo-500 font-medium"
                >
                  <option value="all">كل الحالات (المالية)</option>
                  <option value="unpaid">آجل / عليه دين</option>
                  <option value="paid">خالص</option>
                </select>

                <input
                  type="date"
                  value={filterDate === 'all' ? '' : filterDate}
                  onChange={(e) => setFilterDate(e.target.value || 'all')}
                  className="bg-white text-slate-700 text-xs px-2 py-1.5 border border-slate-300 rounded font-sans cursor-pointer focus:outline-hidden focus:ring-1 focus:ring-indigo-500 font-medium"
                />
                {filterDate !== 'all' ? (
                  <button
                    onClick={() => setFilterDate('all')}
                    className="text-indigo-600 hover:text-indigo-800 text-[10px] cursor-pointer font-bold bg-indigo-50 px-2 py-1.5 rounded"
                  >
                    عرض كل الأيام
                  </button>
                ) : (
                  <button
                    onClick={() => setFilterDate(selectedDate)}
                    className="text-slate-500 hover:text-slate-700 text-[10px] cursor-pointer font-bold bg-slate-100 px-2 py-1.5 rounded"
                  >
                    تحديد يوم
                  </button>
                )}
              </div>

            </div>
          </div>

          {/* Interactive Database Table spreadsheet styled */}
          <div className="bg-white border border-slate-300 rounded shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs select-none">
                <thead>
                  <tr className="bg-slate-105 bg-slate-100 border-b border-slate-300 text-slate-600 text-[10.5px] font-black uppercase font-sans">
                    <th className="py-2.5 px-3 border-l border-slate-200">#</th>
                    <th className="py-2.5 px-3 border-l border-slate-200">اسم الحالة</th>
                    <th className="py-2.5 px-3 border-l border-slate-200">التحاليل الطبية المطلوبة</th>
                    <th className="py-2.5 px-3 border-l border-slate-200">التاريخ والوقت</th>
                    <th className="py-2.5 px-3 border-l border-slate-200 text-left font-mono">الإجمالي</th>
                    <th className="py-2.5 px-3 border-l border-slate-200 text-left font-mono">الخصم %</th>
                    <th className="py-2.5 px-3 border-l border-slate-200 text-left font-mono">المطلوب</th>
                    <th className="py-2.5 px-3 border-l border-slate-200 text-left font-mono">المدفوع كاش</th>
                    <th className="py-2.5 px-3 border-l border-slate-200 text-left font-mono">الباقي دين</th>
                    <th className="py-2.5 px-3 text-center">أدوات الفاتورة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-sans font-bold text-slate-700">
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400 font-sans">
                        <Beaker className="w-8 h-8 text-slate-300 mx-auto mb-2 animate-bounce" />
                        <p className="text-xs">لا توجد سجلات تحليل معملية مطابقة لخيارات الفرز الحالية.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((r, index) => {
                      const targetDateStr = filterDate && filterDate !== 'all' ? filterDate : (filterDate === 'all' ? null : selectedDate);
                      const isPastDebtSettledToday = targetDateStr ? (r.settlementDate === targetDateStr && r.date !== targetDateStr) : false;
                      const isUnpaid = !isPastDebtSettledToday && ((r.remainingAmount ?? 0) > 0);
                      
                      if (isPastDebtSettledToday) {
                        return (
                          <tr key={`settled-${r.id}`} className="bg-emerald-50/80 hover:bg-emerald-100/80 border-y border-emerald-300">
                            <td className="py-2.5 px-3 border-l border-emerald-200 font-mono text-[10.5px] text-emerald-600 font-black text-center bg-emerald-100">
                              سداد دين
                            </td>
                            <td colSpan={8} className="py-2.5 px-3 border-l border-emerald-200 font-bold whitespace-nowrap text-emerald-800 text-center relative overflow-hidden">
                              <span className="relative z-10 flex items-center justify-center gap-2">
                                <CheckCircle className="w-4 h-4 text-emerald-600" />
                                تم سداد دين المريض/ة <span className="font-black text-emerald-950 bg-white px-2 py-0.5 rounded shadow-3xs">{r.patientName}</span> 
                                الخاص بتاريخ <span className="font-mono text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded shadow-3xs">{r.date}</span> 
                                بقيمة <span className="font-mono font-black text-emerald-900 bg-emerald-200 px-2 py-0.5 rounded shadow-3xs border border-emerald-300">{(r.settledAmount || 0).toLocaleString()} ج.م</span>
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center border-l border-emerald-200">
                              {(labModifyRecordPermission === 'all' || userRole === 'admin') ? (
                                <button 
                                  title="تراجع عن سداد الدين" 
                                  onClick={() => {
                                    onUpdateRecord({
                                      ...r,
                                      paidAmount: r.previousPaidAmount ?? r.paidAmount,
                                      remainingAmount: Math.max(0, r.finalAmount - (r.previousPaidAmount ?? r.paidAmount)),
                                      isSettled: false,
                                      settledAmount: undefined,
                                      settlementDate: undefined,
                                      previousPaidAmount: undefined
                                    });
                                    if (showToast) showToast('↩️ تم التراجع عن السداد بنجاح لـ ' + r.patientName);
                                  }} 
                                  className="text-[10px] bg-rose-50 hover:bg-rose-100 text-rose-600 px-2 py-1 rounded font-bold cursor-pointer transition-colors"
                                >
                                  تراجع ❌
                                </button>
                              ) : null}
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr 
                          key={r.id} 
                          className={`transition-colors text-slate-700 ${isUnpaid ? 'bg-rose-50/40 hover:bg-rose-50/80' : 'hover:bg-slate-50'}`}
                        >
                          {/* Serial Index */}
                          <td className={`py-2 px-3 border-l border-slate-200 font-mono text-[10.5px] ${isUnpaid ? 'text-rose-400 bg-rose-50' : 'text-slate-400 bg-slate-50/60'}`}>
                            {index + 1}
                          </td>
                          {/* Patient Name */}
                          <td 
                            className="py-2 px-3 border-l border-slate-200 font-bold whitespace-nowrap cursor-pointer hover:bg-slate-100"
                            title="نقرتين للتعديل (التعديل متاح فقط في الاسم)"
                            onDoubleClick={() => {
                              setInlineEditingPatientId(r.id);
                              setInlineEditingPatientName(r.patientName);
                            }}
                          >
                            {inlineEditingPatientId === r.id ? (
                              <input
                                autoFocus
                                type="text"
                                value={inlineEditingPatientName}
                                onChange={(e) => setInlineEditingPatientName(e.target.value)}
                                onBlur={() => {
                                  if (inlineEditingPatientName.trim() && inlineEditingPatientName.trim() !== r.patientName) {
                                    onUpdateRecord({ ...r, patientName: inlineEditingPatientName.trim() });
                                  }
                                  setInlineEditingPatientId(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    if (inlineEditingPatientName.trim() && inlineEditingPatientName.trim() !== r.patientName) {
                                      onUpdateRecord({ ...r, patientName: inlineEditingPatientName.trim() });
                                    }
                                    setInlineEditingPatientId(null);
                                  }
                                  if (e.key === 'Escape') {
                                    setInlineEditingPatientId(null);
                                  }
                                }}
                                className="w-full bg-white border border-indigo-300 rounded px-2 py-1 text-xs outline-hidden"
                              />
                            ) : (
                              r.patientName
                            )}
                          </td>
                          {/* Test name */}
                          <td className="py-2 px-3 border-l border-slate-200 text-slate-655 truncate max-w-[170px]" title={r.tests}>
                            {r.tests}
                          </td>
                          {/* Stamp */}
                          <td className="py-2 px-3 border-l border-slate-200 font-mono text-[10.5px] text-slate-450 whitespace-nowrap">
                            <div className="flex flex-col gap-0.5">
                              <span>{r.date}</span>
                              {r.registrationTime && (
                                <span className="text-[9px] text-slate-400 font-sans font-bold bg-slate-100 px-1 py-0.5 rounded w-fit">
                                  {new Date(r.registrationTime).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: true })}
                                </span>
                              )}
                            </div>
                          </td>
                          {/* Original Total */}
                          <td className="py-2 px-3 border-l border-slate-200 text-left font-mono whitespace-nowrap">
                            <span className="text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded text-[10px]">{(r.totalAmount ?? 0).toLocaleString()}</span>
                          </td>
                          {/* Discount percent */}
                          <td className="py-2 px-3 border-l border-slate-200 text-left font-mono whitespace-nowrap">
                            {r.discountPercentage > 0 ? (
                              <span className="text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded text-[10px]">{r.discountPercentage}%</span>
                            ) : '-'}
                          </td>
                          {/* Required Amount final */}
                          <td className="py-2 px-3 border-l border-slate-200 text-left font-mono whitespace-nowrap">
                            <span className="text-slate-700 font-black">{(r.finalAmount ?? 0).toLocaleString()}</span>
                          </td>
                          {/* Paid amount */}
                          <td className="py-2 px-3 border-l border-slate-200 text-left font-mono whitespace-nowrap">
                            <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded text-[10px] font-black">{(r.paidAmount ?? 0).toLocaleString()}</span>
                          </td>
                           {/* Remaining debt */}
                           <td className="py-2 px-3 border-l border-slate-200 text-left font-mono whitespace-nowrap">
                             {(r.remainingAmount ?? 0) > 0 ? (
                               <div className="flex items-center gap-1.5 justify-end">
                                 <button
                                   type="button"
                                   onClick={() => handleQuickSettle(r)}
                                   className="text-[9px] bg-amber-50 hover:bg-amber-500 hover:text-white border border-amber-300 text-amber-700 px-1 py-0.2 rounded transition cursor-pointer font-sans"
                                   title="تصفية وسداد الدين الآجل بالكامل الآن بنقرة واحدة"
                                 >
                                   سداد 💸
                                 </button>
                                 <span className="text-rose-650 font-black font-mono">{(r.remainingAmount ?? 0).toLocaleString()}</span>
                               </div>
                             ) : r.isSettled ? (
                               <div className="flex flex-col items-end gap-0.5 justify-center">
                                 <span className="text-emerald-600 font-bold font-sans text-[10px]">تم السداد لاحقاً ✓</span>
                                 <span className="text-[8px] text-slate-400 font-sans font-bold">بتاريخ: {r.settlementDate}</span>
                                 {userRole === 'admin' && (
                                   <button
                                     type="button"
                                     onClick={() => handleUndoSettle(r)}
                                     className="text-[8px] bg-rose-50 hover:bg-rose-500 hover:text-white border border-rose-200 text-rose-700 px-1 py-0.2 rounded transition cursor-pointer font-sans"
                                     title="تراجع عن تسوية هذا الدين وإعادته كدين مستحق"
                                   >
                                     تراجع ↩️
                                   </button>
                                 )}
                               </div>
                             ) : (
                               <span className="text-emerald-600 font-bold font-sans">مسدد بالكامل ✓</span>
                             )}
                           </td>
                          {/* Action triggers */}
                          <td className="py-2 px-2 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-2">
                              {/* Edit record */}
                              {!(userRole === 'secretariat' && labModifyRecordPermission === 'admin_only') ? (
                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(r)}
                                  className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 border border-slate-200 hover:border-amber-200 rounded transition cursor-pointer"
                                  title="تعديل الفاتورة والمعلومات المالية بالمعمل"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled
                                  className="p-1.5 text-slate-300 bg-slate-50 border border-slate-150 rounded cursor-not-allowed"
                                  title="تعديل الفواتير مقتصر على حساب الإدارة 🔒 (يمكنك تعديل اسم المريض فقط بالضغط عليه مرتين بالماوس)"
                                >
                                  <Lock className="w-3.5 h-3.5" />
                                </button>
                              )}
                               {/* Delete record */}
                              {!(userRole === 'secretariat' && labDeletePermission === 'admin_only') ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (confirm(`⚠️ تحذير: هل أنت متأكد من حذف فاتورة تحليل المريض "${r.patientName}" نهائياً من ${customLabName}؟`)) {
                                      onDeleteRecord(r.id);
                                    }
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded transition cursor-pointer"
                                  title="حذف الفاتورة نهائياً"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled
                                  className="p-1.5 text-slate-300 bg-slate-50 border border-slate-150 rounded cursor-not-allowed"
                                  title="حذف الفواتير مقتصر على حساب الإدارة 🔒"
                                >
                                  <Lock className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer sheet guidelines */}
            <div className="bg-slate-100 px-4 py-2 text-[10px] text-slate-500 font-sans flex items-center justify-between border-t border-slate-200">
              <div className="flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-indigo-400" />
                <span>يرجى مراجعة إيصالات التسديد بصفة دورية لضمان تطابق السيولة بالخزينة.</span>
              </div>
              <span>بوابة {customLabName} للتحاليل مستقلة كلياً عن العيادة 🔬</span>
            </div>
          </div>

        </div>

      </div>


      {/* EDIT RECORD DIALOG MODAL */}
      <AnimatePresence>
        {editingRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/60 cursor-pointer"
              onClick={() => setEditingRecord(null)}
            />
            {/* Modal Body */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 border border-slate-200 z-10 flex flex-col space-y-4 text-right"
              style={{ direction: 'rtl' }}
            >
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="text-sm font-black text-slate-850 flex items-center gap-1.5">
                  <Pencil className="w-4 h-4 text-amber-600" />
                  <span>تعديل فاتورة المعمل والديون المسددة</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="space-y-4">
                {/* Patient Name */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">اسم المريض/الحالة</label>
                  <input
                    type="text"
                    required
                    value={editPatientName}
                    onChange={(e) => setEditPatientName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  />
                </div>

                {/* Patient Phone */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">رقم الهاتف (اختياري)</label>
                  <input
                    type="tel"
                    value={editPatientPhone}
                    onChange={(e) => setEditPatientPhone(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition text-left"
                    dir="ltr"
                  />
                </div>

                {/* Required Tests */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">التحاليل المطلوبة</label>
                  <input
                    type="text"
                    required
                    value={editTests}
                    onChange={(e) => setEditTests(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  />
                </div>

                {/* Record Date */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">تاريخ المعاملة/الفاتورة 📅</label>
                  <input
                    type="date"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  />
                </div>

                {/* Pricing Details */}
                <div className="grid grid-cols-3 gap-3">
                  {/* Total Amount */}
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">قبل الخصم 💰</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={editTotalAmount}
                      onChange={(e) => {
                        const val = e.target.value === '' ? '' : Number(e.target.value);
                        setEditTotalAmount(val);
                      }}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition text-left font-mono"
                    />
                  </div>

                  {/* Discount Amount */}
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">خصم (ج.م) 💸</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={editDiscountAmtStr}
                      onChange={(e) => handleEditAmtChange(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition text-left font-mono"
                    />
                  </div>

                  {/* Discount percentage */}
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">خصم (%) 🎚️</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      value={editDiscountPctStr}
                      onChange={(e) => handleEditPctChange(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition text-left font-mono"
                    />
                  </div>
                </div>

                {/* Payment and Settlement */}
                <div className="bg-amber-50/55 p-3.5 rounded-xl border border-amber-100 space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    {/* Final Amount Required */}
                    <div>
                      <span className="block text-[10px] text-slate-500 font-bold">المطلوب النهائي (بعد الخصم):</span>
                      <span className="text-xs font-black font-mono text-slate-850">{editFinalAmount.toLocaleString()} ج.م</span>
                    </div>

                    {/* Paid Amount */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-amber-850">المسدد كاش (الديون المسددة) *</label>
                      <input
                        type="number"
                        min={0}
                        max={editFinalAmount}
                        required
                        value={editPaidAmount}
                        onChange={(e) => {
                          const val = e.target.value === '' ? '' : Number(e.target.value);
                          setEditPaidAmount(val);
                        }}
                        className="w-full bg-white border border-amber-200 focus:border-amber-400 rounded-xl px-3 py-1.5 text-xs font-black text-emerald-600 text-left font-mono focus:outline-none shadow-3xs"
                      />
                    </div>
                  </div>

                  <div className="flex justify-between items-center border-t border-amber-100/70 pt-2 text-[11px] font-black">
                    <span className="text-rose-650">الباقي دين بعد التسوية:</span>
                    <span className="font-mono text-xs text-rose-650">{editRemainingAmount.toLocaleString()} ج.م</span>
                  </div>
                </div>

                {/* Action footer */}
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2.5 rounded-xl cursor-pointer shadow-3xs transition-all"
                  >
                    حفظ التغييرات 💾
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingRecord(null)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold py-2.5 rounded-xl cursor-pointer text-center"
                  >
                    إلغاء ✕
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SETTLED DEBTS LOG MODAL */}
      <AnimatePresence>
        {isSettledDebtsModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/60 cursor-pointer"
              onClick={() => setIsSettledDebtsModalOpen(false)}
            />
            {/* Modal Body */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-white w-full max-w-4xl rounded-2xl shadow-2xl p-6 border border-slate-200 z-10 flex flex-col space-y-4 text-right max-h-[85vh] overflow-y-auto font-sans"
              style={{ direction: 'rtl' }}
            >
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="text-sm font-black text-emerald-800 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  <span>سجل تسوية الديون والتحصيلات المتأخرة 💵</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setIsSettledDebtsModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-3 text-[11px] text-emerald-800 font-bold leading-relaxed space-y-1">
                <p>💡 هذا السجل يحتوي على جميع معاملات التحاليل التي تم تسجيلها كـ "دين آجل" في البداية، ثم قام المريض بتسويتها وسدادها بالكامل لاحقاً.</p>
                <p>⚙️ يتم احتساب المبلغ المسدد وإضافته إلى خزينة اليوم الذي تم السداد فيه ({selectedDate || 'اليوم'}) وليس يوم إجراء الفحص، مما يضمن مطابقة الخزينة الفعلية للعيادة بنسبة 100%.</p>
              </div>

              {/* Quick Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-right">
                  <span className="text-[10px] text-slate-500 font-black">إجمالي الديون التي تم تحصيلها</span>
                  <div className="mt-1 flex items-baseline gap-1 justify-start">
                    <span className="text-xl font-black text-emerald-700 font-mono">
                      {labRecords.filter(r => r.isSettled).reduce((sum, r) => sum + (r.settledAmount || 0), 0).toLocaleString()}
                    </span>
                    <span className="text-xs text-slate-500 font-bold">ج.م</span>
                  </div>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-right">
                  <span className="text-[10px] text-slate-500 font-black">عدد الحالات التي سددت ديونها</span>
                  <div className="mt-1">
                    <span className="text-xl font-black text-indigo-950 font-mono">
                      {labRecords.filter(r => r.isSettled).length}
                    </span>
                    <span className="text-xs text-slate-500 font-bold mr-1">مرضى</span>
                  </div>
                </div>
              </div>

              {/* Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black text-[10.5px]">
                        <th className="py-2.5 px-3 border-l border-slate-100">اسم المريض</th>
                        <th className="py-2.5 px-3 border-l border-slate-100">التحاليل المطلوبة</th>
                        <th className="py-2.5 px-3 border-l border-slate-100 text-center">تاريخ يوم التحليل 📅</th>
                        <th className="py-2.5 px-3 border-l border-slate-100 text-center">تاريخ يوم السداد 💸</th>
                        <th className="py-2.5 px-3 border-l border-slate-100 text-left">المبلغ المسدد 💰</th>
                        <th className="py-2.5 px-3 text-center">أدوات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-bold text-slate-700">
                      {labRecords.filter(r => r.isSettled).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400 font-sans">
                            لا توجد ديون مسددة مسجلة بعد.
                          </td>
                        </tr>
                      ) : (
                        labRecords.filter(r => r.isSettled).map((r) => (
                          <tr key={r.id} className="hover:bg-slate-50/50 transition">
                            <td className="py-2.5 px-3 border-l border-slate-100 font-bold text-slate-800">{r.patientName}</td>
                            <td className="py-2.5 px-3 border-l border-slate-100 text-slate-500 max-w-[200px] truncate" title={r.tests}>{r.tests}</td>
                            <td className="py-2.5 px-3 border-l border-slate-100 text-center font-mono text-[10.5px] text-slate-450">{r.date}</td>
                            <td className="py-2.5 px-3 border-l border-slate-100 text-center font-mono text-[10.5px] text-emerald-600 font-black">{r.settlementDate || '---'}</td>
                            <td className="py-2.5 px-3 border-l border-slate-100 text-left font-mono font-black text-emerald-700">{(r.settledAmount || 0).toLocaleString()} ج.م</td>
                            <td className="py-2.5 px-2 text-center whitespace-nowrap">
                              {userRole === 'admin' ? (
                                <button
                                  type="button"
                                  onClick={() => handleUndoSettle(r)}
                                  className="text-[9.5px] bg-rose-50 hover:bg-rose-500 hover:text-white border border-rose-200 text-rose-700 px-2.5 py-1 rounded transition cursor-pointer font-bold"
                                  title="تراجع عن تسوية هذا الدين وإعادته كدين مستحق على المريض"
                                >
                                  تراجع عن السداد ↩️
                                </button>
                              ) : (
                                <span className="text-[9.5px] text-slate-400 italic font-bold">مقتصر على الأدمن 🔒</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setIsSettledDebtsModalOpen(false)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold py-2.5 px-5 rounded-xl cursor-pointer text-center transition"
                >
                  إغلاق النافذة ✕
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
});
