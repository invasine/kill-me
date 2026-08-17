// @ts-nocheck
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Monitor, 
  Clock, 
  HeartPulse, 
  Sparkles, 
  Users, 
  Settings, 
  X, 
  Activity
} from 'lucide-react';
import { getLocalDateString } from '../utils';
import { listenToQueueState } from '../dbService';

export const PatientDisplayScreen: React.FC = () => {
  // Sync states
  const [clinicSyncCode, setClinicSyncCode] = useState<string>(() => {
    return localStorage.getItem('clinic_sync_code') || 'عيادة_مشتركة';
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [tempSyncCode, setTempSyncCode] = useState<string>(clinicSyncCode);
  
  // Queue is read from the server-backed patient collection.
  const [queueData, setQueueData] = useState<any>({
    currentExamPatient: null,
    nextPatient: null,
    followingPatients: [],
    todaysCount: 0,
    waitingCount: 0
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [isLocalSyncActive, setIsLocalSyncActive] = useState<boolean>(false);

  // Clock
  const [liveClock, setLiveClock] = useState<string>('');
  const [liveDate, setLiveDate] = useState<string>('');

  // Live time updater
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const timeOptions: Intl.DateTimeFormatOptions = {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      };
      const dateOptions: Intl.DateTimeFormatOptions = {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      };
      setLiveClock(now.toLocaleTimeString('ar-EG', timeOptions));
      setLiveDate(now.toLocaleDateString('ar-EG', dateOptions));
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Queue state is calculated on the server from PostgreSQL and delivered via SSE.
  useEffect(() => {
    const unsubscribe = listenToQueueState(
      (state: any) => {
        setQueueData(state);
        setIsLoading(false);
        setIsConnected(true);
      },
      (err: any) => {
        console.error('Queue display database error:', err);
        setIsLoading(false);
        setIsConnected(false);
        setIsLocalSyncActive(false);
      }
    );

    return () => unsubscribe?.();
  }, []);

  // Handle saving the sync code from settings modal
  const handleSaveSettings = () => {
    if (tempSyncCode.trim()) {
      setClinicSyncCode(tempSyncCode.trim());
      localStorage.setItem('clinic_sync_code', tempSyncCode.trim());
      setIsSettingsOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-800 font-sans relative select-none overflow-hidden" style={{ direction: 'rtl' }}>
      
      {/* Background Ambience elements */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-100/30 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-100/30 rounded-full blur-3xl pointer-events-none" />

      {/* TOP HEADER BLOCK */}
      <header className="bg-white border-b border-slate-200 py-5 px-6 md:px-12 flex flex-col md:flex-row justify-between items-center gap-4 shadow-xs relative z-10">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-md animate-pulse">
            <HeartPulse className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-800 tracking-tight">عيادة دكتور محمد حسني</h1>
            <p className="text-emerald-600 font-extrabold text-sm md:text-base tracking-wide mt-0.5">فحص شامل .... اطمئنان كامل</p>
          </div>
        </div>

        {/* Live Status indicator & Clock */}
        <div className="flex items-center gap-6">
          <div className="text-left md:text-right">
            <p className="text-lg font-black text-slate-800 font-mono tracking-wider">{liveClock || '00:00:00'}</p>
            <p className="text-xs font-bold text-slate-500 mt-0.5">{liveDate || 'جاري تحميل التاريخ...'}</p>
          </div>
          <div className="h-10 w-px bg-slate-200 hidden md:block" />
          <div className="hidden md:flex items-center gap-2 px-3.5 py-1.5 bg-emerald-50 border border-emerald-100 rounded-full text-emerald-800 text-xs font-black">
            <span className={`w-2.5 h-2.5 rounded-full ${isConnected || isLocalSyncActive ? 'bg-emerald-500 animate-ping' : 'bg-rose-500'}`} />
            <span>{isLocalSyncActive ? 'تزامن داخلي فوري وجاهز' : 'مزامنة سحابية نشطة'}</span>
          </div>
        </div>
      </header>

      {/* MAIN TWO-ZONE CONTENT */}
      <main className="flex-1 p-6 md:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 relative z-10 max-w-[1920px] mx-auto w-full">
        
        {/* RIGHT ZONE: EXAMINATION ROOM STATUS (60% width) */}
        <section className="lg:col-span-7 flex flex-col h-full justify-between">
          <div className="bg-white border-2 border-emerald-500 rounded-3xl p-8 md:p-12 shadow-xl flex-1 flex flex-col justify-center items-center relative overflow-hidden min-h-[420px]">
            
            {/* Header Badge */}
            <div className="absolute top-6 right-6 flex items-center gap-2 px-5 py-2 bg-emerald-600 text-white font-black text-base md:text-lg rounded-full shadow-sm animate-bounce">
              <Activity className="w-5 h-5" />
              <span>الحالة الحالية الآن بالداخل</span>
            </div>

            {/* Pulse effect animation in background */}
            <div className="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none">
              <div className="w-96 h-96 border-8 border-emerald-500 rounded-full animate-ping" />
            </div>

            {/* Large Patient Name display */}
            <AnimatePresence mode="wait">
              {queueData.currentExamPatient ? (
                <motion.div 
                  key={queueData.currentExamPatient.id}
                  initial={{ opacity: 0, scale: 0.95, y: 15 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -15 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                  className="text-center space-y-5 w-full px-4"
                >
                  <div className="flex items-center justify-center gap-3">
                    <span className="bg-emerald-100 text-emerald-900 border border-emerald-300 px-4 py-1 rounded-full text-base md:text-lg font-black shadow-xs">
                      الدور رقم: #{queueData.currentExamPatient.queueNumber}
                    </span>
                    <p className="text-slate-500 font-bold text-base md:text-lg">تفضل بالدخول لغرفة الكشف:</p>
                  </div>
                  <h2 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black text-emerald-800 leading-tight tracking-tight break-words font-sans py-2">
                    {queueData.currentExamPatient.name}
                  </h2>
                  <div className="inline-flex items-center gap-2 px-6 py-2 bg-slate-100 rounded-xl text-slate-600 font-bold text-sm md:text-base">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>توقيت الدخول: {new Date(queueData.currentExamPatient.statusChangeTimes?.examining || queueData.currentExamPatient.registrationTime).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </motion.div>
              ) : (
                <motion.div 
                  key="empty-exam"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-center space-y-4"
                >
                  <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400 mb-2">
                    <HeartPulse className="w-10 h-10" />
                  </div>
                  <h2 className="text-2xl md:text-3xl font-extrabold text-slate-400">لا يوجد حالات كشف حالياً بالداخل</h2>
                  <p className="text-sm md:text-base text-slate-400 font-medium">العيادة مستعدة لاستقبال الحالة القادمة بالانتظار</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* LEFT ZONE: WAITING QUEUE (40% width) */}
        <section className="lg:col-span-5 flex flex-col gap-6">
          
          {/* NEXT PATIENT UP CARD */}
          <div className="bg-white border-2 border-amber-400 rounded-3xl p-6 md:p-8 shadow-md relative overflow-hidden flex-1 flex flex-col justify-center min-h-[180px]">
            {/* Header label */}
            <div className="absolute top-4 left-4 bg-amber-500 text-white font-extrabold text-xs md:text-sm px-3.5 py-1 rounded-full shadow-xs">
              التالي عليه الدور
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-slate-400 font-extrabold text-xs md:text-sm tracking-wide block">الحالة القادمة بالانتظار:</span>
                {queueData.nextPatient?.queueNumber ? (
                  <span className="bg-amber-100 text-amber-900 border border-amber-300 font-black text-xs px-2.5 py-0.5 rounded-full">
                    الدور رقم: #{queueData.nextPatient.queueNumber}
                  </span>
                ) : null}
              </div>
              <AnimatePresence mode="wait">
                {queueData.nextPatient ? (
                  <motion.div
                    key={queueData.nextPatient.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.3 }}
                  >
                    <h3 className="text-3xl md:text-4xl font-black text-amber-700 truncate font-sans">
                      {queueData.nextPatient.name}
                    </h3>
                    {queueData.nextPatient.isPriority && (
                      <div className="mt-2 inline-flex items-center gap-1.5 bg-rose-100 border border-rose-300 text-rose-800 text-xs px-2.5 py-1 rounded-full font-bold select-none shrink-0">
                        🚨 حالة طارئة: {queueData.nextPatient.priorityReason}
                      </div>
                    )}
                  </motion.div>
                ) : (
                  <p className="text-slate-400 text-base md:text-lg font-bold">لا يوجد حالات انتظار متبقية لليوم</p>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* TWO SUBSEQUENT PATIENTS IN QUEUE */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <span className="text-slate-700 font-black text-sm md:text-base flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-500" />
                الحالات التالية في الانتظار
              </span>
              <span className="bg-slate-100 text-slate-600 text-xs font-bold px-2.5 py-1 rounded-full">
                إجمالي الانتظار: {queueData.waitingCount} حالات
              </span>
            </div>

            <div className="space-y-3">
              {queueData.followingPatients.length > 0 ? (
                queueData.followingPatients.map((patient, index) => (
                  <motion.div 
                    key={patient.id ? `queue-following-${patient.id}-${index}` : `queue-following-idx-${index}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1, duration: 0.3 }}
                    className="flex justify-between items-center bg-slate-50 border border-slate-150 p-4 rounded-2xl flex-wrap gap-2"
                  >
                    <div className="flex flex-col gap-1 w-full sm:w-auto flex-1">
                      <span className="text-slate-800 font-black text-base md:text-lg truncate">
                        {patient.name}
                      </span>
                      {patient.isPriority && (
                        <span className="inline-flex items-center gap-1 bg-rose-100 border border-rose-200 text-rose-700 text-[10px] px-2 py-0.5 rounded-full font-bold self-start shrink-0">
                          🚨 طارئة: {patient.priorityReason}
                        </span>
                      )}
                    </div>
                    {patient.queueNumber != null && (
                      <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 font-bold text-xs px-3 py-1 rounded-full shrink-0 h-fit font-mono">
                        الدور رقم #{patient.queueNumber}
                      </span>
                    )}
                  </motion.div>
                ))
              ) : (
                <div className="text-center py-6 text-slate-400 text-sm font-bold">
                  لا توجد حالات تالية في الانتظار بالعيادة حالياً
                </div>
              )}
            </div>
          </div>

          <div className="mt-2 text-center">
             <span className="inline-block bg-slate-50 border border-slate-200 text-slate-500 text-[10px] md:text-xs px-4 py-2 rounded-xl font-bold font-sans">
              ℹ️ تنويه: يتم احيانا تقديم بعض حالات الانتظار مثل كبار السن فوق ٦٥ و الرضع تحت الشهر و الحرارة أكثر من ٣٩ بناءً على التقييم الطبى، شكراً لتفهمكم.
             </span>
          </div>
        </section>
      </main>

      {/* GREETING MARQUEE/BANNER AT FOOTER */}
      <footer className="bg-slate-900 text-white/95 py-5 px-6 md:px-12 relative z-10 flex flex-col md:flex-row justify-between items-center gap-3 border-t border-slate-800 mt-auto">
        <div className="flex items-center gap-2.5 text-center md:text-right">
          <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
          <p className="text-base md:text-lg font-black tracking-wide">
            ترحيب من الدكتور محمد حسني وتمنياته بالشفاء العاجل لجميع المرضى الأعزاء 🌸
          </p>
        </div>
        <div className="text-slate-400 text-xs font-bold tracking-wider">
          شاشة عرض الدور المباشر للعيادات المبتكرة © ٢٠٢٦
        </div>
      </footer>

      {/* SCREEN CONFIGURATION TOGGLE */}
      <div className="fixed bottom-4 left-4 z-50">
        <button 
          onClick={() => setIsSettingsOpen(true)}
          className="p-3 bg-white hover:bg-slate-50 text-slate-600 rounded-xl shadow-lg border border-slate-250 transition flex items-center justify-center cursor-pointer"
          title="إعدادات الشاشة"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>

      {/* SCREEN CONFIGURATION MODAL */}
      <AnimatePresence>
        {isSettingsOpen && (
          <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center z-[9999] p-4 text-right">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl w-full max-w-md border border-slate-200 shadow-2xl overflow-hidden flex flex-col text-slate-800"
            >
              {/* Header */}
              <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-2 font-black">
                  <Settings className="w-5 h-5 text-indigo-400" />
                  <h3>إعدادات شاشة عرض الدور للانتظار</h3>
                </div>
                <button 
                  onClick={() => setIsSettingsOpen(false)}
                  className="text-white/80 hover:text-white p-1 hover:bg-white/15 rounded-full transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 space-y-5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-slate-700">كود المزامنة السحابي للعيادة (كود المزامنة):</label>
                  <input 
                    type="text"
                    value={tempSyncCode}
                    onChange={(e) => setTempSyncCode(e.target.value)}
                    placeholder="مثال: عيادة_محمد_حسني"
                    className="w-full px-4 py-2.5 bg-slate-100 text-slate-800 text-sm font-black border border-transparent rounded-xl focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-hidden"
                  />
                  <p className="text-[10px] text-slate-400 font-bold leading-relaxed">
                    * هام: يجب كتابة نفس الكود المفعل على جهاز السكرتارية أو جهاز الطبيب حتى تظهر الأسماء وتتزامن فورياً وتلقائياً.
                  </p>
                </div>
              </div>

              {/* Footer */}
              <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  onClick={() => setIsSettingsOpen(false)}
                  className="h-10 px-4 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs rounded-xl transition"
                >
                  إلغاء
                </button>
                <button
                  onClick={handleSaveSettings}
                  className="h-10 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl transition shadow-xs"
                >
                  تطبيق ومزامنة
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};
