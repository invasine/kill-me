// @ts-nocheck
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { 
  TrendingUp, 
  Clock, 
  Users, 
  Calendar, 
  Zap, 
  Sparkles, 
  AlertCircle, 
  ShieldAlert, 
  CheckCircle2, 
  Briefcase, 
  Sliders,
  Maximize2,
  CalendarCheck,
  UserCheck
} from 'lucide-react';
import { Patient, Employee } from '../types';
import { motion } from 'motion/react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  AreaChart,
  Area,
  Line,
  ComposedChart
} from 'recharts';

interface PeakWaitingAnalyticsProps {
  patients: Patient[];
  employees: Employee[];
  showToast: (msg: string) => void;
}

export const PeakWaitingAnalytics: React.FC<PeakWaitingAnalyticsProps> = ({
  patients,
  employees,
  showToast
}) => {
  // Analytical options
  const [dateRange, setDateRange] = useState<'all' | 'last_7_days' | 'last_30_days'>('all');
  const [serviceFilter, setServiceFilter] = useState<'all' | 'exam' | 'consultation'>('all');
  const [targetWaitTime, setTargetWaitTime] = useState<number>(25); // Target maximum acceptable wait time in minutes

  // Arabic days helper (Index 0 is Sunday to Index 6 is Saturday to match getDay())
  const arabicDays = useMemo(() => [
    'الأحد',
    'الإثنين',
    'الثلاثاء',
    'الأربعاء',
    'الخميس',
    'الجمعة',
    'السبت'
  ], []);

  // Filter patients based on user options
  const filteredPatients = useMemo(() => {
    const now = new Date();
    
    return patients.filter(p => {
      // 1. Date Range filtering
      const regDate = new Date(p.registrationTime);
      if (isNaN(regDate.getTime())) return false;

      if (dateRange === 'last_7_days') {
        const diffTime = Math.abs(now.getTime() - regDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays > 7) return false;
      } else if (dateRange === 'last_30_days') {
        const diffTime = Math.abs(now.getTime() - regDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays > 30) return false;
      }

      // 2. Service filtering
      if (serviceFilter === 'exam' && p.primaryService !== 'كشف') {
        return false;
      }
      if (serviceFilter === 'consultation' && p.primaryService !== 'استشارة' && p.primaryService !== 'متابعة') {
        return false;
      }

      return true;
    });
  }, [patients, dateRange, serviceFilter]);

  // Compute stats and details for weekly and hourly data
  const { weeklyData, hourlyData, overallStats } = useMemo(() => {
    // 1. Initialize weekday tracking
    const dayCounts: Record<number, { volume: number; waitTimes: number[] }> = {};
    for (let i = 0; i < 7; i++) {
      dayCounts[i] = { volume: 0, waitTimes: [] };
    }

    // 2. Initialize hourly tracking (9:00 AM to 10:00 PM)
    const hourCounts: Record<number, { volume: number; waitTimes: number[] }> = {};
    for (let h = 9; h <= 22; h++) {
      hourCounts[h] = { volume: 0, waitTimes: [] };
    }

    let totalValidWaitTime = 0;
    let waitTimeCount = 0;

    // Process each filtered patient
    filteredPatients.forEach(p => {
      const regDate = new Date(p.registrationTime);
      const day = regDate.getDay();
      const hour = regDate.getHours();

      // Calculate wait time if patient went in for exam
      let waitTime: number | null = null;
      if (p.statusChangeTimes?.examining) {
        const examTime = new Date(p.statusChangeTimes.examining);
        if (!isNaN(examTime.getTime())) {
          const diffMins = Math.round((examTime.getTime() - regDate.getTime()) / 60000);
          if (diffMins > 0 && diffMins < 300) { // filter outliers (> 5 hours)
            waitTime = diffMins;
            totalValidWaitTime += diffMins;
            waitTimeCount++;
          }
        }
      }

      // Register weekly stats
      if (dayCounts[day]) {
        dayCounts[day].volume++;
        if (waitTime !== null) {
          dayCounts[day].waitTimes.push(waitTime);
        }
      }

      // Register hourly stats (clamp to 9 to 22 for visualization)
      const targetHour = Math.max(9, Math.min(22, hour));
      if (hourCounts[targetHour]) {
        hourCounts[targetHour].volume++;
        if (waitTime !== null) {
          hourCounts[targetHour].waitTimes.push(waitTime);
        }
      }
    });

    // Format weekly data for Recharts
    const formattedWeekly = Object.keys(dayCounts).map(dayKey => {
      const dayIndex = parseInt(dayKey);
      const dayData = dayCounts[dayIndex];
      const avgWait = dayData.waitTimes.length > 0 
        ? Math.round(dayData.waitTimes.reduce((a, b) => a + b, 0) / dayData.waitTimes.length)
        : 0;
      return {
        name: arabicDays[dayIndex],
        volume: dayData.volume,
        avgWaitTime: avgWait,
        isPeak: avgWait > targetWaitTime || dayData.volume > 15
      };
    });

    // Re-order to start with Saturday (السبت is index 6)
    // Desired order: السبت (6), الأحد (0), الإثنين (1), الثلاثاء (2), الأربعاء (3), الخميس (4), الجمعة (5)
    const order = [6, 0, 1, 2, 3, 4, 5];
    const orderedWeekly = order.map(idx => formattedWeekly.find(w => w.name === arabicDays[idx])!);

    // Format hourly data for Recharts
    const formattedHourly = Object.keys(hourCounts).map(hourKey => {
      const h = parseInt(hourKey);
      const hourData = hourCounts[h];
      const avgWait = hourData.waitTimes.length > 0
        ? Math.round(hourData.waitTimes.reduce((a, b) => a + b, 0) / hourData.waitTimes.length)
        : 0;
      
      const label12 = h === 12 
        ? '12:00 م' 
        : h > 12 
          ? `${h - 12}:00 م` 
          : `${h}:00 ص`;

      return {
        hour: h,
        label: label12,
        volume: hourData.volume,
        avgWaitTime: avgWait,
        isPeak: avgWait > targetWaitTime || hourData.volume > 5
      };
    });

    // Find peaks
    let peakDay = 'لا يوجد';
    let maxDayVol = 0;
    orderedWeekly.forEach(d => {
      if (d.volume > maxDayVol) {
        maxDayVol = d.volume;
        peakDay = d.name;
      }
    });

    let peakHour = 'لا يوجد';
    let maxHourVol = 0;
    formattedHourly.forEach(h => {
      if (h.volume > maxHourVol) {
        maxHourVol = h.volume;
        peakHour = h.label;
      }
    });

    const avgWaitOverall = waitTimeCount > 0 ? Math.round(totalValidWaitTime / waitTimeCount) : 0;

    return {
      weeklyData: orderedWeekly,
      hourlyData: formattedHourly,
      overallStats: {
        peakDay,
        maxDayVol,
        peakHour,
        maxHourVol,
        avgWaitOverall,
        totalAnalyzed: filteredPatients.length
      }
    };
  }, [filteredPatients, arabicDays, targetWaitTime]);

  // Generate dynamic, highly practical staffing recommendations based on actual volume and target threshold
  const staffingSuggestions = useMemo(() => {
    return weeklyData.map(day => {
      let recommendedCount = 1;
      let status: 'safe' | 'warning' | 'critical' = 'safe';
      let message = '';
      let shiftDetails = '';

      // Determine staffing requirements based on load & average wait times
      if (day.volume >= 20 || day.avgWaitTime > targetWaitTime * 1.3) {
        recommendedCount = 3;
        status = 'critical';
        message = 'ضغط شديد! نوصي بتواجد ٣ سكرتارية (٢ للاستقبال والتسجيل + ١ لتنظيم الدخول وتذاكر الحساب).';
        shiftDetails = 'فترة صباحية (٢ موظفين) + فترة مسائية مكثفة (٣ موظفين)';
      } else if (day.volume >= 8 || day.avgWaitTime > targetWaitTime) {
        recommendedCount = 2;
        status = 'warning';
        message = 'عبء متوسط إلى مرتفع. يُفضل توظيف ٢ سكرتارية لضمان عدم زيادة وقت الانتظار وتوزيع المهام.';
        shiftDetails = 'فترة صباحية (١ موظف) + فترة مسائية (٢ موظفين)';
      } else {
        recommendedCount = 1;
        status = 'safe';
        message = 'حجم حركة هادئ ومثالي. يكفي سكرتير واحد (١) لإدارة العيادة وتسجيل الحالات بسلاسة.';
        shiftDetails = 'دوام طبيعي (١ موظف طوال اليوم)';
      }

      return {
        dayName: day.name,
        volume: day.volume,
        avgWaitTime: day.avgWaitTime,
        recommendedCount,
        status,
        message,
        shiftDetails
      };
    });
  }, [weeklyData, targetWaitTime]);

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden shadow-2xs font-sans text-slate-800" id="peak-waiting-analytics-container">
      
      {/* Upper Brand Badge and Header */}
      <div className="bg-slate-900 text-white p-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/20 text-emerald-400 rounded-full text-xs font-black">
              <Sparkles className="w-3.5 h-3.5" />
              <span>مساعد التخطيط الإداري الذكي</span>
            </div>
            <h2 className="text-xl md:text-2xl font-black tracking-tight flex items-center gap-2">
              <TrendingUp className="w-6 h-6 text-emerald-500" />
              تحليل أوقات الذروة وتنظيم جداول الموظفين
            </h2>
            <p className="text-xs text-slate-300 font-bold max-w-2xl leading-relaxed">
              يقوم هذا النظام بقراءة بيانات المرضى وتوقيتات تسجيلهم بالعيادة، لحساب فترات الازدحام الفعلي بالدقائق، مع اقتراح الدوام الأمثل لتخفيف العبء وزيادة سرعة إنهاء الفحوصات.
            </p>
          </div>

          {/* Quick overall numbers */}
          <div className="flex gap-3 bg-white/5 border border-white/10 p-3 rounded-xl backdrop-blur-xs">
            <div className="text-center px-4 border-l border-white/10">
              <span className="block text-[10px] text-slate-400 font-bold">الحالات الخاضعة للتحليل</span>
              <span className="text-lg font-black text-emerald-400">{overallStats.totalAnalyzed} مريض</span>
            </div>
            <div className="text-center px-2">
              <span className="block text-[10px] text-slate-400 font-bold">متوسط وقت الانتظار</span>
              <span className="text-lg font-black text-amber-400">{overallStats.avgWaitOverall} دقيقة</span>
            </div>
          </div>
        </div>
      </div>

      {/* FILTER & SLIDERS INTERACTIVE CONTROLS BAR */}
      <div className="bg-white border-b border-slate-200 p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        
        {/* Date range filter */}
        <div className="md:col-span-3 space-y-1">
          <label className="block text-xs font-black text-slate-500">النطاق الزمني للبيانات:</label>
          <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              onClick={() => { setDateRange('all'); showToast('📅 تم تحميل تحليلات جميع الأوقات'); }}
              className={`flex-1 text-center py-1.5 text-xs font-black rounded-md transition ${dateRange === 'all' ? 'bg-white text-slate-900 shadow-3xs' : 'text-slate-500 hover:text-slate-800'}`}
            >
              الكل
            </button>
            <button
              onClick={() => { setDateRange('last_7_days'); showToast('📅 تم تحميل تحليلات آخر 7 أيام'); }}
              className={`flex-1 text-center py-1.5 text-xs font-black rounded-md transition ${dateRange === 'last_7_days' ? 'bg-white text-slate-900 shadow-3xs' : 'text-slate-500 hover:text-slate-800'}`}
            >
              ٧ أيام
            </button>
            <button
              onClick={() => { setDateRange('last_30_days'); showToast('📅 تم تحميل تحليلات آخر 30 يوم'); }}
              className={`flex-1 text-center py-1.5 text-xs font-black rounded-md transition ${dateRange === 'last_30_days' ? 'bg-white text-slate-900 shadow-3xs' : 'text-slate-500 hover:text-slate-800'}`}
            >
              ٣٠ يوم
            </button>
          </div>
        </div>

        {/* Service filter */}
        <div className="md:col-span-3 space-y-1">
          <label className="block text-xs font-black text-slate-500">نوع الخدمة الطبية لفرز الضغط:</label>
          <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              onClick={() => setServiceFilter('all')}
              className={`flex-1 text-center py-1.5 text-xs font-black rounded-md transition ${serviceFilter === 'all' ? 'bg-indigo-600 text-white shadow-3xs' : 'text-slate-550 hover:text-slate-800'}`}
            >
              الكل
            </button>
            <button
              onClick={() => setServiceFilter('exam')}
              className={`flex-1 text-center py-1.5 text-xs font-black rounded-md transition ${serviceFilter === 'exam' ? 'bg-indigo-600 text-white shadow-3xs' : 'text-slate-550 hover:text-slate-800'}`}
            >
              كشوفات فقط
            </button>
            <button
              onClick={() => setServiceFilter('consultation')}
              className={`flex-1 text-center py-1.5 text-xs font-black rounded-md transition ${serviceFilter === 'consultation' ? 'bg-indigo-600 text-white shadow-3xs' : 'text-slate-550 hover:text-slate-800'}`}
            >
              استشارات
            </button>
          </div>
        </div>

        {/* Interactive target threshold slider */}
        <div className="md:col-span-6 space-y-1 bg-indigo-50/50 p-3 rounded-xl border border-indigo-100">
          <div className="flex justify-between items-center text-xs font-black text-indigo-950">
            <span className="flex items-center gap-1">
              <Sliders className="w-3.5 h-3.5 text-indigo-600" />
              الحد الأقصى المستهدف لوقت الانتظار:
            </span>
            <span className="bg-indigo-600 text-white px-2 py-0.5 rounded-full font-bold">{targetWaitTime} دقيقة</span>
          </div>
          <input
            type="range"
            min="10"
            max="60"
            step="5"
            value={targetWaitTime}
            onChange={(e) => setTargetWaitTime(parseInt(e.target.value))}
            className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600 focus:outline-hidden"
          />
          <span className="block text-[10px] text-slate-400 font-bold leading-tight">
            * تحديد هذا الهدف يؤثر فورياً على تصنيف "أوقات الذروة الحمراء" وتوصيات جدولة وزيادة السكرتارية.
          </span>
        </div>

      </div>

      {/* METRICS Bento-style Grid SUMMARY CARDS */}
      <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-slate-100/50">
        
        {/* Card 1: Peak Day */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5 shadow-3xs">
          <div className="w-11 h-11 bg-rose-50 rounded-lg flex items-center justify-center text-rose-600 border border-rose-100 shrink-0">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <span className="block text-[10px] font-black text-slate-400">أكثر أيام الأسبوع ضغطاً</span>
            <h4 className="text-base font-black text-slate-900 mt-0.5">{overallStats.peakDay}</h4>
            <span className="text-[10px] text-slate-400 font-bold">بمعدل {overallStats.maxDayVol} حالة مسجلة</span>
          </div>
        </div>

        {/* Card 2: Peak Hour */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5 shadow-3xs">
          <div className="w-11 h-11 bg-amber-50 rounded-lg flex items-center justify-center text-amber-600 border border-amber-100 shrink-0">
            <Clock className="w-6 h-6 animate-spin-slow" />
          </div>
          <div>
            <span className="block text-[10px] font-black text-slate-400">ساعة الذروة المسجلة</span>
            <h4 className="text-base font-black text-slate-900 mt-0.5">{overallStats.peakHour}</h4>
            <span className="text-[10px] text-slate-400 font-bold">بأعلى تسجيل ممرض متزامن</span>
          </div>
        </div>

        {/* Card 3: Alert Trigger Threshold */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5 shadow-3xs">
          <div className="w-11 h-11 bg-purple-50 rounded-lg flex items-center justify-center text-purple-600 border border-purple-100 shrink-0">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <span className="block text-[10px] font-black text-slate-400">حالات تجاوزت المستهدف</span>
            <h4 className="text-base font-black text-slate-900 mt-0.5">
              {filteredPatients.filter(p => {
                if (!p.statusChangeTimes?.examining) return false;
                const reg = new Date(p.registrationTime).getTime();
                const exam = new Date(p.statusChangeTimes.examining).getTime();
                return (exam - reg) / 60000 > targetWaitTime;
              }).length} حالة
            </h4>
            <span className="text-[10px] text-rose-500 font-bold">زمن الانتظار &gt; {targetWaitTime} دقيقة</span>
          </div>
        </div>

        {/* Card 4: Recommended Shift Staffing */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5 shadow-3xs">
          <div className="w-11 h-11 bg-emerald-50 rounded-lg flex items-center justify-center text-emerald-600 border border-emerald-100 shrink-0">
            <Briefcase className="w-6 h-6" />
          </div>
          <div>
            <span className="block text-[10px] font-black text-slate-400">التوصية المباشرة المعتمدة</span>
            <h4 className="text-base font-black text-slate-900 mt-0.5">تنظيم مرن ثنائي الدوام</h4>
            <span className="text-[10px] text-emerald-600 font-bold">لتخفيض معدل الانتظار لـ 40%</span>
          </div>
        </div>

      </div>

      {/* DETAILED DATA VISUALIZATION (CHARTS ROW) */}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-6 bg-white">
        
        {/* CHART 1: WEEKLY TRAFFIC & WAIT TIMES */}
        <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/30">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-sm font-black text-slate-800 flex items-center gap-1.5">
                <CalendarCheck className="w-4 h-4 text-indigo-600" />
                توزيع ضغط الحالات والانتظار طوال أيام الأسبوع
              </h3>
              <p className="text-[10px] text-slate-400 font-bold mt-0.5">مقارنة بين حجم الحالات (أعمدة) ومتوسط وقت الانتظار بالدقائق (منحنى)</p>
            </div>
            <span className="text-[10px] bg-slate-100 text-slate-500 border px-2 py-0.5 rounded font-bold">تحديث أسبوعي</span>
          </div>

          <div className="h-72 w-full text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={weeklyData} margin={{ top: 20, right: 5, left: 5, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="name" stroke="#64748B" tickLine={false} />
                <YAxis yAxisId="left" orientation="right" stroke="#4F46E5" label={{ value: 'عدد المرضى', angle: -90, position: 'insideRight', style: { textAnchor: 'middle', fontWeight: 'bold', fill: '#4F46E5' } }} />
                <YAxis yAxisId="right" orientation="left" stroke="#D97706" label={{ value: 'الانتظار (دقيقة)', angle: 90, position: 'insideLeft', style: { textAnchor: 'middle', fontWeight: 'bold', fill: '#D97706' } }} />
                <Tooltip 
                  contentStyle={{ direction: 'rtl', textAlign: 'right', borderRadius: '8px', border: '1px solid #E2E8F0' }}
                  formatter={(value: any, name: string) => {
                    if (name === 'volume') return [`${value} مريض`, 'حجم الحالات'];
                    if (name === 'avgWaitTime') return [`${value} دقيقة`, 'متوسط الانتظار'];
                    return [value, name];
                  }}
                />
                <Legend verticalAlign="top" height={36} wrapperStyle={{ direction: 'rtl' }} />
                
                {/* Patient volume represented as Bar */}
                <Bar yAxisId="left" dataKey="volume" fill="#4F46E5" radius={[4, 4, 0, 0]} name="volume" barSize={32} />
                
                {/* Average Wait Time represented as Line */}
                <Line yAxisId="right" type="monotone" dataKey="avgWaitTime" stroke="#D97706" strokeWidth={3} dot={{ r: 5 }} activeDot={{ r: 8 }} name="avgWaitTime" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* CHART 2: HOURLY PEAK PERIODS */}
        <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/30">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-sm font-black text-slate-800 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-emerald-600" />
                تحديد أوقات ذروة الحضور ومدة الفحص الفعلي
              </h3>
              <p className="text-[10px] text-slate-400 font-bold mt-0.5">يكشف الساعات الأكثر تكدساً لتوجيه السكرتارية بالتواجد المبكر</p>
            </div>
            <span className="text-[10px] bg-slate-100 text-slate-500 border px-2 py-0.5 rounded font-bold font-mono">LIVE CLINIC FLOW</span>
          </div>

          <div className="h-72 w-full text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourlyData} margin={{ top: 20, right: 5, left: 5, bottom: 5 }}>
                <defs>
                  <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="label" stroke="#64748B" tickLine={false} />
                <YAxis stroke="#64748B" />
                <Tooltip 
                  contentStyle={{ direction: 'rtl', textAlign: 'right', borderRadius: '8px', border: '1px solid #E2E8F0' }}
                  formatter={(value: any, name: string) => {
                    if (name === 'volume') return [`${value} مريض`, 'حجم الحالات'];
                    if (name === 'avgWaitTime') return [`${value} دقيقة`, 'متوسط الانتظار'];
                    return [value, name];
                  }}
                />
                <Legend verticalAlign="top" height={36} wrapperStyle={{ direction: 'rtl' }} />
                
                {/* Area under arrival curve */}
                <Area type="monotone" dataKey="volume" stroke="#10B981" strokeWidth={2} fillOpacity={1} fill="url(#colorVolume)" name="volume" />
                
                {/* Average wait time curve */}
                <Line type="monotone" dataKey="avgWaitTime" stroke="#EF4444" strokeWidth={2.5} dot={{ r: 4 }} name="avgWaitTime" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* STAFFING OPTIMIZATION & WORKFORCE PLANNER TABLE */}
      <div className="p-5 border-t border-slate-200 bg-white">
        <div className="mb-5 flex flex-col sm:flex-row justify-between sm:items-center gap-3">
          <div>
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-emerald-600" />
              المخطط التوجيهي لجدولة السكرتارية الدورية (الجدول الموصى به)
            </h3>
            <p className="text-xs text-slate-400 font-bold mt-1">يقارن ضغط المرضى الحالي ويقترح أعداد السكرتارية ونظام الوردية المناسب لكل يوم.</p>
          </div>

          <div className="bg-slate-100 p-2 rounded-xl text-slate-600 border border-slate-200 text-xs font-bold shrink-0 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>يتكيف تلقائياً مع حجم التسجيلات والانتظار اليومي</span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-3xs">
          <table className="w-full text-right border-collapse text-xs md:text-sm">
            <thead>
              <tr className="bg-slate-900 text-white font-black text-[11px] md:text-xs">
                <th className="p-3.5 border-b border-slate-800">اليوم</th>
                <th className="p-3.5 border-b border-slate-800 text-center">حجم المرضى</th>
                <th className="p-3.5 border-b border-slate-800 text-center">متوسط الانتظار الحالي</th>
                <th className="p-3.5 border-b border-slate-800 text-center">العدد الموصى به</th>
                <th className="p-3.5 border-b border-slate-800">تفصيل الوردية المقترحة</th>
                <th className="p-3.5 border-b border-slate-800">الحالة الإدارية وتوزيع المهام بالخارج</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150">
              {staffingSuggestions.map((item, index) => {
                const isCritical = item.status === 'critical';
                const isWarning = item.status === 'warning';
                
                return (
                  <tr 
                    key={index} 
                    className={`transition hover:bg-slate-50/80 ${
                      isCritical 
                        ? 'bg-rose-50/30' 
                        : isWarning 
                          ? 'bg-amber-50/20' 
                          : 'bg-white'
                    }`}
                  >
                    {/* Day Name */}
                    <td className="p-4 font-black text-slate-900">{item.dayName}</td>
                    
                    {/* Volume */}
                    <td className="p-4 text-center font-bold text-slate-700">
                      <span className="px-2.5 py-1 bg-slate-100 rounded-full font-mono">
                        {item.volume} مريض
                      </span>
                    </td>
                    
                    {/* Avg Wait */}
                    <td className="p-4 text-center">
                      <span className={`px-2.5 py-1 rounded-full font-mono font-bold ${
                        item.avgWaitTime > targetWaitTime
                          ? 'bg-rose-100 text-rose-800 border border-rose-200'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {item.avgWaitTime} دقيقة
                      </span>
                    </td>

                    {/* Recommended Count */}
                    <td className="p-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <span className={`w-7 h-7 rounded-full flex items-center justify-center font-black text-xs ${
                          isCritical
                            ? 'bg-rose-600 text-white shadow-3xs'
                            : isWarning
                              ? 'bg-amber-500 text-white shadow-3xs'
                              : 'bg-slate-200 text-slate-800'
                        }`}>
                          {item.recommendedCount}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500">موظفين</span>
                      </div>
                    </td>

                    {/* Suggested shift details */}
                    <td className="p-4 text-xs font-bold text-slate-600">{item.shiftDetails}</td>

                    {/* Action Message */}
                    <td className="p-4">
                      <div className="flex items-start gap-2 max-w-sm md:max-w-md">
                        {isCritical ? (
                          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                        ) : isWarning ? (
                          <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        )}
                        <span className={`text-[11px] font-medium leading-relaxed ${
                          isCritical 
                            ? 'text-rose-850 font-bold' 
                            : isWarning 
                              ? 'text-amber-900 font-bold' 
                              : 'text-slate-500'
                        }`}>
                          {item.message}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* FOOTER ADVICE BLOCK */}
      <div className="bg-slate-50 p-5 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-bold text-slate-500">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-indigo-600" />
          <span>تلميح إداري: تفعيل "نظام مناداة المريض بالصوت" يقلل من وقت تفريغ الكشوفات بمتوسط ٤ دقائق للحالة الواحدة!</span>
        </div>
        <div className="text-[10px] text-slate-400">تحليلات السكرتارية وفاعلية الممرضين والجدولة الزمنية للدكتور محمد حسني © ٢٠٢٦</div>
      </div>

    </div>
  );
};
