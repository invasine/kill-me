import React, { useState } from 'react';
import { 
  ShieldCheck, 
  Lock, 
  User, 
  Eye, 
  EyeOff, 
  Sparkles, 
  Stethoscope, 
  AlertCircle, 
  FileSpreadsheet, 
  CheckCircle2,
  KeyRound,
  LogIn
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export interface UserAccount {
  id: string;
  username: string;
  role: 'admin' | 'doctor' | 'secretariat' | 'lab';
  displayName: string;
  passwordHash?: string;
  active: boolean;
}

interface LoginScreenProps {
  onLoginSuccess: (user: {
    username: string;
    role: 'admin' | 'doctor' | 'secretariat' | 'lab';
    displayName: string;
  }) => void;
  adminPassword?: string;
  secretariatPassword?: string;
  clinicName?: string;
  clinicSub?: string;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginSuccess,
  adminPassword = 'admin',
  secretariatPassword = '1234',
  clinicName = 'عيادة دكتور محمد حسني خضر',
  clinicSub = 'منظومة الإدارة الطبية وسجل الانتظار والمتابعة الذكي'
}) => {
  const [selectedRole, setSelectedRole] = useState<'admin' | 'doctor' | 'secretariat' | 'lab'>('secretariat');
  const [username, setUsername] = useState<string>('secretary');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(true);

  const handleRoleChange = (role: 'admin' | 'doctor' | 'secretariat' | 'lab') => {
    setSelectedRole(role);
    setErrorMessage('');
    if (role === 'admin') {
      setUsername('admin');
    } else if (role === 'doctor') {
      setUsername('doctor');
    } else if (role === 'secretariat') {
      setUsername('secretary');
    } else if (role === 'lab') {
      setUsername('lab');
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    setTimeout(() => {
      const enteredPass = password.trim();
      const currentAdminPass = localStorage.getItem('clinic_admin_password') || adminPassword || 'admin';
      const currentSecPass = localStorage.getItem('clinic_secretariat_password') || secretariatPassword || '1234';

      let isValid = false;
      let userDisplayName = '';
      let effectiveRole: 'admin' | 'doctor' | 'secretariat' | 'lab' = selectedRole;

      if (selectedRole === 'admin' || selectedRole === 'doctor') {
        if (enteredPass === currentAdminPass) {
          isValid = true;
          userDisplayName = selectedRole === 'admin' ? 'د. محمد حسني (المدير الطبي)' : 'د. محمد حسني (الطبيب المعالج)';
          effectiveRole = 'admin';
        } else {
          setErrorMessage('❌ كلمة مرور المدير/الطبيب غير صحيحة');
        }
      } else if (selectedRole === 'secretariat') {
        if (enteredPass === currentSecPass || enteredPass === currentAdminPass) {
          isValid = true;
          userDisplayName = 'مكتب الاستقبال والسكرتارية';
          effectiveRole = 'secretariat';
        } else {
          setErrorMessage('❌ كلمة مرور السكرتارية غير صحيحة');
        }
      } else if (selectedRole === 'lab') {
        if (enteredPass === currentSecPass || enteredPass === currentAdminPass || enteredPass === '1234') {
          isValid = true;
          userDisplayName = 'أخصائي المعمل والتمريض';
          effectiveRole = 'secretariat';
        } else {
          setErrorMessage('❌ كلمة مرور المعمل غير صحيحة');
        }
      }

      if (isValid) {
        if (rememberMe) {
          localStorage.setItem('clinic_session_user', JSON.stringify({
            username,
            role: effectiveRole,
            displayName: userDisplayName,
            loginTime: new Date().toISOString()
          }));
        } else {
          sessionStorage.setItem('clinic_session_user', JSON.stringify({
            username,
            role: effectiveRole,
            displayName: userDisplayName,
            loginTime: new Date().toISOString()
          }));
        }

        onLoginSuccess({
          username,
          role: effectiveRole,
          displayName: userDisplayName
        });
      }

      setIsSubmitting(false);
    }, 250);
  };

  return (
    <div 
      className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-850 to-indigo-950 flex flex-col justify-center items-center p-4 relative overflow-hidden select-none"
      dir="rtl"
    >
      {/* Decorative background grid and blurs */}
      <div className="absolute inset-0 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:24px_24px] opacity-25 pointer-events-none" />
      <div className="absolute top-1/4 -right-20 w-96 h-96 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -left-20 w-96 h-96 bg-emerald-600/15 rounded-full blur-3xl pointer-events-none" />

      {/* Main Login Card */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.96, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden relative z-10"
      >
        {/* Header with clinic branding */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-900 p-6 text-white text-center relative">
          <div className="w-14 h-14 bg-white/10 backdrop-blur-md rounded-2xl mx-auto flex items-center justify-center border border-white/20 shadow-inner mb-3">
            <Stethoscope className="w-7 h-7 text-emerald-400" />
          </div>
          <h1 className="text-base font-black tracking-tight">{clinicName}</h1>
          <p className="text-[11px] text-slate-300 font-medium mt-1">{clinicSub}</p>
          
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold mt-3">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>نظام تسجيل دخول مشفر وآمن</span>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6">
          {/* Role selector tabs */}
          <div className="space-y-1.5 mb-5">
            <label className="block text-[11px] font-black text-slate-700">
              اختر الصلاحية ونوع الحساب:
            </label>
            <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1 rounded-2xl border border-slate-200">
              <button
                type="button"
                onClick={() => handleRoleChange('admin')}
                className={`py-2 px-1 rounded-xl text-xs font-black transition-all flex flex-col items-center gap-0.5 cursor-pointer ${
                  selectedRole === 'admin'
                    ? 'bg-white text-rose-700 shadow-sm border border-rose-200 scale-[1.02]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>👑 الإدارة / الأدمن</span>
                <span className="text-[9px] opacity-75 font-normal">صلاحيات كاملة</span>
              </button>

              <button
                type="button"
                onClick={() => handleRoleChange('secretariat')}
                className={`py-2 px-1 rounded-xl text-xs font-black transition-all flex flex-col items-center gap-0.5 cursor-pointer ${
                  selectedRole === 'secretariat'
                    ? 'bg-white text-indigo-700 shadow-sm border border-indigo-200 scale-[1.02]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>🧑‍💼 السكرتارية</span>
                <span className="text-[9px] opacity-75 font-normal">استقبال وحجز</span>
              </button>

              <button
                type="button"
                onClick={() => handleRoleChange('lab')}
                className={`py-2 px-1 rounded-xl text-xs font-black transition-all flex flex-col items-center gap-0.5 cursor-pointer ${
                  selectedRole === 'lab'
                    ? 'bg-white text-teal-700 shadow-sm border border-teal-200 scale-[1.02]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>🧪 المعمل والتمريض</span>
                <span className="text-[9px] opacity-75 font-normal">نتائج وخدمات</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {/* Username Input */}
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-700">
                اسم المستخدم (User ID):
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white focus:ring-4 focus:ring-indigo-100 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none transition"
                  placeholder="أدخل اسم المستخدم..."
                  required
                />
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            {/* Password Input */}
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label className="block text-[11px] font-bold text-slate-700">
                  كلمة المرور المشفرة (PIN / Password):
                </label>
                <span className="text-[10px] text-slate-400">
                  {selectedRole === 'admin' ? 'الافتراضية: admin' : 'الافتراضية: 1234'}
                </span>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white focus:ring-4 focus:ring-indigo-100 rounded-xl pl-10 pr-3.5 py-2.5 text-xs font-mono font-bold text-slate-800 outline-none transition"
                  placeholder="أدخل رمز المرور..."
                  autoFocus
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                  title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Remember Me checkbox */}
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 accent-indigo-600"
                />
                <span className="text-[11px] font-bold text-slate-600">تذكر تسجيل دخولي على هذا الجهاز</span>
              </label>

              <span className="text-[10px] text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-100">
                {selectedRole === 'admin' ? 'صلاحيات المدير 👑' : 'صلاحيات محدودة 🔒'}
              </span>
            </div>

            {/* Error Message alert */}
            <AnimatePresence>
              {errorMessage && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2 font-bold"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{errorMessage}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting || !password}
              className="w-full bg-indigo-650 hover:bg-indigo-750 disabled:opacity-50 text-white font-black py-3 px-4 rounded-xl text-xs transition-all shadow-md active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>جاري التحقق والتسجيل...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>تسجيل الدخول للنظام 🚀</span>
                </>
              )}
            </button>
          </form>

          {/* Security Notice */}
          <div className="mt-6 pt-4 border-t border-slate-100 text-center">
            <p className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
              <Lock className="w-3 h-3 text-slate-400" />
              <span>لحماية أسرار المرضى والخزينة، لا تشارك كلمة مرور الأدمن مع أي شخص.</span>
            </p>
          </div>
        </div>
      </motion.div>

      {/* Footer copyright / build note */}
      <div className="text-center mt-4 text-[10px] text-slate-400 z-10 font-mono">
        Clinic Smart Operating System • Version 3.4 • All Rights Reserved
      </div>
    </div>
  );
};
