// @ts-nocheck
import React, { useState, useMemo } from 'react';
import { Patient, ExpenseItem, LabRecord, NursingRecord } from '../types';
import { getLocalDateString } from '../utils';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar, Legend
} from 'recharts';
import { PieChartIcon, TrendingUp, TrendingDown, DollarSign, Activity, ArrowUpRight, Calendar, Calculator, Table2 } from 'lucide-react';

interface Props {
  patients: Patient[];
  archivedPatients: Patient[];
  expenseItems: ExpenseItem[];
  labRecords: LabRecord[];
  nursingRecords: NursingRecord[];
  clinicTarget: number;
  fixedClinicExpenses?: number;
  clinicTaxPercentage: number;
  enableTaxOnBills: boolean;
}

export function FinancialAnalyticsPlatform({
  patients,
  archivedPatients,
  expenseItems,
  labRecords,
  nursingRecords,
  clinicTarget,
  fixedClinicExpenses = 0,
  clinicTaxPercentage,
  enableTaxOnBills
}: Props) {
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [viewMode, setViewMode] = useState<'monthly' | 'yearly'>('monthly');

  const years = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);
  }, []);

  const months = useMemo(() => [
    { value: 1, label: 'يناير' }, { value: 2, label: 'فبراير' }, { value: 3, label: 'مارس' },
    { value: 4, label: 'أبريل' }, { value: 5, label: 'مايو' }, { value: 6, label: 'يونيو' },
    { value: 7, label: 'يوليو' }, { value: 8, label: 'أغسطس' }, { value: 9, label: 'سبتمبر' },
    { value: 10, label: 'أكتوبر' }, { value: 11, label: 'نوفمبر' }, { value: 12, label: 'ديسمبر' }
  ], []);

  const analyticsData = useMemo(() => {
    const revenueByDate: Record<string, number> = {};
    const rawRevenueByDate: Record<string, number> = {};
    const expensesByDate: Record<string, number> = {};
    const patientsCountByDate: Record<string, number> = {};
    const taxDeductionByDate: Record<string, number> = {};

    // Granular tracking
    const clinicRevenueByDate: Record<string, number> = {};
    const labRevenueByDate: Record<string, number> = {};
    const nursingRevenueByDate: Record<string, number> = {};
    
    const labCountByDate: Record<string, number> = {};
    const nursingCountByDate: Record<string, number> = {};

    const processPatient = (p: Patient) => {
      if (!p.registrationTime) return;
      const date = getLocalDateString(p.registrationTime);
      const rawRev = (p.primaryServiceValue || 0) + (p.secondaryServiceValue || 0);
      rawRevenueByDate[date] = (rawRevenueByDate[date] || 0) + rawRev;
      clinicRevenueByDate[date] = (clinicRevenueByDate[date] || 0) + rawRev;
      patientsCountByDate[date] = (patientsCountByDate[date] || 0) + 1;
    };

    patients.forEach(processPatient);
    archivedPatients.forEach(processPatient);

    (labRecords || []).forEach(r => {
      let rDate = r.date;
      let initialPaid = (r.paidAmount || 0) - (r.isSettled ? (r.settledAmount || 0) : 0);
      
      if (rDate && initialPaid > 0) {
        rawRevenueByDate[rDate] = (rawRevenueByDate[rDate] || 0) + initialPaid;
        labRevenueByDate[rDate] = (labRevenueByDate[rDate] || 0) + initialPaid;
        labCountByDate[rDate] = (labCountByDate[rDate] || 0) + 1;
      }
      
      if (r.isSettled && r.settlementDate && (r.settledAmount || 0) > 0) {
        rawRevenueByDate[r.settlementDate] = (rawRevenueByDate[r.settlementDate] || 0) + r.settledAmount;
        labRevenueByDate[r.settlementDate] = (labRevenueByDate[r.settlementDate] || 0) + r.settledAmount;
        if (r.settlementDate !== rDate) {
           labCountByDate[r.settlementDate] = (labCountByDate[r.settlementDate] || 0) + 1;
        }
      }
    });

    (nursingRecords || []).forEach(r => {
      let rDate = r.date;
      let initialPaid = (r.paidAmount || 0) - (r.isSettled ? (r.settledAmount || 0) : 0);
      
      if (rDate && initialPaid > 0) {
        rawRevenueByDate[rDate] = (rawRevenueByDate[rDate] || 0) + initialPaid;
        nursingRevenueByDate[rDate] = (nursingRevenueByDate[rDate] || 0) + initialPaid;
        nursingCountByDate[rDate] = (nursingCountByDate[rDate] || 0) + 1;
      }
      
      if (r.isSettled && r.settlementDate && (r.settledAmount || 0) > 0) {
        rawRevenueByDate[r.settlementDate] = (rawRevenueByDate[r.settlementDate] || 0) + r.settledAmount;
        nursingRevenueByDate[r.settlementDate] = (nursingRevenueByDate[r.settlementDate] || 0) + r.settledAmount;
        if (r.settlementDate !== rDate) {
           nursingCountByDate[r.settlementDate] = (nursingCountByDate[r.settlementDate] || 0) + 1;
        }
      }
    });

    expenseItems.forEach(e => {
      if (e.date) {
        expensesByDate[e.date] = (expensesByDate[e.date] || 0) + (e.amount || 0);
      }
    });

    const taxRate = enableTaxOnBills ? (clinicTaxPercentage / 100) : 0;
    Object.keys(rawRevenueByDate).forEach(date => {
      const raw = rawRevenueByDate[date];
      const tax = raw * taxRate;
      taxDeductionByDate[date] = tax;
      revenueByDate[date] = raw - tax;
    });

    const chartData = [];
    let totalRevenue = 0;
    let totalRawRevenue = 0;
    let totalExpenses = 0;
    let totalTaxDeduction = 0;
    let totalPatients = 0;
    
    let totalClinicRevenue = 0;
    let totalLabRevenue = 0;
    let totalNursingRevenue = 0;
    let totalLabCount = 0;
    let totalNursingCount = 0;

    if (viewMode === 'monthly') {
      const prefix = `${selectedYear}-${selectedMonth < 10 ? '0' + selectedMonth : selectedMonth}`;
      const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();

      for (let d = 1; d <= daysInMonth; d++) {
        const dayStr = d < 10 ? `0${d}` : `${d}`;
        const fullDate = `${prefix}-${dayStr}`;
        
        const rev = revenueByDate[fullDate] || 0;
        const rawRev = rawRevenueByDate[fullDate] || 0;
        const exp = expensesByDate[fullDate] || 0;
        const tax = taxDeductionByDate[fullDate] || 0;
        const count = patientsCountByDate[fullDate] || 0;
        
        const clinicRev = clinicRevenueByDate[fullDate] || 0;
        const labRev = labRevenueByDate[fullDate] || 0;
        const nursingRev = nursingRevenueByDate[fullDate] || 0;
        const labCount = labCountByDate[fullDate] || 0;
        const nursingCount = nursingCountByDate[fullDate] || 0;

        totalRevenue += rev;
        totalRawRevenue += rawRev;
        totalExpenses += exp;
        totalTaxDeduction += tax;
        totalPatients += count;
        
        totalClinicRevenue += clinicRev;
        totalLabRevenue += labRev;
        totalNursingRevenue += nursingRev;
        totalLabCount += labCount;
        totalNursingCount += nursingCount;

        chartData.push({
          label: String(d),
          date: fullDate,
          revenue: rev,
          rawRevenue: rawRev,
          taxDeduction: tax,
          expenses: exp,
          netProfit: rev - exp,
          patients: count,
          clinicRevenue: clinicRev,
          labRevenue: labRev,
          nursingRevenue: nursingRev,
          labCount,
          nursingCount
        });
      }
    } else {
      const prefix = `${selectedYear}-`;
      for (let m = 1; m <= 12; m++) {
        const mStr = m < 10 ? `0${m}` : `${m}`;
        const mPrefix = `${prefix}${mStr}`;
        
        let mRev = 0, mRawRev = 0, mExp = 0, mTax = 0, mCount = 0;
        let mClinicRev = 0, mLabRev = 0, mNursingRev = 0, mLabCount = 0, mNursingCount = 0;
        
        Object.keys(revenueByDate).forEach(date => {
          if (date.startsWith(mPrefix)) {
            mRev += revenueByDate[date];
            mRawRev += rawRevenueByDate[date];
            mExp += expensesByDate[date] || 0;
            mTax += taxDeductionByDate[date] || 0;
            mCount += patientsCountByDate[date] || 0;
            
            mClinicRev += clinicRevenueByDate[date] || 0;
            mLabRev += labRevenueByDate[date] || 0;
            mNursingRev += nursingRevenueByDate[date] || 0;
            mLabCount += labCountByDate[date] || 0;
            mNursingCount += nursingCountByDate[date] || 0;
          }
        });

        totalRevenue += mRev;
        totalRawRevenue += mRawRev;
        totalExpenses += mExp;
        totalTaxDeduction += mTax;
        totalPatients += mCount;
        
        totalClinicRevenue += mClinicRev;
        totalLabRevenue += mLabRev;
        totalNursingRevenue += mNursingRev;
        totalLabCount += mLabCount;
        totalNursingCount += mNursingCount;

        chartData.push({
          label: months.find(x => x.value === m)?.label || String(m),
          date: mPrefix,
          revenue: mRev,
          rawRevenue: mRawRev,
          taxDeduction: mTax,
          expenses: mExp,
          netProfit: mRev - mExp,
          patients: mCount,
          clinicRevenue: mClinicRev,
          labRevenue: mLabRev,
          nursingRevenue: mNursingRev,
          labCount: mLabCount,
          nursingCount: mNursingCount
        });
      }
    }

    const additionalExpenses = viewMode === 'yearly' ? (fixedClinicExpenses * 12) : fixedClinicExpenses;
    totalExpenses += additionalExpenses;
    const netProfit = totalRevenue - totalExpenses;
    const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;
    
    const target = viewMode === 'yearly' ? clinicTarget * 12 : clinicTarget;
    const targetProgress = target > 0 ? Math.min((totalRevenue / target) * 100, 100) : 0;

    return {
      chartData,
      totalRevenue,
      totalRawRevenue,
      totalExpenses,
      totalTaxDeduction,
      totalPatients,
      netProfit,
      profitMargin,
      targetProgress,
      target,
      totalClinicRevenue,
      totalLabRevenue,
      totalNursingRevenue,
      totalLabCount,
      totalNursingCount
    };
  }, [selectedYear, selectedMonth, viewMode, patients, archivedPatients, expenseItems, labRecords, nursingRecords, clinicTarget, clinicTaxPercentage, enableTaxOnBills]);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
        <div>
          <h2 className="text-xl font-black text-slate-800 flex items-center gap-2">
            <PieChartIcon className="w-6 h-6 text-indigo-600" />
            المنصة المالية والتحليلات
          </h2>
          <p className="text-sm text-slate-500 font-medium mt-1">
            تقارير وإحصائيات مالية دقيقة لا تستهلك موارد الجهاز
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-slate-100 p-1 rounded-xl flex items-center gap-1">
            <button
              onClick={() => setViewMode('monthly')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'monthly' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-800'}`}
            >
              شهري
            </button>
            <button
              onClick={() => setViewMode('yearly')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'yearly' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-800'}`}
            >
              سنوي
            </button>
          </div>
          
          {viewMode === 'monthly' && (
            <select 
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-xl px-4 py-2 font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
            >
              {months.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          )}
          <select 
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-xl px-4 py-2 font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
          >
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Revenue */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden group">
          <div className="absolute -right-4 -top-4 w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center transition-transform group-hover:scale-110">
            <TrendingUp className="w-6 h-6 text-emerald-500" />
          </div>
          <p className="text-sm text-slate-500 font-bold">صافي الإيرادات بعد الضريبة</p>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-3xl font-black text-slate-800">{analyticsData.totalRevenue.toLocaleString()}</span>
            <span className="text-sm font-bold text-slate-400">ج.م</span>
          </div>
          {enableTaxOnBills && (
            <div className="mt-3 flex justify-between items-center bg-slate-50 rounded px-2 py-1">
              <span className="text-[10px] font-bold text-slate-500">إجمالي الإيرادات</span>
              <span className="text-[10px] font-bold text-slate-700">{analyticsData.totalRawRevenue.toLocaleString()}</span>
            </div>
          )}
        </div>

        {/* Expenses */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden group">
          <div className="absolute -right-4 -top-4 w-16 h-16 bg-rose-50 rounded-full flex items-center justify-center transition-transform group-hover:scale-110">
            <TrendingDown className="w-6 h-6 text-rose-500" />
          </div>
          <p className="text-sm text-slate-500 font-bold">إجمالي المصروفات</p>
          <div className="mt-2 flex flex-col">
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-black text-slate-800">{analyticsData.totalExpenses.toLocaleString()}</span>
              <span className="text-sm font-bold text-slate-400">ج.م</span>
            </div>
            {fixedClinicExpenses > 0 && (
              <span className="text-[10px] text-slate-400 font-bold mt-1">
                يشمل المصروفات الثابتة التلقائية ({viewMode === 'yearly' ? fixedClinicExpenses * 12 : fixedClinicExpenses})
              </span>
            )}
          </div>
          {enableTaxOnBills && (
            <div className="mt-3 flex justify-between items-center bg-rose-50 rounded px-2 py-1">
              <span className="text-[10px] font-bold text-rose-600">الضرائب المخصومة ({clinicTaxPercentage}%)</span>
              <span className="text-[10px] font-bold text-rose-700">{analyticsData.totalTaxDeduction.toLocaleString()}</span>
            </div>
          )}
        </div>

        {/* Net Profit */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden group">
          <div className="absolute -right-4 -top-4 w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center transition-transform group-hover:scale-110">
            <DollarSign className="w-6 h-6 text-indigo-500" />
          </div>
          <p className="text-sm text-slate-500 font-bold">صافي الربح الفعلي</p>
          <div className="mt-2 flex items-baseline gap-1">
            <span className={`text-3xl font-black ${analyticsData.netProfit >= 0 ? 'text-indigo-600' : 'text-rose-600'}`}>
              {analyticsData.netProfit.toLocaleString()}
            </span>
            <span className="text-sm font-bold text-slate-400">ج.م</span>
          </div>
          <div className="mt-3 flex items-center gap-1.5 text-xs font-bold text-indigo-600 bg-indigo-50 w-fit px-2 py-1 rounded-md">
            <Activity className="w-3.5 h-3.5" />
            هامش الربح: {analyticsData.profitMargin.toFixed(1)}%
          </div>
        </div>

        {/* Target */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden">
           <div className="absolute -right-4 -top-4 w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center">
            <ArrowUpRight className="w-6 h-6 text-amber-500" />
          </div>
          <p className="text-sm text-slate-500 font-bold">
            المستهدف {viewMode === 'yearly' ? 'السنوي' : 'الشهري'} ({analyticsData.target.toLocaleString()})
          </p>
          <div className="mt-2">
            <span className="text-2xl font-black text-slate-800">{analyticsData.targetProgress.toFixed(1)}%</span>
          </div>
          <div className="mt-3 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all duration-1000 ${analyticsData.targetProgress >= 100 ? 'bg-emerald-500' : 'bg-amber-500'}`}
              style={{ width: `${Math.min(analyticsData.targetProgress, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Department Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-indigo-600 mb-1">إجمالي العيادة (كشوفات وإجراءات)</p>
            <p className="text-xl font-black text-indigo-700">{analyticsData.totalClinicRevenue.toLocaleString()} <span className="text-[10px] font-bold text-indigo-400">ج.م</span></p>
          </div>
          <div className="text-left">
            <p className="text-xs font-bold text-indigo-500 mb-1">عدد المرضى</p>
            <p className="text-xl font-black text-indigo-900">{analyticsData.totalPatients.toLocaleString()}</p>
          </div>
        </div>
        
        <div className="bg-sky-50/50 p-4 rounded-xl border border-sky-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-sky-600 mb-1">إجمالي المعمل (التحاليل)</p>
            <p className="text-xl font-black text-sky-700">{analyticsData.totalLabRevenue.toLocaleString()} <span className="text-[10px] font-bold text-sky-400">ج.م</span></p>
          </div>
          <div className="text-left">
            <p className="text-xs font-bold text-sky-500 mb-1">طلبات المعمل</p>
            <p className="text-xl font-black text-sky-900">{analyticsData.totalLabCount.toLocaleString()}</p>
          </div>
        </div>

        <div className="bg-teal-50/50 p-4 rounded-xl border border-teal-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-teal-600 mb-1">إجمالي التمريض (الخدمات)</p>
            <p className="text-xl font-black text-teal-700">{analyticsData.totalNursingRevenue.toLocaleString()} <span className="text-[10px] font-bold text-teal-400">ج.م</span></p>
          </div>
          <div className="text-left">
            <p className="text-xs font-bold text-teal-500 mb-1">طلبات التمريض</p>
            <p className="text-xl font-black text-teal-900">{analyticsData.totalNursingCount.toLocaleString()}</p>
          </div>
        </div>
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Revenue vs Expenses Area Chart */}
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
          <h3 className="text-base font-bold text-slate-800 mb-6 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-500" />
            منحنى الإيرادات والمصروفات ({viewMode === 'yearly' ? 'شهرياً' : 'يومياً'})
          </h3>
          <div className="h-72 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analyticsData.chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorExp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} tickFormatter={(value) => `${value / 1000}k`} />
                <RechartsTooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  itemStyle={{ fontWeight: 'bold' }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '13px', fontWeight: 'bold', paddingTop: '10px' }}/>
                <Area type="monotone" dataKey="revenue" name="صافي الإيرادات" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorRev)" />
                <Area type="monotone" dataKey="expenses" name="المصروفات" stroke="#f43f5e" strokeWidth={3} fillOpacity={1} fill="url(#colorExp)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Daily Profit Bar Chart */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
          <h3 className="text-base font-bold text-slate-800 mb-6 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-indigo-500" />
            صافي الربح
          </h3>
          <div className="h-72 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analyticsData.chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                <RechartsTooltip 
                  cursor={{fill: '#f8fafc'}}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar 
                  dataKey="netProfit" 
                  name="الربح" 
                  radius={[4, 4, 0, 0]}
                  fill="#6366f1"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>


      {/* Expenses Review Section */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden mb-6">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <TrendingDown className="w-5 h-5 text-rose-500" />
            مراجعة المصروفات ({viewMode === 'yearly' ? 'سنوي' : 'شهري'})
          </h3>
        </div>
        <div className="p-5 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
              <h4 className="text-sm font-bold text-slate-700 mb-2">المصروفات الثابتة (إيجار، رواتب ثابتة، إلخ)</h4>
              <div className="flex items-baseline gap-1 text-rose-600">
                <span className="text-2xl font-black">{viewMode === 'yearly' ? (fixedClinicExpenses * 12).toLocaleString() : fixedClinicExpenses.toLocaleString()}</span>
                <span className="text-xs font-bold">ج.م</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">يتم احتسابها تلقائياً مع كل شهر.</p>
            </div>
            
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
              <h4 className="text-sm font-bold text-slate-700 mb-2">إجمالي المصروفات اليومية والنثريات المتغيرة</h4>
              <div className="flex items-baseline gap-1 text-rose-600">
                <span className="text-2xl font-black">{
                  (() => {
                    const prefix = viewMode === 'monthly' ? `${selectedYear}-${selectedMonth < 10 ? '0' + selectedMonth : selectedMonth}` : `${selectedYear}-`;
                    const filtered = expenseItems.filter(it => it.date.startsWith(prefix));
                    return filtered.reduce((sum, it) => sum + it.amount, 0).toLocaleString();
                  })()
                }</span>
                <span className="text-xs font-bold">ج.م</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">إجمالي البنود التي تم صرفها بشكل يومي خلال هذه الفترة.</p>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold text-slate-700 mb-3 border-b border-slate-100 pb-2">سجل المصروفات اليومية</h4>
            <div className="max-h-[300px] overflow-y-auto">
              <table className="w-full text-right border-collapse">
                <thead className="sticky top-0 bg-white">
                  <tr className="bg-slate-50 border-y border-slate-100">
                    <th className="py-2 px-3 text-xs font-black text-slate-500">التاريخ</th>
                    <th className="py-2 px-3 text-xs font-black text-slate-500">البيان</th>
                    <th className="py-2 px-3 text-xs font-black text-slate-500">القسم / التصنيف</th>
                    <th className="py-2 px-3 text-xs font-black text-slate-500">المبلغ</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const prefix = viewMode === 'monthly' ? `${selectedYear}-${selectedMonth < 10 ? '0' + selectedMonth : selectedMonth}` : `${selectedYear}-`;
                    const filtered = expenseItems.filter(it => it.date.startsWith(prefix)).sort((a, b) => b.date.localeCompare(a.date));
                    
                    if (filtered.length === 0) {
                      return (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-sm font-bold text-slate-400">لا توجد مصروفات يومية مسجلة لهذه الفترة</td>
                        </tr>
                      );
                    }

                    return filtered.map(item => (
                      <tr key={item.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                        <td className="py-2 px-3 text-xs font-bold text-slate-600">{item.date}</td>
                        <td className="py-2 px-3 text-xs font-bold text-slate-800">{item.title}</td>
                        <td className="py-2 px-3 text-xs font-bold text-slate-500">
                          <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px]">{item.category}</span>
                        </td>
                        <td className="py-2 px-3 text-xs font-black text-rose-600">{item.amount.toLocaleString()} ج.م</td>
                      </tr>
                    ));
                  })()}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Data Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Table2 className="w-5 h-5 text-slate-500" />
            جدول البيانات التفصيلي ({viewMode === 'yearly' ? 'الشهور' : 'الأيام'})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="py-3 px-4 text-xs font-black text-slate-500 whitespace-nowrap">{viewMode === 'yearly' ? 'الشهر' : 'اليوم والتاريخ'}</th>
                <th className="py-3 px-4 text-xs font-black text-slate-500 whitespace-nowrap border-r border-slate-200 bg-indigo-50/30">العيادة (مرضى / إيراد)</th>
                <th className="py-3 px-4 text-xs font-black text-slate-500 whitespace-nowrap border-r border-slate-200 bg-sky-50/30">المعمل (سجلات / إيراد)</th>
                <th className="py-3 px-4 text-xs font-black text-slate-500 whitespace-nowrap border-r border-slate-200 bg-teal-50/30">التمريض (سجلات / إيراد)</th>
                <th className="py-3 px-4 text-xs font-black text-slate-800 whitespace-nowrap border-r border-slate-200">إجمالي الإيرادات</th>
                {enableTaxOnBills && (
                  <th className="py-3 px-4 text-xs font-black text-slate-500 whitespace-nowrap">الضرائب المخصومة</th>
                )}
                <th className="py-3 px-4 text-xs font-black text-slate-500 whitespace-nowrap">صافي الإيرادات</th>
                <th className="py-3 px-4 text-xs font-black text-slate-500 whitespace-nowrap">المصروفات</th>
                <th className="py-3 px-4 text-xs font-black text-slate-500 whitespace-nowrap">صافي الربح</th>
              </tr>
            </thead>
            <tbody>
              {analyticsData.chartData.map((row, idx) => (
                <tr key={idx} className="border-b border-slate-50 hover:bg-slate-50/50 transition">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-600">
                        {row.label}
                      </div>
                      <span className="text-xs font-bold text-slate-400">{row.date}</span>
                    </div>
                  </td>
                  {/* Clinic */}
                  <td className="py-3 px-4 text-sm font-bold border-r border-slate-100 bg-indigo-50/10">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-slate-500 text-[10px]">{row.patients > 0 ? `${row.patients} كشف` : '-'}</span>
                      <span className="text-indigo-600">{row.clinicRevenue > 0 ? row.clinicRevenue.toLocaleString() : '-'}</span>
                    </div>
                  </td>
                  {/* Lab */}
                  <td className="py-3 px-4 text-sm font-bold border-r border-slate-100 bg-sky-50/10">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-slate-500 text-[10px]">{row.labCount > 0 ? `${row.labCount} طلب` : '-'}</span>
                      <span className="text-sky-600">{row.labRevenue > 0 ? row.labRevenue.toLocaleString() : '-'}</span>
                    </div>
                  </td>
                  {/* Nursing */}
                  <td className="py-3 px-4 text-sm font-bold border-r border-slate-100 bg-teal-50/10">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-slate-500 text-[10px]">{row.nursingCount > 0 ? `${row.nursingCount} طلب` : '-'}</span>
                      <span className="text-teal-600">{row.nursingRevenue > 0 ? row.nursingRevenue.toLocaleString() : '-'}</span>
                    </div>
                  </td>

                  <td className="py-3 px-4 text-sm font-black text-slate-700 border-r border-slate-100">
                    {row.rawRevenue > 0 ? row.rawRevenue.toLocaleString() : '-'}
                  </td>
                  {enableTaxOnBills && (
                    <td className="py-3 px-4 text-sm font-bold text-rose-500">
                      {row.taxDeduction > 0 ? row.taxDeduction.toLocaleString() : '-'}
                    </td>
                  )}
                  <td className="py-3 px-4 text-sm font-bold text-emerald-600">
                    {row.revenue > 0 ? row.revenue.toLocaleString() : '-'}
                  </td>
                  <td className="py-3 px-4 text-sm font-bold text-rose-600">
                    {row.expenses > 0 ? row.expenses.toLocaleString() : '-'}
                  </td>
                  <td className="py-3 px-4 text-sm font-bold">
                    <span className={`px-2 py-1 rounded ${row.netProfit > 0 ? 'bg-emerald-50 text-emerald-700' : row.netProfit < 0 ? 'bg-rose-50 text-rose-700' : 'text-slate-400'}`}>
                      {row.netProfit !== 0 ? row.netProfit.toLocaleString() : '-'}
                    </span>
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50/80 font-black">
                <td className="py-4 px-4 text-sm text-slate-700">الإجمالي</td>
                <td className="py-4 px-4 text-sm text-slate-700 border-r border-slate-200">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-slate-500 text-[10px]">{analyticsData.totalPatients.toLocaleString()} كشف</span>
                    <span className="text-indigo-700">{analyticsData.totalClinicRevenue.toLocaleString()}</span>
                  </div>
                </td>
                <td className="py-4 px-4 text-sm text-slate-700 border-r border-slate-200">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-slate-500 text-[10px]">{analyticsData.totalLabCount.toLocaleString()} طلب</span>
                    <span className="text-sky-700">{analyticsData.totalLabRevenue.toLocaleString()}</span>
                  </div>
                </td>
                <td className="py-4 px-4 text-sm text-slate-700 border-r border-slate-200">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-slate-500 text-[10px]">{analyticsData.totalNursingCount.toLocaleString()} طلب</span>
                    <span className="text-teal-700">{analyticsData.totalNursingRevenue.toLocaleString()}</span>
                  </div>
                </td>
                <td className="py-4 px-4 text-sm text-slate-800 border-r border-slate-200">{analyticsData.totalRawRevenue.toLocaleString()}</td>
                {enableTaxOnBills && (
                  <td className="py-4 px-4 text-sm text-rose-600">{analyticsData.totalTaxDeduction.toLocaleString()}</td>
                )}
                <td className="py-4 px-4 text-sm text-emerald-700">{analyticsData.totalRevenue.toLocaleString()}</td>
                <td className="py-4 px-4 text-sm text-rose-700">{analyticsData.totalExpenses.toLocaleString()}</td>
                <td className={`py-4 px-4 text-sm ${analyticsData.netProfit >= 0 ? 'text-indigo-600' : 'text-rose-600'}`}>
                  {analyticsData.netProfit.toLocaleString()}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
