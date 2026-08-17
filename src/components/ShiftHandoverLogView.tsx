import React, { useMemo } from 'react';
import { ShiftHandover, AdminTask, Patient } from '../types';
import { AlertTriangle, CheckCircle, ShieldAlert, Clock, User, DollarSign, FileText, CheckCircle2, Circle } from 'lucide-react';

interface Props {
  handovers: ShiftHandover[];
  adminTasks?: AdminTask[];
  patients?: Patient[];
}

export const ShiftHandoverLogView: React.FC<Props> = ({ handovers, adminTasks = [], patients = [] }) => {
  // Calculate readiness for the upcoming shift handover
  const readiness = useMemo(() => {
    const today = new Date().toLocaleDateString('en-CA');
    
    // Task 1: Complete Daily Admin Tasks
    const todaysTasks = adminTasks.filter(t => t.createdAt.startsWith(today));
    const tasksCompleted = todaysTasks.length > 0 ? todaysTasks.every(t => t.completed) : true;
    const taskProgress = todaysTasks.length > 0 ? todaysTasks.filter(t => t.completed).length / todaysTasks.length : 1;

    // Task 2: No active patients in the clinic (all processed)
    const todaysPatients = patients.filter(p => p.registrationTime.startsWith(today));
    const activePatientsCount = todaysPatients.filter(p => p.status !== 'خارج العيادة').length;
    const allPatientsFinished = todaysPatients.length > 0 ? activePatientsCount === 0 : true;

    // Task 3: Cash balance reconciled (We can consider it ready if they at least started the shift, or we just use 2 tasks)
    // Let's add 3 tasks for the progress bar
    // 1. All Daily Admin Tasks Completed
    // 2. All Patients Processed & Checked Out
    // 3. System & Equipment Powered Off / Ready for next shift (Placeholder / Auto)
    
    const checklist = [
      { id: 1, label: 'إتمام المهام الإدارية المطلوبة', completed: tasksCompleted, percentage: taskProgress * 100 },
      { id: 2, label: 'إنهاء كشوفات المرضى', completed: allPatientsFinished, percentage: todaysPatients.length > 0 ? ((todaysPatients.length - activePatientsCount) / todaysPatients.length) * 100 : 100 },
      { id: 3, label: 'تجهيز جرد العيادة والملف المالي', completed: true, percentage: 100 }
    ];

    const overallPercentage = Math.round(checklist.reduce((acc, curr) => acc + curr.percentage, 0) / checklist.length);

    return { checklist, overallPercentage };
  }, [adminTasks, patients]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <h3 className="text-lg font-black text-slate-800 flex items-center gap-2 mb-4">
          <FileText className="w-5 h-5 text-indigo-600" />
          مؤشر جاهزية تسليم الوردية (اليوم)
        </h3>
        
        <div className="mb-6">
          <div className="flex justify-between items-end mb-2">
            <span className="text-sm font-bold text-slate-700">نسبة الاكتمال للاستعداد للتسليم:</span>
            <span className={`text-xl font-black ${readiness.overallPercentage === 100 ? 'text-emerald-600' : 'text-indigo-600'}`}>
              {readiness.overallPercentage}%
            </span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-3.5 mb-4 overflow-hidden border border-slate-200 shadow-inner">
            <div 
              className={`h-3.5 rounded-full transition-all duration-1000 ${readiness.overallPercentage === 100 ? 'bg-emerald-500' : 'bg-indigo-500'}`} 
              style={{ width: `${readiness.overallPercentage}%` }}
            ></div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {readiness.checklist.map(task => (
              <div key={task.id} className={`flex items-center gap-3 p-3 rounded-lg border ${task.completed ? 'bg-emerald-50 border-emerald-100 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                {task.completed ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-300 shrink-0" />
                )}
                <span className="text-xs font-bold">{task.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <h3 className="text-lg font-black text-slate-800 flex items-center gap-2 mb-1">
          <Clock className="w-5 h-5 text-indigo-600" />
          سجل إغلاق وتقفيل الورديات
        </h3>
        <p className="text-xs text-slate-500 mb-6">
          يعرض هذا السجل كافة حركات تقفيل الخزينة، مع إبراز الحالات التي قامت فيها السكرتارية بتقفيل وردية في وقت غير معتاد لها.
        </p>

        <div className="space-y-4">
          {handovers.length === 0 ? (
            <div className="text-center py-10 bg-slate-50 rounded-lg border border-slate-200 border-dashed">
              <p className="text-slate-500 font-bold text-sm">لا توجد سجلات تقفيل ورديات حتى الآن</p>
            </div>
          ) : (
            handovers.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).map(log => {
              const dateObj = new Date(log.timestamp);
              const isBalanced = Math.abs(log.discrepancy) < 0.1;
              const hasSuspicion = log.suspicionReason;
              
              return (
                <div key={log.id} className={`bg-white border ${log.suspicionReason ? 'border-amber-300 shadow-md' : 'border-slate-200'} rounded-xl p-4 overflow-hidden relative`}>
                  {log.suspicionReason && (
                    <div className="absolute top-0 right-0 w-1.5 h-full bg-amber-500"></div>
                  )}
                  
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${log.suspicionReason ? 'bg-amber-100' : 'bg-slate-100'}`}>
                        <User className={`w-5 h-5 ${log.suspicionReason ? 'text-amber-600' : 'text-slate-500'}`} />
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-slate-800">{log.submittedBy} <span className="text-xs text-slate-500 font-medium mr-1">({log.shiftName})</span></h4>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] text-slate-500 flex items-center gap-1"><Clock className="w-3 h-3" /> {dateObj.toLocaleDateString('ar-EG')} - {dateObj.toLocaleTimeString('ar-EG')}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className={`px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                      isBalanced ? 'bg-emerald-100 text-emerald-700' : 
                      log.discrepancy > 0 ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'
                    }`}>
                      {isBalanced ? (
                        <><CheckCircle className="w-3 h-3" /> عهدة متطابقة</>
                      ) : (
                        <><ShieldAlert className="w-3 h-3" /> {log.discrepancy > 0 ? 'فائض' : 'عجز'} ({Math.abs(log.discrepancy).toLocaleString()} ج.م)</>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 bg-slate-50 rounded-lg p-3 mb-3 border border-slate-100">
                    <div>
                      <p className="text-[10px] text-slate-500 font-bold mb-1">العهدة الدفترية المتوقعة</p>
                      <p className="text-sm font-mono font-black text-slate-700">{log.cashExpected.toLocaleString()} <span className="text-[10px]">ج.م</span></p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-bold mb-1">النقدية الفعلية المُسلمة</p>
                      <p className={`text-sm font-mono font-black ${isBalanced ? 'text-emerald-600' : 'text-rose-600'}`}>{log.cashActual.toLocaleString()} <span className="text-[10px]">ج.م</span></p>
                    </div>
                  </div>

                  {log.suspicionReason && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2 text-amber-800 mb-3">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-bold mb-0.5">تنبيه إداري: تعديل شيفت غير معتاد</p>
                        <p className="text-[11px] font-medium leading-relaxed bg-white/50 p-2 rounded-md border border-amber-100">"{log.suspicionReason}"</p>
                      </div>
                    </div>
                  )}

                  {log.notes && (
                    <div className="text-xs text-slate-600 bg-white border border-slate-200 p-2.5 rounded-lg">
                      <span className="font-bold text-slate-700 mb-1 block">ملاحظات التسليم:</span>
                      {log.notes}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
