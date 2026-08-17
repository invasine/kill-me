import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Lock, Calculator, TrendingUp, TrendingDown, DollarSign, FileText, CheckCircle, ShieldAlert, User, AlertTriangle } from 'lucide-react';

interface SmartShiftHandoverModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (actualCash: number, notes: string, secretaryName: string, suspicionReason: string) => void;
  shiftName: string;
  date: string;
  labIncome: number;
  nursingIncome: number;
  clinicIncome: number;
  expensesTotal: number;
  userRole: 'admin' | 'secretariat';
}

export const SmartShiftHandoverModal: React.FC<SmartShiftHandoverModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  shiftName,
  date,
  labIncome,
  nursingIncome,
  clinicIncome,
  expensesTotal,
  userRole
}) => {
  
  const [actualCashStr, setActualCashStr] = useState('');
  const [notes, setNotes] = useState('');
  const [step, setStep] = useState<1 | 2>(1);
  const [secretaryName, setSecretaryName] = useState<string>('');
  const [suspicionReason, setSuspicionReason] = useState<string>('');

  const isMorning = new Date().getHours() < 15;
  const isSuspicious = useMemo(() => {
    if (!secretaryName) return false;
    if (isMorning && secretaryName !== 'ياسمين') return true;
    if (!isMorning && (secretaryName === 'ياسمين' || secretaryName === 'أخرى')) return true;
    return false;
  }, [secretaryName, isMorning]);


  const actualCash = parseFloat(actualCashStr) || 0;
  const totalExpectedCash = (labIncome + clinicIncome + nursingIncome) - expensesTotal;
  const discrepancy = actualCash - totalExpectedCash;
  const isBalanced = Math.abs(discrepancy) < 0.1;

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" style={{ direction: 'rtl' }}>
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-white rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl border border-slate-200"
        >
          {/* Header */}
          <div className="bg-indigo-600 p-5 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                <Lock className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-lg font-black font-sans">التقفيل الذكي وتسليم الوردية</h2>
                <p className="text-[11px] text-indigo-100 font-medium">تسوية مالية شاملة لوردية ({shiftName}) - {date}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>

          
          {step === 1 ? (
            <div className="p-6 space-y-6">
              <div className="text-center space-y-2 mb-2">
                <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-2">
                  <User className="w-8 h-8 text-indigo-600" />
                </div>
                <h3 className="text-lg font-black text-slate-800">من يقوم بتقفيل الوردية؟</h3>
                <p className="text-xs text-slate-500">الرجاء اختيار اسمك للمتابعة في تسوية العهدة</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {['ياسمين', 'سامية', 'رحمة', 'أخرى'].map(name => (
                  <button
                    key={name}
                    onClick={() => setSecretaryName(name)}
                    className={`p-4 rounded-xl border-2 font-bold transition-all ${secretaryName === name ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 hover:border-indigo-300 text-slate-600 bg-white'}`}
                  >
                    {name}
                  </button>
                ))}
              </div>

              {isSuspicious && (
                <motion.div initial={{opacity: 0, height: 0}} animate={{opacity: 1, height: 'auto'}} className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-3">
                  <div className="flex items-start gap-2 text-amber-800">
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                    <div>
                      <p className="text-xs font-bold">تنبيه إداري: تعديل شيفت غير معتاد</p>
                      <p className="text-[10px] mt-1">النظام مسجل أن هذه الوردية لا تخصك عادةً. الرجاء إدخال سبب التقفيل لإرساله للإدارة.</p>
                    </div>
                  </div>
                  <textarea
                    value={suspicionReason}
                    onChange={(e) => setSuspicionReason(e.target.value)}
                    placeholder="اكتبي سبب تقفيل الوردية بدلاً من زميلتك..."
                    className="w-full bg-white border border-amber-300 rounded-lg p-3 text-xs focus:ring-2 focus:ring-amber-500 outline-none"
                    rows={2}
                  />
                </motion.div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button onClick={onClose} className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer">إلغاء</button>
                <button 
                  disabled={!secretaryName || (isSuspicious && !suspicionReason.trim())} 
                  onClick={() => setStep(2)} 
                  className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  التالي
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="p-6 space-y-6">
            {/* Financial Summary */}
            <div className="space-y-3">
              <h3 className="text-xs font-black text-slate-700 flex items-center gap-2">
                <Calculator className="w-4 h-4 text-indigo-500" />
                ملخص العهدة المتوقعة
              </h3>
              
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-500 font-bold">إيرادات العيادة (كشوفات)</span>
                  <div className="text-sm font-black text-emerald-600 font-mono">+{clinicIncome.toLocaleString()} ج.م</div>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-500 font-bold">إيرادات معمل التحاليل</span>
                  <div className="text-sm font-black text-emerald-600 font-mono">+{labIncome.toLocaleString()} ج.م</div>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-500 font-bold">إيرادات قسم التمريض</span>
                  <div className="text-sm font-black text-emerald-600 font-mono">+{nursingIncome.toLocaleString()} ج.م</div>
                </div>
                <div className="space-y-1 col-span-2 sm:col-span-3 border-t border-slate-200 pt-3">
                  <span className="text-[10px] text-slate-500 font-bold">إجمالي المصروفات المنصرفة</span>
                  <div className="text-sm font-black text-rose-600 font-mono">-{expensesTotal.toLocaleString()} ج.م</div>
                </div>
              </div>

              <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-indigo-600 font-black">العهدة الصافية المتوقعة دفترياً</span>
                  <p className="text-[9px] text-indigo-400 font-medium mt-0.5">النقدية التي يجب أن تكون متوفرة بالدرج</p>
                </div>
                <div className="text-xl font-black text-indigo-700 font-mono">
                  {totalExpectedCash.toLocaleString()} <span className="text-xs">ج.م</span>
                </div>
              </div>
            </div>

            {/* Actual Cash Input */}
            <div className="space-y-3 pt-4 border-t border-slate-100">
              <label className="text-xs font-black text-slate-700 flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-500" />
                النقدية الفعلية (ما تم جرده بالخزينة)
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={actualCashStr}
                  onChange={(e) => setActualCashStr(e.target.value)}
                  placeholder="أدخل المبلغ الفعلي الموجود بالدرج..."
                  className="w-full text-center text-lg bg-white border-2 border-slate-300 rounded-xl px-4 py-3 font-mono font-bold text-slate-800 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/20 transition-all outline-hidden placeholder-slate-300"
                />
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">ج.م</span>
              </div>
            </div>

            {/* Discrepancy Alert */}
            {actualCashStr !== '' && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`p-4 rounded-2xl border flex items-start gap-3 ${
                  isBalanced 
                    ? 'bg-emerald-50 border-emerald-200' 
                    : discrepancy > 0 
                      ? 'bg-amber-50 border-amber-200' 
                      : 'bg-rose-50 border-rose-200'
                }`}
              >
                {isBalanced ? (
                  <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className={`w-5 h-5 shrink-0 mt-0.5 ${discrepancy > 0 ? 'text-amber-500' : 'text-rose-500'}`} />
                )}
                
                <div>
                  <h4 className={`text-[11px] font-black ${isBalanced ? 'text-emerald-700' : discrepancy > 0 ? 'text-amber-700' : 'text-rose-700'}`}>
                    {isBalanced 
                      ? 'العهدة متطابقة تماماً (تسوية صحيحة)' 
                      : discrepancy > 0 
                        ? 'يوجد فائض في العهدة (زيادة)' 
                        : 'يوجد عجز في العهدة (نقص)'}
                  </h4>
                  {!isBalanced && (
                    <p className={`text-sm font-mono font-black mt-1 ${discrepancy > 0 ? 'text-amber-600' : 'text-rose-600'}`}>
                      {Math.abs(discrepancy).toLocaleString()} ج.م
                    </p>
                  )}
                </div>
              </motion.div>
            )}

            {/* Notes */}
            <div className="space-y-3">
              <label className="text-xs font-black text-slate-700 flex items-center gap-2">
                <FileText className="w-4 h-4 text-slate-400" />
                ملاحظات التسليم (اختياري)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أضف أي ملاحظات حول العجز أو الفائض أو مصروفات غير مسجلة..."
                rows={2}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all outline-hidden resize-none"
              />
            </div>
          </div>

          <div className="bg-slate-50 p-5 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              disabled={actualCashStr === ''}
              onClick={() => {
                onSubmit(actualCash, notes, secretaryName, suspicionReason);
                setActualCashStr('');
                setNotes('');
                setStep(1);
                setSecretaryName('');
                setSuspicionReason('');
              }}
              className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-indigo-600/20 transition-all cursor-pointer flex items-center gap-2"
            >
              <CheckCircle className="w-4 h-4" />
              اعتماد وتسليم الوردية
            </button>
          </div>
            </>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};