import React, { useState } from 'react';
import { 
  Calendar, 
  Edit3, 
  Trash2, 
  CheckCircle, 
  Clock, 
  Lock, 
  XCircle, 
  UserCheck,
  Filter,
  User,
  Plus,
  AlertCircle,
  FileDown
} from 'lucide-react';
import { Employee, SecretaryAttendance } from '../types';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { safelyGenerateCanvas } from '../utils';

interface AttendanceIntegratedSystemProps {
  employees: Employee[];
  setEmployees: React.Dispatch<React.SetStateAction<Employee[]>>;
  attendanceLogs: SecretaryAttendance[];
  setAttendanceLogs: React.Dispatch<React.SetStateAction<SecretaryAttendance[]>>;
  adminPassword?: string;
  showToast: (msg: string) => void;
  userRole?: 'admin' | 'secretariat';
}

export const AttendanceIntegratedSystem: React.FC<AttendanceIntegratedSystemProps> = React.memo(({
  employees,
  setEmployees,
  attendanceLogs,
  setAttendanceLogs,
  adminPassword,
  showToast,
  userRole = 'admin'
}) => {
  const [activeAttendanceSubTab, setActiveAttendanceSubTab] = useState<'daily' | 'monthly' | 'manual' | 'scheduler'>('daily');

  React.useEffect(() => {
    if (userRole === 'secretariat' && (activeAttendanceSubTab === 'manual' || activeAttendanceSubTab === 'scheduler')) {
      setActiveAttendanceSubTab('daily');
    }
  }, [userRole, activeAttendanceSubTab]);

  // Manual check-in form states
  const [manualAttendanceName, setManualAttendanceName] = useState('');
  const [manualDate, setManualDate] = useState(new Date().toISOString().split('T')[0]);
  const [manualCheckIn, setManualCheckIn] = useState('09:00');
  const [manualCheckOut, setManualCheckOut] = useState('');
  const [editingAttendanceId, setEditingAttendanceId] = useState<string | null>(null);

  // Quick edit and custom presets state
  const [quickEditEmpId, setQuickEditEmpId] = useState<string | null>(null);
  const [quickStart, setQuickStart] = useState('09:00');
  const [quickEnd, setQuickEnd] = useState('17:00');

  const [customPresets, setCustomPresets] = useState<{ label: string; start: string; end: string; color: string }[]>(() => {
    const saved = localStorage.getItem('clinic_custom_shift_presets');
    return saved ? JSON.parse(saved) : [];
  });
  const [newPresetLabel, setNewPresetLabel] = useState('');
  const [newPresetStart, setNewPresetStart] = useState('08:00');
  const [newPresetEnd, setNewPresetEnd] = useState('16:00');
  const [showAddPresetForm, setShowAddPresetForm] = useState(false);

  const [editingDayEmpKey, setEditingDayEmpKey] = useState<string | null>(null); // Key: `${emp.id}-${day}`
  const [editingDayStart, setEditingDayStart] = useState('09:00');
  const [editingDayEnd, setEditingDayEnd] = useState('17:00');

  const handleAddCustomPreset = (label: string, start: string, end: string) => {
    if (!label.trim()) return;
    const colors = [
      'bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100',
      'bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-100',
      'bg-orange-50 border-orange-200 text-orange-800 hover:bg-orange-100',
      'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100',
    ];
    const color = colors[customPresets.length % colors.length];
    const newPreset = { label: label.trim(), start, end, color };
    const updated = [...customPresets, newPreset];
    setCustomPresets(updated);
    localStorage.setItem('clinic_custom_shift_presets', JSON.stringify(updated));
    showToast(`✅ تم إضافة قالب الدوام المرن [${label}] بنجاح.`);
    setNewPresetLabel('');
  };

  const handleRemoveCustomPreset = (index: number) => {
    const updated = customPresets.filter((_, idx) => idx !== index);
    setCustomPresets(updated);
    localStorage.setItem('clinic_custom_shift_presets', JSON.stringify(updated));
    showToast(`🗑️ تم إزالة قالب الدوام.`);
  };

  // Monthly archive filter states
  const [archiveMonth, setArchiveMonth] = useState<number>(new Date().getMonth());
  const [archiveYear, setArchiveYear] = useState<number>(new Date().getFullYear());
  const [archiveEmployeeFilter, setArchiveEmployeeFilter] = useState<string>('');

  // Delete confirm security states
  const [deletePendingAction, setDeletePendingAction] = useState<{ type: 'employee' | 'attendance' | 'revert-checkin' | 'revert-checkout', id: string, name: string } | null>(null);
  const [deleteConfirmPassword, setDeleteConfirmPassword] = useState('');
  const [deletePasswordError, setDeletePasswordError] = useState(false);

  // Checkout confirmation state
  const [checkoutPendingEmp, setCheckoutPendingEmp] = useState<Employee | null>(null);

  // Drag and Drop Scheduler States
  const [draggedItem, setDraggedItem] = useState<{
    type: 'employee' | 'shift-preset';
    employeeId?: string;
    shiftPreset?: { start: string; end: string; label: string };
    sourceDay?: string;
  } | null>(null);
  const [isDragOverTrash, setIsDragOverTrash] = useState(false);
  const [activeDragOverDay, setActiveDragOverDay] = useState<string | null>(null);

  // Math helper
  const calculateAttendanceDetails = (log: SecretaryAttendance, emp: Employee | undefined) => {
    if (!emp) return { 
      arrivalStatus: '—', 
      overtimeStr: '—', 
      arrivalColor: 'text-slate-500 bg-slate-50', 
      overtimeColor: 'text-slate-500 bg-slate-50',
      isLate: false,
      overtimeMinutes: 0
    };

    // Get times
    const checkInDate = new Date(log.checkIn);
    const checkInHours = checkInDate.getHours();
    const checkInMinutes = checkInDate.getMinutes();
    const checkInTimeInMinutes = checkInHours * 60 + checkInMinutes;

    // Get schedule times for this day of the week
    let schedStart = emp.scheduleStart;
    let schedEnd = emp.scheduleEnd;
    try {
      const weekdaysInArabic = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      const logDayName = weekdaysInArabic[checkInDate.getDay()];
      if (emp.customDaySchedules && emp.customDaySchedules[logDayName]) {
        schedStart = emp.customDaySchedules[logDayName].start;
        schedEnd = emp.customDaySchedules[logDayName].end;
      }
    } catch (e) {
      console.error("Error matching customDaySchedules weekday", e);
    }

    // Parse scheduleStart "HH:MM"
    const [schedStartH, schedStartM] = schedStart.split(':').map(Number);
    const schedStartTimeInMinutes = schedStartH * 60 + schedStartM;

    // Compare check-in
    const diffArrival = checkInTimeInMinutes - schedStartTimeInMinutes;
    let arrivalStatus = '';
    let arrivalColor = '';
    let isLate = false;
    
    // Read grace period from localStorage dynamically
    const savedGrace = localStorage.getItem('clinic_grace_period_minutes');
    const gracePeriodMinutes = savedGrace ? parseInt(savedGrace) : 15;

    if (diffArrival > gracePeriodMinutes) { // Use configured gracePeriodMinutes
      isLate = true;
      const hours = Math.floor(diffArrival / 60);
      const mins = diffArrival % 60;
      arrivalStatus = `🔴 متأخر بـ ${hours > 0 ? `${hours} س و ` : ''}${mins} د`;
      arrivalColor = 'bg-rose-50 text-rose-700 border border-rose-150 font-bold text-[10px] px-2 py-0.5 rounded-lg';
    } else if (diffArrival < -gracePeriodMinutes) {
      const diffAbs = Math.abs(diffArrival);
      const hours = Math.floor(diffAbs / 60);
      const mins = diffAbs % 60;
      arrivalStatus = `🟢 مبكر بـ ${hours > 0 ? `${hours} س و ` : ''}${mins} د`;
      arrivalColor = 'bg-emerald-50 text-emerald-700 border border-emerald-150 font-bold text-[10px] px-2 py-0.5 rounded-lg';
    } else {
      arrivalStatus = `🟢 في الموعد تماماً`;
      arrivalColor = 'bg-emerald-50 text-emerald-600 border border-emerald-100 text-[10px] px-2 py-0.5 rounded-lg';
    }

    // Overtime calculation
    let overtimeStr = '—';
    let overtimeColor = 'text-slate-500 bg-slate-50 border border-slate-100 text-[10px] px-2 py-0.5 rounded-lg';
    let overtimeMinutes = 0;

    if (log.checkOut) {
      const checkOutDate = new Date(log.checkOut);
      const checkOutHours = checkOutDate.getHours();
      const checkOutMinutes = checkOutDate.getMinutes();
      const checkOutTimeInMinutes = checkOutHours * 60 + checkOutMinutes;

      const [schedEndH, schedEndM] = schedEnd.split(':').map(Number);
      const schedEndTimeInMinutes = schedEndH * 60 + schedEndM;

      const diffOvertime = checkOutTimeInMinutes - schedEndTimeInMinutes;
      if (diffOvertime > 1) {
        overtimeMinutes = diffOvertime;
        const hours = Math.floor(diffOvertime / 60);
        const mins = diffOvertime % 60;
        overtimeStr = `⏱️ إضافي: ${hours > 0 ? `${hours} س ` : ''}${mins} د`;
        overtimeColor = 'bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-[10px] px-2 py-0.5 rounded-lg';
      } else {
        overtimeStr = 'لا يوجد إضافي';
        overtimeColor = 'bg-slate-50 text-slate-500 border border-slate-100 text-[10px] px-2 py-0.5 rounded-lg';
      }
    } else {
      overtimeStr = 'قيد العمل حالياً';
      overtimeColor = 'bg-amber-50 text-amber-700 border border-amber-100 animate-pulse font-medium text-[10px] px-2 py-0.5 rounded-lg';
    }

    return { arrivalStatus, overtimeStr, arrivalColor, overtimeColor, isLate, overtimeMinutes };
  };

  const handleFastCheckIn = (emp: Employee) => {
    const todayStr = new Date().toISOString().split('T')[0];
    
    // Check if already checked in today
    const existingLog = attendanceLogs.find(log => log.secretaryName === emp.name && log.date === todayStr);
    if (existingLog) {
      showToast(`⚠️ الموظف [${emp.name}] مسجل حضوره بالفعل اليوم.`);
      return;
    }

    const now = new Date();
    const newLog: SecretaryAttendance = {
      id: 'att_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      secretaryName: emp.name,
      checkIn: now.toISOString(),
      checkOut: null,
      calculatedMinutes: null,
      date: todayStr
    };

    setAttendanceLogs(prev => [newLog, ...prev]);
    showToast(`🟢 تم تسجيل حضور الموظف [${emp.name}] بنجاح في تمام الساعة ${now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}.`);
  };

  const handleFastCheckOut = (emp: Employee) => {
    const todayStr = new Date().toISOString().split('T')[0];
    
    // Find active log (no checkout)
    const activeLogIdx = attendanceLogs.findIndex(log => log.secretaryName === emp.name && log.date === todayStr && log.checkOut === null);
    if (activeLogIdx === -1) {
      showToast(`⚠️ لا يوجد تسجيل حضور نشط اليوم لـ [${emp.name}] لإنهاء الدوام.`);
      return;
    }

    setCheckoutPendingEmp(emp);
  };

  const executeFastCheckOut = (emp: Employee) => {
    const todayStr = new Date().toISOString().split('T')[0];
    
    // Find active log (no checkout)
    const activeLogIdx = attendanceLogs.findIndex(log => log.secretaryName === emp.name && log.date === todayStr && log.checkOut === null);
    if (activeLogIdx === -1) {
      showToast(`⚠️ لا يوجد تسجيل حضور نشط اليوم لـ [${emp.name}] لإنهاء الدوام.`);
      setCheckoutPendingEmp(null);
      return;
    }

    const now = new Date();
    const activeLog = attendanceLogs[activeLogIdx];
    const diffMs = now.getTime() - new Date(activeLog.checkIn).getTime();
    const calculatedMinutes = Math.max(1, Math.round(diffMs / 60000));

    setAttendanceLogs(prev => prev.map((log, idx) => {
      if (idx === activeLogIdx) {
        return {
          ...log,
          checkOut: now.toISOString(),
          calculatedMinutes
        };
      }
      return log;
    }));

    showToast(`🔴 تم تسجيل انصراف الموظف [${emp.name}] بنجاح في تمام الساعة ${now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}.`);
    setCheckoutPendingEmp(null);
  };

  // Drag and drop event handlers
  const handleDragStartEmployee = (e: React.DragEvent, employeeId: string, sourceDay?: string) => {
    setDraggedItem({
      type: 'employee',
      employeeId,
      sourceDay
    });
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'employee', employeeId, sourceDay }));
  };

  const handleDragStartPreset = (e: React.DragEvent, start: string, end: string, label: string) => {
    setDraggedItem({
      type: 'shift-preset',
      shiftPreset: { start, end, label }
    });
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'shift-preset', start, end, label }));
  };

  const handleDragOverDay = (e: React.DragEvent, day: string) => {
    e.preventDefault();
    setActiveDragOverDay(day);
  };

  const handleDragLeaveDay = () => {
    setActiveDragOverDay(null);
  };

  const handleDropOnDay = (e: React.DragEvent, targetDay: string) => {
    e.preventDefault();
    setActiveDragOverDay(null);
    
    try {
      const dataStr = e.dataTransfer.getData('text/plain');
      if (!dataStr) return;
      const data = JSON.parse(dataStr);

      if (data.type === 'employee') {
        const empId = data.employeeId;
        const sourceDay = data.sourceDay;

        setEmployees(prev => prev.map(emp => {
          if (emp.id !== empId) return emp;
          
          let newDays = [...emp.workingDays];
          if (sourceDay && sourceDay !== targetDay) {
            newDays = newDays.filter(d => d !== sourceDay);
          }
          
          if (!newDays.includes(targetDay)) {
            newDays.push(targetDay);
          }
          
          return { ...emp, workingDays: newDays };
        }));

        const empName = employees.find(emp => emp.id === empId)?.name || 'الموظف';
        if (sourceDay && sourceDay !== targetDay) {
          showToast(`🔄 تم نقل دوام الموظف [${empName}] من يوم ${sourceDay} إلى يوم ${targetDay} بنجاح.`);
        } else {
          showToast(`📅 تم إسناد الموظف [${empName}] للعمل يوم ${targetDay} بنجاح.`);
        }
      } else if (data.type === 'shift-preset') {
        const { start, end, label } = data;
        
        // Find employees assigned to this day
        const dayEmployees = employees.filter(emp => emp.workingDays.includes(targetDay));
        if (dayEmployees.length === 0) {
          showToast(`⚠️ لا يوجد موظفون مجدولون في يوم ${targetDay} لتطبيق الفترة.`);
          return;
        }

        setEmployees(prev => prev.map(emp => {
          if (emp.workingDays.includes(targetDay)) {
            const currentCustom = emp.customDaySchedules || {};
            return {
              ...emp,
              customDaySchedules: {
                ...currentCustom,
                [targetDay]: { start, end }
              }
            };
          }
          return emp;
        }));

        showToast(`⏰ تم تعيين فترة العمل [${label}: ${start} - ${end}] لجميع الموظفين المجدولين يوم ${targetDay}.`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDropOnEmployee = (e: React.DragEvent, targetEmpId: string, day?: string) => {
    e.preventDefault();
    e.stopPropagation();
    
    try {
      const dataStr = e.dataTransfer.getData('text/plain');
      if (!dataStr) return;
      const data = JSON.parse(dataStr);

      if (data.type === 'shift-preset') {
        const { start, end, label } = data;
        setEmployees(prev => prev.map(emp => {
          if (emp.id === targetEmpId) {
            if (day) {
              const currentCustom = emp.customDaySchedules || {};
              return {
                ...emp,
                customDaySchedules: {
                  ...currentCustom,
                  [day]: { start, end }
                }
              };
            } else {
              return { ...emp, scheduleStart: start, scheduleEnd: end };
            }
          }
          return emp;
        }));

        const empName = employees.find(emp => emp.id === targetEmpId)?.name || 'الموظف';
        const contextStr = day ? `يوم ${day}` : 'كدوام عام';
        showToast(`⏰ تم تغيير فترة عمل [${empName}] في ${contextStr} إلى [${label}: ${start} - ${end}] بنجاح.`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDropOnTrash = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverTrash(false);

    try {
      const dataStr = e.dataTransfer.getData('text/plain');
      if (!dataStr) return;
      const data = JSON.parse(dataStr);

      if (data.type === 'employee' && data.sourceDay) {
        const empId = data.employeeId;
        const sourceDay = data.sourceDay;

        setEmployees(prev => prev.map(emp => {
          if (emp.id === empId) {
            return {
              ...emp,
              workingDays: emp.workingDays.filter(d => d !== sourceDay)
            };
          }
          return emp;
        }));

        const empName = employees.find(emp => emp.id === empId)?.name || 'الموظف';
        showToast(`🗑️ تم إلغاء جدولة [${empName}] من يوم ${sourceDay}.`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const getCurrentlyPresentEmployees = (): SecretaryAttendance[] => {
    const todayStr = new Date().toISOString().split('T')[0];
    return attendanceLogs.filter(log => log.date === todayStr && log.checkOut === null);
  };

  const handleExportMonthlyPDF = async () => {
    const element = document.getElementById('monthly-attendance-report-container');
    if (!element) {
      showToast('❌ خطأ: لم يتم العثور على جدول التقرير لتصديره.');
      return;
    }

    try {
      showToast('⏳ جاري إعداد وتصدير التقرير الشهري بصيغة PDF...');
      
      const canvas = await safelyGenerateCanvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgWidth = 210; // A4 size in mm
      const pageHeight = 295; // A4 height in mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
      const selectedMonthName = monthNames[archiveMonth];
      const filename = `تقرير_الحضور_والانصراف_${selectedMonthName}_${archiveYear}.pdf`;
      
      pdf.save(filename);
      showToast('✅ تم تصدير وتحميل التقرير الشهري بنجاح!');
    } catch (error) {
      console.error('Error generating PDF:', error);
      showToast('❌ حدث خطأ أثناء إنشاء ملف PDF.');
    }
  };

  const handleExportMonthlyExcel = () => {
    try {
      const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
      const selectedMonthName = monthNames[archiveMonth];
      
      const targetEmployees = archiveEmployeeFilter 
        ? employees.filter(emp => emp.name === archiveEmployeeFilter)
        : employees;
        
      if (targetEmployees.length === 0) {
        showToast('⚠️ لا يوجد موظفين للتصدير.');
        return;
      }

      const daysInMonth = new Date(archiveYear, archiveMonth + 1, 0).getDate();
      const weekdaysArabic = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

      // First, calculate and build the Cumulative Monthly Summary rows
      let summaryRows = '';
      targetEmployees.forEach(emp => {
        let presentCount = 0;
        let absentCount = 0;
        let vacationCount = 0;
        let totalMinutes = 0;
        let totalOvertimeMins = 0;
        let scheduledWorkDaysCount = 0;

        for (let d = 1; d <= daysInMonth; d++) {
          const dateStr = `${archiveYear}-${String(archiveMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const dateObj = new Date(archiveYear, archiveMonth, d);
          const dayName = weekdaysArabic[dateObj.getDay()];
          const log = attendanceLogs.find(l => l.secretaryName === emp.name && l.date === dateStr);

          // Calculate scheduled working days
          const customOverride = emp.customSchedule?.[dateStr];
          let isWorkingDay = false;
          if (customOverride === 'work') {
            isWorkingDay = true;
          } else if (customOverride === 'vacation' || customOverride === 'holiday') {
            isWorkingDay = false;
          } else {
            isWorkingDay = emp.workingDays.includes(dayName);
          }

          if (isWorkingDay) {
            scheduledWorkDaysCount++;
          }

          if (log) {
            presentCount++;
            if (log.calculatedMinutes) totalMinutes += log.calculatedMinutes;
            const details = calculateAttendanceDetails(log, emp);
            if (details.overtimeMinutes) {
              totalOvertimeMins += details.overtimeMinutes;
            }
          } else {
            if (customOverride === 'vacation' || customOverride === 'holiday') {
              vacationCount++;
            } else if (customOverride === 'work') {
              absentCount++;
            } else {
              const isDefaultWorking = emp.workingDays.includes(dayName);
              if (!isDefaultWorking) {
                vacationCount++;
              } else {
                absentCount++;
              }
            }
          }
        }

        const totalHoursNum = Math.floor(totalMinutes / 60);
        const totalMinsNum = totalMinutes % 60;
        const totalHoursFormatted = `${totalHoursNum} ساعة و ${totalMinsNum} دقيقة`;

        const totalOvertimeHoursNum = Math.floor(totalOvertimeMins / 60);
        const totalOvertimeMinsNum = totalOvertimeMins % 60;
        const totalOvertimeFormatted = totalOvertimeMins > 0 ? `${totalOvertimeHoursNum} س ${totalOvertimeMinsNum} د` : '0 س';

        const adherenceRate = scheduledWorkDaysCount > 0 
          ? Math.min(Math.round((presentCount / scheduledWorkDaysCount) * 100), 100) 
          : 100;

        let adherenceColor = '#047857'; // Green
        if (adherenceRate < 75) {
          adherenceColor = '#b91c1c'; // Red
        } else if (adherenceRate < 90) {
          adherenceColor = '#b45309'; // Amber
        }

        summaryRows += `
          <tr>
            <td style="font-weight: bold; text-align: right;">${emp.name}</td>
            <td>${emp.role}</td>
            <td style="font-weight: bold;">${scheduledWorkDaysCount} أيام</td>
            <td style="background-color: #ecfdf5; color: #047857; font-weight: bold;">${presentCount} أيام</td>
            <td style="${absentCount > 0 ? 'background-color: #fef2f2; color: #b91c1c; font-weight: bold;' : ''}">${absentCount} أيام</td>
            <td style="color: #475569;">${vacationCount} أيام</td>
            <td style="font-weight: bold; color: #4f46e5;">${totalHoursFormatted}</td>
            <td style="color: #0369a1; font-weight: bold;">${totalOvertimeFormatted}</td>
            <td style="background-color: #f8fafc; color: ${adherenceColor}; font-weight: bold;">${adherenceRate}%</td>
          </tr>
        `;
      });

      // Generate HTML with Excel XML schema for rich styling and Arabic support
      let htmlContent = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta http-equiv="content-type" content="application/vnd.ms-excel; charset=UTF-8">
          <style>
            table {
              border-collapse: collapse;
              width: 100%;
              direction: rtl;
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            }
            th {
              background-color: #4f46e5;
              color: #ffffff;
              font-weight: bold;
              border: 1px solid #cbd5e1;
              padding: 10px;
              text-align: center;
              font-size: 13px;
            }
            td {
              border: 1px solid #cbd5e1;
              padding: 8px;
              text-align: center;
              font-size: 12px;
            }
            .title-cell {
              font-size: 18px;
              font-weight: bold;
              color: #1e3a8a;
              background-color: #f8fafc;
              text-align: center;
              padding: 15px;
              border: 1px solid #cbd5e1;
            }
            .meta-cell {
              font-size: 12px;
              color: #475569;
              background-color: #f1f5f9;
              text-align: right;
              padding: 8px;
              border: 1px solid #cbd5e1;
            }
            .emp-header-cell {
              font-size: 14px;
              font-weight: bold;
              background-color: #1e293b;
              color: #ffffff;
              text-align: right;
              padding: 12px;
              border: 1px solid #cbd5e1;
            }
            .emp-summary-cell {
              font-size: 12px;
              font-weight: bold;
              background-color: #e2e8f0;
              color: #0f172a;
              text-align: right;
              padding: 10px;
              border: 1px solid #cbd5e1;
            }
            .section-header-cell {
              font-size: 15px;
              font-weight: bold;
              background-color: #0f172a;
              color: #ffffff;
              text-align: right;
              padding: 12px;
              border: 1px solid #cbd5e1;
            }
          </style>
        </head>
        <body>
          <table>
            <tr>
              <td colspan="9" class="title-cell">تقرير الحضور والانصراف والدوام الشهري التفصيلي - شهر ${selectedMonthName} ${archiveYear}</td>
            </tr>
            <tr>
              <td colspan="9" class="meta-cell">تاريخ استخراج التقرير: ${new Date().toLocaleDateString('ar-EG')} | عدد الموظفين في التقرير: ${targetEmployees.length}</td>
            </tr>
            <tr>
              <td colspan="9" style="height: 15px; border: none;"></td>
            </tr>

            <!-- SECTION 1: CUMULATIVE SUMMARY PAGE -->
            <tr>
              <td colspan="9" class="section-header-cell">📊 أولاً: ملخص ساعات الدوام والعمل الشهري التجميعي للموظفين</td>
            </tr>
            <tr>
              <th style="background-color: #0f172a; color: white;">اسم الموظف</th>
              <th style="background-color: #0f172a; color: white;">المسمى الوظيفي</th>
              <th style="background-color: #0f172a; color: white;">الأيام المجدولة</th>
              <th style="background-color: #0f172a; color: white;">أيام الحضور</th>
              <th style="background-color: #0f172a; color: white;">أيام الغياب</th>
              <th style="background-color: #0f172a; color: white;">أيام الإجازات</th>
              <th style="background-color: #0f172a; color: white;">إجمالي ساعات العمل</th>
              <th style="background-color: #0f172a; color: white;">إجمالي الساعات الإضافية</th>
              <th style="background-color: #0f172a; color: white;">نسبة الالتزام بالدوام</th>
            </tr>
            ${summaryRows}

            <!-- Page break spacer / transition -->
            <tr>
              <td colspan="9" style="height: 30px; border: none; background-color: #ffffff;"></td>
            </tr>
            <tr>
              <td colspan="9" class="section-header-cell" style="background-color: #1e3a8a;">📅 ثانياً: التفاصيل اليومية لحضور وانصراف الموظفين</td>
            </tr>
            <tr>
              <td colspan="9" style="height: 15px; border: none; background-color: #ffffff;"></td>
            </tr>
      `;

      targetEmployees.forEach(emp => {
        let presentCount = 0;
        let absentCount = 0;
        let vacationCount = 0;
        let totalMinutes = 0;

        // First pass: calculate stats for the header
        for (let d = 1; d <= daysInMonth; d++) {
          const dateStr = `${archiveYear}-${String(archiveMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const dateObj = new Date(archiveYear, archiveMonth, d);
          const dayName = weekdaysArabic[dateObj.getDay()];
          const log = attendanceLogs.find(l => l.secretaryName === emp.name && l.date === dateStr);

          if (log) {
            presentCount++;
            if (log.calculatedMinutes) totalMinutes += log.calculatedMinutes;
          } else {
            const customOverride = emp.customSchedule?.[dateStr];
            if (customOverride === 'vacation' || customOverride === 'holiday') {
              vacationCount++;
            } else if (customOverride === 'work') {
              absentCount++;
            } else {
              const isDefaultWorking = emp.workingDays.includes(dayName);
              if (!isDefaultWorking) {
                vacationCount++;
              } else {
                absentCount++;
              }
            }
          }
        }

        const totalHoursNum = Math.floor(totalMinutes / 60);
        const totalMinsNum = totalMinutes % 60;
        const totalHoursFormatted = `${totalHoursNum} ساعة و ${totalMinsNum} دقيقة`;

        // Employee header
        htmlContent += `
          <tr>
            <td colspan="9" class="emp-header-cell">الموظف: ${emp.name} (${emp.role})</td>
          </tr>
          <tr>
            <td colspan="9" class="emp-summary-cell">
              📌 إحصائيات الشهر: 
              &nbsp;&nbsp;&bull;&nbsp;&nbsp;أيام الحضور الفعلي: <span style="color: #047857;">${presentCount} أيام</span>
              &nbsp;&nbsp;&bull;&nbsp;&nbsp;أيام الغياب: <span style="color: #b91c1c;">${absentCount} أيام</span>
              &nbsp;&nbsp;&bull;&nbsp;&nbsp;أيام الإجازات والويكند: <span style="color: #b45309;">${vacationCount} أيام</span>
              &nbsp;&nbsp;&bull;&nbsp;&nbsp;إجمالي ساعات العمل الفعلي: <span style="color: #4f46e5;">${totalHoursFormatted}</span>
            </td>
          </tr>
          <tr>
            <th style="background-color: #4f46e5; color: white;">الموظف</th>
            <th style="background-color: #4f46e5; color: white;">اليوم</th>
            <th style="background-color: #4f46e5; color: white;">التاريخ</th>
            <th style="background-color: #4f46e5; color: white;">الحالة</th>
            <th style="background-color: #4f46e5; color: white;">وقت الحضور</th>
            <th style="background-color: #4f46e5; color: white;">وقت الانصراف</th>
            <th style="background-color: #4f46e5; color: white;">ساعات العمل</th>
            <th style="background-color: #4f46e5; color: white;">ساعات إضافية</th>
            <th style="background-color: #4f46e5; color: white;">حالة الحضور والالتزام</th>
          </tr>
        `;

        for (let d = 1; d <= daysInMonth; d++) {
          const dateStr = `${archiveYear}-${String(archiveMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const dateObj = new Date(archiveYear, archiveMonth, d);
          const dayName = weekdaysArabic[dateObj.getDay()];
          const log = attendanceLogs.find(l => l.secretaryName === emp.name && l.date === dateStr);
          
          let statusLabel = 'عمل معتاد';
          let checkInTime = '—';
          let checkOutTime = '—';
          let durationStr = '—';
          let overtimeStr = '—';
          let arrivalStatusText = '—';
          let cellStyle = '';

          if (log) {
            statusLabel = 'حضور';
            cellStyle = 'background-color: #ecfdf5; color: #047857; font-weight: bold;';
            checkInTime = log.checkIn ? new Date(log.checkIn).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: false }) : '—';
            checkOutTime = log.checkOut ? new Date(log.checkOut).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: false }) : '🔴 قيد العمل';
            if (log.calculatedMinutes !== null) {
              const h = Math.floor(log.calculatedMinutes / 60);
              const m = log.calculatedMinutes % 60;
              durationStr = `${h} س ${m} د`;
            }
            const details = calculateAttendanceDetails(log, emp);
            overtimeStr = details.overtimeStr || '—';
            arrivalStatusText = details.arrivalStatus ? details.arrivalStatus.replace(/[🔴🟢]/g, '').trim() : '—';
          } else {
            const customOverride = emp.customSchedule?.[dateStr];
            if (customOverride === 'vacation') {
              statusLabel = 'إجازة مخصصة';
              cellStyle = 'background-color: #fffbeb; color: #b45309;';
            } else if (customOverride === 'holiday') {
              statusLabel = 'إجازة رسمية / معتادة';
              cellStyle = 'background-color: #fffbeb; color: #b45309;';
            } else if (customOverride === 'work') {
              statusLabel = 'يوم عمل استثنائي (غائب)';
              cellStyle = 'background-color: #fef2f2; color: #b91c1c; font-weight: bold;';
            } else {
              const isDefaultWorking = emp.workingDays.includes(dayName);
              if (!isDefaultWorking) {
                statusLabel = 'إجازة أسبوعية';
                cellStyle = 'background-color: #f8fafc; color: #64748b;';
              } else {
                statusLabel = 'غائب';
                cellStyle = 'background-color: #fef2f2; color: #b91c1c; font-weight: bold;';
              }
            }
          }

          htmlContent += `
            <tr>
              <td>${emp.name}</td>
              <td>${dayName}</td>
              <td style="mso-number-format:'\\@';">${dateStr}</td>
              <td style="${cellStyle}">${statusLabel}</td>
              <td>${checkInTime}</td>
              <td>${checkOutTime}</td>
              <td>${durationStr}</td>
              <td>${overtimeStr}</td>
              <td>${arrivalStatusText}</td>
            </tr>
          `;
        }

        // Spacer after each employee
        htmlContent += `
          <tr>
            <td colspan="9" style="height: 20px; border: none; background-color: #ffffff;"></td>
          </tr>
        `;
      });

      htmlContent += `
          </table>
        </body>
        </html>
      `;

      // Use application/vnd.ms-excel with UTF-8 character encoding to support Arabic perfectly
      const blob = new Blob([htmlContent], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      const filterSuffix = archiveEmployeeFilter ? `_${archiveEmployeeFilter}` : '';
      link.setAttribute('download', `تقرير_الدوام_${selectedMonthName}_${archiveYear}${filterSuffix}.xls`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      showToast('✅ تم تصدير وتحميل التقرير كملف إكسل (XLS) احترافي بنجاح!');
    } catch (error) {
      console.error('Error exporting Excel:', error);
      showToast('❌ حدث خطأ أثناء تصدير التقرير إلى إكسل.');
    }
  };

  const handleSaveAttendanceLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualAttendanceName) {
      showToast('⚠️ يرجى اختيار اسم الموظف أولاً.');
      return;
    }

    const baseDate = manualDate; // YYYY-MM-DD
    const checkInISO = new Date(`${baseDate}T${manualCheckIn}:00`).toISOString();
    let checkOutISO: string | null = null;
    let calculatedMinutes: number | null = null;

    if (manualCheckOut) {
      checkOutISO = new Date(`${baseDate}T${manualCheckOut}:00`).toISOString();
      const diffMs = new Date(checkOutISO).getTime() - new Date(checkInISO).getTime();
      calculatedMinutes = Math.max(1, Math.round(diffMs / 60000));
    }

    if (editingAttendanceId) {
      // Check for duplicate on editing
      const isDuplicate = attendanceLogs.some(log => 
        log.id !== editingAttendanceId && 
        log.secretaryName === manualAttendanceName && 
        log.date === baseDate
      );
      if (isDuplicate) {
        showToast(`⚠️ الموظف(ة) [${manualAttendanceName}] لديه سجل دوام مسبق في يوم ${baseDate}! الحضور والانصراف مسجل مرة واحدة باليوم.`);
        return;
      }

      // Modify
      setAttendanceLogs(prev => prev.map(log => {
        if (log.id === editingAttendanceId) {
          return {
            ...log,
            secretaryName: manualAttendanceName,
            date: baseDate,
            checkIn: checkInISO,
            checkOut: checkOutISO,
            calculatedMinutes
          };
        }
        return log;
      }));
      showToast('💾 تم تعديل وحفظ سجل الدوام بنجاح.');
      setEditingAttendanceId(null);
    } else {
      // Check for duplicate on insert
      const isDuplicate = attendanceLogs.some(log => 
        log.secretaryName === manualAttendanceName && 
        log.date === baseDate
      );
      if (isDuplicate) {
        showToast(`⚠️ الموظف(ة) [${manualAttendanceName}] لديه سجل دوام مسبق في يوم ${baseDate}! الحضور والانصراف مسجل مرة واحدة باليوم.`);
        return;
      }

      // Insert new
      const newLog: SecretaryAttendance = {
        id: 'att_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        secretaryName: manualAttendanceName,
        date: baseDate,
        checkIn: checkInISO,
        checkOut: checkOutISO,
        calculatedMinutes
      };
      setAttendanceLogs(prev => [newLog, ...prev]);
      showToast('⏱️ تم إضافة سجل الدوام بنجاح.');
    }

    handleResetAttendanceForm();
  };

  const handleResetAttendanceForm = () => {
    setManualAttendanceName('');
    setManualDate(new Date().toISOString().split('T')[0]);
    setManualCheckIn('09:00');
    setManualCheckOut('');
    setEditingAttendanceId(null);
  };

  const handleStartEditAttendance = (log: SecretaryAttendance) => {
    setEditingAttendanceId(log.id);
    setManualAttendanceName(log.secretaryName);
    setManualDate(log.date);
    
    // Format times for HTML inputs (HH:MM)
    const formatTimeForInput = (isoStr: string) => {
      const d = new Date(isoStr);
      const hours = String(d.getHours()).padStart(2, '0');
      const mins = String(d.getMinutes()).padStart(2, '0');
      return `${hours}:${mins}`;
    };

    setManualCheckIn(formatTimeForInput(log.checkIn));
    if (log.checkOut) {
      setManualCheckOut(formatTimeForInput(log.checkOut));
    } else {
      setManualCheckOut('');
    }
  };

  const handleDeleteAttendancePrompt = (id: string, name: string) => {
    if (!confirm("Are you sure you want to delete now?\nهل أنت متأكد من رغبتك في الحذف الآن؟")) {
      return;
    }
    setDeletePendingAction({ type: 'attendance', id, name });
    setDeleteConfirmPassword('');
    setDeletePasswordError(false);
  };

  const handlePromptRevertCheckIn = (id: string, name: string) => {
    if (!confirm(`هل أنت متأكد من التراجع عن تسجيل حضور الموظف [${name}]؟ سيتم حذف السجل بالكامل.`)) {
      return;
    }
    setDeletePendingAction({ type: 'revert-checkin', id, name });
    setDeleteConfirmPassword('');
    setDeletePasswordError(false);
  };

  const handlePromptRevertCheckOut = (id: string, name: string) => {
    if (!confirm(`هل أنت متأكد من التراجع عن تسجيل انصراف الموظف [${name}]؟ سيتم إلغاء وقت الانصراف ويعود الموظف لحالة قيد العمل.`)) {
      return;
    }
    setDeletePendingAction({ type: 'revert-checkout', id, name });
    setDeleteConfirmPassword('');
    setDeletePasswordError(false);
  };

  const executeConfirmedDelete = () => {
    if (!deletePendingAction) return;
    
    // Check password
    const actualAdminPassword = adminPassword || localStorage.getItem('clinic_admin_password') || '';
    
    // Check if the input matches
    if (deleteConfirmPassword !== actualAdminPassword) {
      setDeletePasswordError(true);
      showToast('❌ كلمة المرور غير صحيحة! لم يتم الحذف.');
      return;
    }
    
    // Correct password!
    if (deletePendingAction.type === 'employee') {
      setEmployees(prev => prev.filter(emp => emp.id !== deletePendingAction.id));
      showToast(`🗑️ تم حذف بيانات الموظف [${deletePendingAction.name}] بنجاح بعد التحقق من الهوية.`);
    } else if (deletePendingAction.type === 'attendance') {
      setAttendanceLogs(prev => prev.filter(log => log.id !== deletePendingAction.id));
      showToast(`🗑️ تم حذف سجل حضور الموظف [${deletePendingAction.name}] بنجاح بعد التحقق من الهوية.`);
    } else if (deletePendingAction.type === 'revert-checkin') {
      setAttendanceLogs(prev => prev.filter(log => log.id !== deletePendingAction.id));
      showToast(`🔄 تم التراجع عن تسجيل حضور الموظف [${deletePendingAction.name}] بنجاح وإلغاء حضوره لهذا اليوم.`);
    } else if (deletePendingAction.type === 'revert-checkout') {
      setAttendanceLogs(prev => prev.map(log => {
        if (log.id === deletePendingAction.id) {
          return {
            ...log,
            checkOut: null,
            calculatedMinutes: null
          };
        }
        return log;
      }));
      showToast(`🔄 تم التراجع عن تسجيل انصراف الموظف [${deletePendingAction.name}] بنجاح، وتمت إعادته لحالة قيد العمل حالياً.`);
    }
    
    // Reset state
    setDeletePendingAction(null);
    setDeleteConfirmPassword('');
    setDeletePasswordError(false);
  };

  return (
    <div className="bg-slate-50 p-5 rounded-2xl border border-slate-150 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
            <Calendar className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h4 className="text-sm font-black text-slate-900">⏱️ نظام الحضور والانصراف والدوام المتكامل</h4>
            <p className="text-[11px] text-slate-500 mt-0.5">لوحة تشغيل ذكية لتسجيل ومتابعة حضور وانصراف الموظفين يومياً ومعاينة السجلات الشهرية وحساب الساعات الإضافية بدقة.</p>
          </div>
        </div>

        {/* Sub-tab Selectors */}
        <div className="flex flex-wrap bg-slate-100 p-1 rounded-xl border border-slate-200 select-none self-start gap-1">
          <button
            type="button"
            onClick={() => setActiveAttendanceSubTab('daily')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
              activeAttendanceSubTab === 'daily'
                ? 'bg-white text-indigo-600 shadow-3xs border-b-2 border-indigo-500'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            ⚡ لوحة التشغيل اليومية السريعة
          </button>
          <button
            type="button"
            onClick={() => setActiveAttendanceSubTab('monthly')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
              activeAttendanceSubTab === 'monthly'
                ? 'bg-white text-indigo-600 shadow-3xs border-b-2 border-indigo-500'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            📊 أرشيف السجلات والتقرير الشهري
          </button>
          {userRole === 'admin' && (
            <>
              <button
                type="button"
                onClick={() => setActiveAttendanceSubTab('manual')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                  activeAttendanceSubTab === 'manual'
                    ? 'bg-white text-indigo-600 shadow-3xs border-b-2 border-indigo-500'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                ➕ تسجيل يدوي / تعديل
              </button>
              <button
                type="button"
                onClick={() => setActiveAttendanceSubTab('scheduler')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                  activeAttendanceSubTab === 'scheduler'
                    ? 'bg-white text-indigo-600 shadow-3xs border-b-2 border-indigo-500'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                📅 جدول الفترات وسحب وإفلات
              </button>
            </>
          )}
        </div>
      </div>

      {/* Sub-tab 1: Daily Quick Presence Grid */}
      {activeAttendanceSubTab === 'daily' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Currently Present Summary */}
          <div className="bg-emerald-50 border border-emerald-150 p-4 rounded-xl flex items-center justify-between gap-3 text-right">
            <div className="flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
              <div>
                <p className="text-xs font-black text-emerald-800">الموظفون المتواجدون حالياً بالعيادة</p>
                <p className="text-[10px] text-emerald-600 mt-0.5">قائمة الموظفين الذين قاموا بتسجيل الحضور ولم ينصرفوا بعد لهذا اليوم.</p>
              </div>
            </div>
            <div className="text-left font-sans">
              <span className="bg-emerald-600 text-white text-[11px] font-black px-2.5 py-1 rounded-lg">
                {getCurrentlyPresentEmployees().length} متواجد حالياً
              </span>
            </div>
          </div>

          {getCurrentlyPresentEmployees().length > 0 && (
            <div className="flex flex-wrap gap-2.5 bg-white border border-emerald-100 p-3 rounded-xl">
              {getCurrentlyPresentEmployees().map(log => {
                const formattedCheckIn = new Date(log.checkIn).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
                return (
                  <div key={log.id} className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                    <span className="text-xs font-bold text-slate-800">{log.secretaryName}</span>
                    <span className="text-[9.5px] text-slate-500 bg-white px-1.5 py-0.5 border rounded font-mono">
                      دخل: {formattedCheckIn}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Employee Operation Cards */}
          <div>
            <p className="text-xs font-black text-slate-800 mb-3">⚡ لوحة التحكم السريع بدوام الموظفين اليوم:</p>
            {employees.length === 0 ? (
              <div className="text-center py-10 bg-white border border-slate-200 rounded-xl text-xs text-slate-450">
                ⚠️ يرجى أولاً إضافة موظفين في قسم (إضافة موظف) بالإعدادات لتتمكن من تسجيل حضورهم هنا بالمنصة.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {employees.map(emp => {
                  const todayStr = new Date().toISOString().split('T')[0];
                  const todayLog = attendanceLogs.find(log => log.secretaryName === emp.name && log.date === todayStr);

                  let statusText = 'لم يسجل الحضور';
                  let statusColor = 'text-slate-500 bg-slate-100 border-slate-200';
                  let isWorking = false;
                  let isDone = false;

                  if (todayLog) {
                    if (todayLog.checkOut === null) {
                      statusText = 'قيد العمل حالياً';
                      statusColor = 'text-emerald-700 bg-emerald-50 border-emerald-200 font-bold';
                      isWorking = true;
                    } else {
                      statusText = 'تم إتمام الانصراف';
                      statusColor = 'text-indigo-700 bg-indigo-50 border-indigo-200 font-bold';
                      isDone = true;
                    }
                  }

                  return (
                    <div key={emp.id} className="bg-white border border-slate-200 p-4 rounded-xl flex flex-col justify-between gap-4 shadow-3xs hover:border-slate-300 transition">
                      <div className="space-y-1.5">
                        <div className="flex justify-between items-start gap-2">
                          <h5 className="text-xs font-black text-slate-900">{emp.name}</h5>
                          <span className={`text-[9px] px-2 py-0.5 border rounded-lg ${statusColor}`}>
                            {statusText}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-450">{emp.role}</p>
                        <p className="text-[10px] font-bold text-slate-600">
                          🕒 الدوام الرسمي: <span className="font-mono text-[10.5px] text-indigo-650">{emp.scheduleStart} - {emp.scheduleEnd}</span>
                        </p>
                      </div>

                      {/* Today Log details if present */}
                      {todayLog && (
                        <div className="bg-slate-50 border border-slate-155 rounded-lg p-2.5 text-[10px] space-y-1 font-mono">
                          <div className="flex justify-between">
                            <span className="text-slate-500">وقت الحضور:</span>
                            <span className="font-bold text-slate-800">
                              {new Date(todayLog.checkIn).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          {todayLog.checkOut && (
                            <div className="flex justify-between">
                              <span className="text-slate-500">وقت الانصراف:</span>
                              <span className="font-bold text-slate-800">
                                {new Date(todayLog.checkOut).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          )}
                          {/* Arrival Check Details */}
                          {(() => {
                            const details = calculateAttendanceDetails(todayLog, emp);
                            return (
                              <div className="space-y-1 mt-1.5 pt-1.5 border-t border-slate-200">
                                <div className="flex justify-between items-center font-sans">
                                  <span className="text-slate-500 text-[9.5px]">الانضباط بالوصول:</span>
                                  <span className={details.arrivalColor}>{details.arrivalStatus}</span>
                                </div>
                                <div className="flex justify-between items-center font-sans">
                                  <span className="text-slate-500 text-[9.5px]">الساعات الإضافية:</span>
                                  <span className={details.overtimeColor}>{details.overtimeStr}</span>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      {/* Quick actions buttons */}
                      <div className="pt-2 border-t border-slate-100 flex flex-col gap-2 w-full">
                        {!todayLog && (
                          <button
                            type="button"
                            onClick={() => handleFastCheckIn(emp)}
                            className="w-full bg-emerald-650 hover:bg-emerald-700 text-white font-extrabold py-2 rounded-lg text-xs transition cursor-pointer text-center flex items-center justify-center gap-1 active:scale-95"
                          >
                            <CheckCircle className="w-4 h-4" />
                            <span>تسجيل حضور اليوم 🟢</span>
                          </button>
                        )}

                        {isWorking && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleFastCheckOut(emp)}
                              className="w-full bg-rose-600 hover:bg-rose-700 text-white font-extrabold py-2 rounded-lg text-xs transition cursor-pointer text-center flex items-center justify-center gap-1 active:scale-95 animate-pulse"
                            >
                              <Clock className="w-4 h-4" />
                              <span>تسجيل انصراف اليوم 🔴</span>
                            </button>
                            {todayLog && (
                              <button
                                type="button"
                                onClick={() => handlePromptRevertCheckIn(todayLog.id, emp.name)}
                                className="w-full bg-slate-50 hover:bg-rose-50 border border-slate-200 text-rose-600 font-bold py-1.5 rounded-lg text-[10px] transition cursor-pointer text-center flex items-center justify-center gap-1 active:scale-95"
                              >
                                <Lock className="w-3.5 h-3.5 text-rose-500" />
                                <span>التراجع عن تسجيل الحضور 🔒</span>
                              </button>
                            )}
                          </>
                        )}

                        {isDone && (
                          <div className="w-full flex flex-col gap-2">
                            <div className="w-full text-center py-1.5 bg-indigo-50 border border-indigo-100 text-indigo-700 font-extrabold rounded-lg text-[11px]">
                              ✨ اكتمل دوام اليوم بنجاح
                            </div>
                            {todayLog && (
                              <button
                                type="button"
                                onClick={() => handlePromptRevertCheckOut(todayLog.id, emp.name)}
                                className="w-full bg-slate-50 hover:bg-indigo-50 border border-slate-200 text-indigo-700 font-bold py-1.5 rounded-lg text-[10px] transition cursor-pointer text-center flex items-center justify-center gap-1 active:scale-95"
                              >
                                <Lock className="w-3.5 h-3.5 text-indigo-500" />
                                <span>التراجع عن تسجيل الانصراف 🔒</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-tab 2: Monthly Attendance Archives & Calculation */}
      {activeAttendanceSubTab === 'monthly' && (() => {
        // Filter logs for selected month and year
        const filteredLogs = attendanceLogs.filter(log => {
          const logDateObj = new Date(log.checkIn);
          const matchesMonth = logDateObj.getMonth() === archiveMonth;
          const matchesYear = logDateObj.getFullYear() === archiveYear;
          const matchesEmployee = archiveEmployeeFilter ? log.secretaryName === archiveEmployeeFilter : true;
          return matchesMonth && matchesYear && matchesEmployee;
        });

        // Aggregate math
        let totalAttendanceDays = filteredLogs.length;
        let totalLateCount = 0;
        let totalOvertimeMins = 0;
        let totalWorkingMins = 0;

        filteredLogs.forEach(log => {
          const emp = employees.find(e => e.name === log.secretaryName);
          if (emp) {
            const details = calculateAttendanceDetails(log, emp);
            if (details.isLate) totalLateCount++;
            totalOvertimeMins += details.overtimeMinutes;
            if (log.calculatedMinutes) {
              totalWorkingMins += log.calculatedMinutes;
            }
          }
        });

        const totalOvertimeHours = (totalOvertimeMins / 60).toFixed(1);
        const totalWorkingHours = (totalWorkingMins / 60).toFixed(1);

        // Fetch dynamic rate & multiplier from localStorage
        const savedRate = localStorage.getItem('clinic_hourly_rate');
        const hourlyRate = savedRate ? parseInt(savedRate) : 50;
        const savedMultiplier = localStorage.getItem('clinic_overtime_multiplier');
        const overtimeMultiplier = savedMultiplier ? parseFloat(savedMultiplier) : 1.5;

        const normalHours = Math.max(0, parseFloat(totalWorkingHours) - parseFloat(totalOvertimeHours));
        const normalEarnings = normalHours * hourlyRate;
        const overtimeEarnings = parseFloat(totalOvertimeHours) * hourlyRate * overtimeMultiplier;
        const totalEarnings = (normalEarnings + overtimeEarnings).toLocaleString('ar-EG', { maximumFractionDigits: 1 });

        return (
          <div className="space-y-4 animate-fadeIn">
            {/* Archives Filter Controls */}
            <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-end justify-between bg-white p-4 rounded-xl border border-slate-200">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                <div className="space-y-1">
                  <label className="block text-[10px] font-black text-slate-600">اختر الشهر للتصفية *</label>
                  <select
                    value={archiveMonth}
                    onChange={(e) => setArchiveMonth(parseInt(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-250 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none"
                  >
                    {['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'].map((monthName, idx) => (
                      <option key={idx} value={idx}>{monthName} ({idx + 1})</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-black text-slate-600">السنة *</label>
                  <select
                    value={archiveYear}
                    onChange={(e) => setArchiveYear(parseInt(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-250 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none"
                  >
                    {[2024, 2025, 2026, 2027, 2028].map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-black text-slate-600">فلترة بموظف معين</label>
                  <select
                    value={archiveEmployeeFilter}
                    onChange={(e) => setArchiveEmployeeFilter(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-250 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none font-bold"
                  >
                    <option value="">-- كل الموظفين --</option>
                    {employees.map(emp => (
                      <option key={emp.id} value={emp.name}>{emp.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredLogs.length > 0 && (
                <div className="flex flex-col sm:flex-row gap-2 self-stretch sm:self-auto">
                  <button
                    type="button"
                    onClick={handleExportMonthlyPDF}
                    className="bg-indigo-650 hover:bg-indigo-700 text-white font-extrabold px-5 py-2 rounded-lg text-xs transition cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 shadow-sm shrink-0 h-[34px] self-stretch sm:self-auto sm:h-auto font-sans"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>تصدير التقرير الشهري (PDF) 📥</span>
                  </button>
                  
                  <button
                    type="button"
                    onClick={handleExportMonthlyExcel}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-5 py-2 rounded-lg text-xs transition cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 shadow-sm shrink-0 h-[34px] self-stretch sm:self-auto sm:h-auto font-sans"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>تصدير التقرير الشهري (Excel) 📊</span>
                  </button>
                </div>
              )}
            </div>

            {/* Monthly Attendance Report Container (Captured for PDF) */}
            <div id="monthly-attendance-report-container" className="bg-white p-5 rounded-2xl border border-slate-150 space-y-4 shadow-3xs">
              {/* Report Header (Visible in PDF and App) */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-3 border-b border-slate-200 select-none">
                <div>
                  <h3 className="text-xs font-black text-indigo-950">📋 تقرير الحضور والانصراف المجمع للموظفين</h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">العيادة الاستشارية الطبية • سجلات شهر: {['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'][archiveMonth]} ({archiveYear})</p>
                </div>
                <div className="text-left">
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-2.5 py-1 rounded-lg font-mono font-bold">
                    تاريخ التصدير: {new Date().toLocaleDateString('ar-EG')}
                  </span>
                </div>
              </div>

              {/* Summary Metrics */}
              <div className={`grid grid-cols-1 ${userRole === 'admin' ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-3`}>
                <div className="bg-indigo-50/50 border border-indigo-100 p-4 rounded-xl text-right">
                  <span className="text-[10px] font-black text-indigo-500 block">📆 إجمالي أيام الحضور هذا الشهر</span>
                  <span className="text-lg font-black text-indigo-900 block mt-1 font-sans">{totalAttendanceDays} يوم عمل</span>
                </div>
                <div className="bg-rose-50/50 border border-rose-100 p-4 rounded-xl text-right">
                  <span className="text-[10px] font-black text-rose-500 block">🚨 إجمالي حالات الحضور المتأخر</span>
                  <span className="text-lg font-black text-rose-900 block mt-1 font-sans">{totalLateCount} تأخيرات</span>
                </div>
                <div className="bg-amber-50/50 border border-amber-100 p-4 rounded-xl text-right">
                  <span className="text-[10px] font-black text-amber-500 block">⏱️ إجمالي الساعات الإضافية المكتسبة</span>
                  <span className="text-lg font-black text-amber-900 block mt-1 font-sans">{totalOvertimeHours} س إضافي</span>
                </div>
                {userRole === 'admin' && (
                  <div className="bg-emerald-50/50 border border-emerald-100 p-4 rounded-xl text-right">
                    <span className="text-[10px] font-black text-emerald-600 block">💵 المستحقات المالية التقديرية</span>
                    <span className="text-lg font-black text-emerald-900 block mt-1 font-sans">{totalEarnings} ج.م</span>
                  </div>
                )}
              </div>

              {/* Logs Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-3xs font-sans">
                <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between select-none">
                  <p className="text-xs font-black text-slate-800">📄 تفاصيل أرشيف سجلات الموظفين المفلترة</p>
                  <span className="text-[10px] bg-slate-200 text-slate-650 px-2 py-0.5 rounded-lg font-bold">
                    {filteredLogs.length} سجل متاح
                  </span>
                </div>

                {filteredLogs.length === 0 ? (
                  <div className="text-center py-12 text-slate-400 text-xs">
                    ⏱️ لا توجد سجلات حضور أو انصراف مسجلة خلال هذا الشهر للتصفية المحددة.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 select-none">
                          <th className="p-2.5">الموظف</th>
                          <th className="p-2.5">التاريخ</th>
                          <th className="p-2.5">الحضور</th>
                          <th className="p-2.5">حالة الوصول</th>
                          <th className="p-2.5">الانصراف</th>
                          <th className="p-2.5">إجمالي الدقائق</th>
                          <th className="p-2.5">ساعات إضافية</th>
                          {userRole === 'admin' && <th className="p-2.5 text-left">التحكم</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-sans">
                        {filteredLogs.map(log => {
                          const emp = employees.find(e => e.name === log.secretaryName);
                          const formattedCheckIn = new Date(log.checkIn).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
                          const formattedCheckOut = log.checkOut 
                            ? new Date(log.checkOut).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
                            : '🔴 قيد العمل';
                          const details = calculateAttendanceDetails(log, emp);

                          return (
                            <tr key={log.id} className="hover:bg-slate-50/50 transition">
                              <td className="p-2.5 font-black text-slate-850">{log.secretaryName}</td>
                              <td className="p-2.5 font-mono text-[10px] text-slate-500">{log.date}</td>
                              <td className="p-2.5 font-mono text-emerald-650 font-bold text-[10.5px]">{formattedCheckIn}</td>
                              <td className="p-2.5 font-sans">
                                <span className={details.arrivalColor}>
                                  {details.arrivalStatus}
                                </span>
                              </td>
                              <td className="p-2.5 font-mono text-slate-800 text-[10.5px]">{formattedCheckOut}</td>
                              <td className="p-2.5 font-mono font-bold text-slate-700">{log.calculatedMinutes !== null ? `${log.calculatedMinutes} د` : '—'}</td>
                              <td className="p-2.5 font-sans">
                                <span className={details.overtimeColor}>
                                  {details.overtimeStr}
                                </span>
                              </td>
                              {userRole === 'admin' && (
                                <td className="p-2.5 text-left space-x-1 space-x-reverse">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleStartEditAttendance(log);
                                      setActiveAttendanceSubTab('manual');
                                    }}
                                    className="text-indigo-600 hover:text-indigo-800 p-1 hover:bg-indigo-50 rounded-lg cursor-pointer inline-block"
                                    title="تعديل"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAttendancePrompt(log.id, log.secretaryName)}
                                    className="text-rose-600 hover:text-rose-850 p-1 hover:bg-rose-50 rounded-lg cursor-pointer inline-block"
                                    title="حذف السجل نهائياً"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Sub-tab 3: Retroactive Manual Log Addition / Modification */}
      {activeAttendanceSubTab === 'manual' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 animate-fadeIn">
          {/* Manual Check-In/Out form */}
          <form onSubmit={handleSaveAttendanceLog} className="lg:col-span-1 bg-white p-5 rounded-xl border border-slate-200 space-y-3.5 shadow-3xs">
            <p className="text-[11px] font-black text-slate-800 border-b border-slate-100 pb-1.5 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
              <span>{editingAttendanceId ? '✏️ تعديل سجل دوام قائم' : '➕ إضافة سجل حضور/انصراف يدوي مسبق'}</span>
            </p>
            
            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-slate-600">اختر الموظف المستهدف *</label>
              <select
                value={manualAttendanceName}
                onChange={(e) => setManualAttendanceName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-800 font-bold focus:outline-none"
              >
                <option value="">-- اختر الموظف --</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.name}>{emp.name} ({emp.role})</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-slate-600">تاريخ الدوام اليومي *</label>
              <input
                type="date"
                required
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-800 text-right font-mono focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-slate-600">تحديد وقت الحضور (الدخول) *</label>
              <input
                type="time"
                required
                value={manualCheckIn}
                onChange={(e) => setManualCheckIn(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-800 text-right font-mono focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-slate-600">تحديد وقت الانصراف (اختياري)</label>
              <input
                type="time"
                value={manualCheckOut}
                onChange={(e) => setManualCheckOut(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-800 text-right font-mono focus:outline-none"
              />
              <span className="text-[9px] text-slate-400 block mt-0.5">اتركه فارغاً إذا كان الموظف ما زال في فترة دوامه الفعلي</span>
            </div>

            <div className="flex gap-2 pt-2">
              {editingAttendanceId && (
                <button
                  type="button"
                  onClick={() => {
                    handleResetAttendanceForm();
                    setActiveAttendanceSubTab('daily');
                  }}
                  className="w-1/2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold py-2 rounded-xl text-xs transition text-center cursor-pointer"
                >
                  إلغاء
                </button>
              )}
              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-2 rounded-xl text-xs transition text-center cursor-pointer"
              >
                {editingAttendanceId ? 'حفظ التعديلات الحالية 💾' : 'حفظ السجل المكتوب ⏱️'}
              </button>
            </div>
          </form>

          {/* Quick display of latest 5 records for review */}
          <div className="lg:col-span-2 space-y-2.5 bg-white p-5 rounded-xl border border-slate-200">
            <p className="text-[11px] font-black text-slate-800 pb-1 flex items-center justify-between">
              <span>📄 آخر سجلات الحضور والانصراف المدونة مؤخراً</span>
              <span className="text-[9px] text-slate-455">مفيدة للمطابقة السريعة</span>
            </p>

            {attendanceLogs.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-xs">
                ⏱️ لا توجد أي سجلات مضافة بقاعدة البيانات بعد.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-[11px] border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                      <th className="p-2">الموظف</th>
                      <th className="p-2">التاريخ</th>
                      <th className="p-2">الدخول</th>
                      <th className="p-2">الخروج</th>
                      <th className="p-2">المدة (دقائق)</th>
                      <th className="p-2 text-left">خيارات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-sans">
                    {attendanceLogs.slice(0, 5).map(log => {
                      const formattedCheckIn = new Date(log.checkIn).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
                      const formattedCheckOut = log.checkOut 
                        ? new Date(log.checkOut).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
                        : '🔴 متواجد حالياً';
                      return (
                        <tr key={log.id} className="hover:bg-slate-50/50 transition">
                          <td className="p-2 font-bold text-slate-800">{log.secretaryName}</td>
                          <td className="p-2 font-mono text-[9.5px] text-slate-500">{log.date}</td>
                          <td className="p-2 font-mono text-emerald-600">{formattedCheckIn}</td>
                          <td className="p-2 font-mono">{formattedCheckOut}</td>
                          <td className="p-2 font-bold font-mono text-slate-700">{log.calculatedMinutes !== null ? log.calculatedMinutes : '—'}</td>
                          <td className="p-2 text-left">
                            <button
                              type="button"
                              onClick={() => handleStartEditAttendance(log)}
                              className="text-indigo-600 hover:text-indigo-855 p-1 bg-indigo-50 rounded"
                              title="تعديل"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-tab 4: Drag and Drop Scheduler */}
      {activeAttendanceSubTab === 'scheduler' && (
        <div className="space-y-5 animate-fadeIn">
          {/* Informational Guidelines Header */}
          <div className="bg-indigo-50/70 border border-indigo-100 p-4 rounded-2xl text-right space-y-2">
            <h5 className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
              <span>💡 لوحة التخطيط وجدولة فترات العمل الذكية (سحب وإفلات)</span>
            </h5>
            <p className="text-[10.5px] text-slate-650 leading-relaxed font-sans">
              تتيح لك هذه اللوحة تنظيم جداول عمل الموظفين الأسبوعية بسهولة فائقة وتعديلها بالكامل عبر السحب والإفلات. تذكر أن التغييرات تُحفظ وتظهر فوراً في لوحة التشغيل اليومية.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 text-[10px] text-slate-600 font-bold">
              <div className="flex items-start gap-1.5 bg-white/60 p-2 rounded-xl border border-indigo-50/40">
                <span className="text-indigo-600 font-black">1.</span>
                <span>اسحب كرت الموظف من القائمة الجانبية ثم أفلته في أي يوم عمل لإسناده إليه.</span>
              </div>
              <div className="flex items-start gap-1.5 bg-white/60 p-2 rounded-xl border border-indigo-50/40">
                <span className="text-indigo-600 font-black">2.</span>
                <span>اسحب فترة عمل مسبقة (مثال: صباحي) وأفلتها على كرت أي موظف لتغيير ساعات عمله فوراً.</span>
              </div>
              <div className="flex items-start gap-1.5 bg-white/60 p-2 rounded-xl border border-indigo-50/40">
                <span className="text-indigo-600 font-black">3.</span>
                <span>اسحب كرت الموظف من عمود أي يوم وأفلته في "منطقة الحذف" بالأسفل لإلغاء جدولته لذلك اليوم.</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
            {/* Sidebar: Presets and Employee Roster */}
            <div className="space-y-4 xl:col-span-1">
              {/* Presets Card */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex justify-between items-center">
                  <h6 className="text-[11px] font-black text-slate-800 flex items-center gap-1">
                    <Clock className="w-4 h-4 text-indigo-600" />
                    <span>⏱️ فترات الدوام المتاحة (اسحبها)</span>
                  </h6>
                  <button
                    type="button"
                    onClick={() => setShowAddPresetForm(!showAddPresetForm)}
                    className="text-[9.5px] text-indigo-600 hover:text-indigo-800 hover:underline font-bold"
                  >
                    {showAddPresetForm ? 'إغلاق ✕' : '+ قالب مخصص'}
                  </button>
                </div>
                <p className="text-[9.5px] text-slate-400">اسحب أحد هذه النماذج وأفلته على كرت موظف أو على عنوان اليوم لتعديل الدوام:</p>

                {showAddPresetForm && (
                  <div className="bg-indigo-50/50 p-2.5 rounded-xl border border-indigo-100 space-y-2 text-right">
                    <p className="text-[10px] font-black text-indigo-950">إضافة قالب دوام مخصص:</p>
                    <input
                      type="text"
                      placeholder="اسم الفترة (مثال: شفت الظهر)"
                      value={newPresetLabel}
                      onChange={e => setNewPresetLabel(e.target.value)}
                      className="w-full text-xs p-1.5 border border-slate-200 rounded-lg bg-white focus:outline-hidden text-right"
                    />
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <div>
                        <span className="block text-slate-500">من:</span>
                        <input
                          type="time"
                          value={newPresetStart}
                          onChange={e => setNewPresetStart(e.target.value)}
                          className="w-full text-xs p-1 border border-slate-200 rounded bg-white text-center font-mono"
                        />
                      </div>
                      <div>
                        <span className="block text-slate-500">إلى:</span>
                        <input
                          type="time"
                          value={newPresetEnd}
                          onChange={e => setNewPresetEnd(e.target.value)}
                          className="w-full text-xs p-1 border border-slate-200 rounded bg-white text-center font-mono"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddCustomPreset(newPresetLabel, newPresetStart, newPresetEnd)}
                      className="w-full text-[10.5px] font-bold bg-indigo-600 text-white py-1 rounded-lg hover:bg-indigo-700 transition"
                    >
                      إضافة القالب 💾
                    </button>
                  </div>
                )}
                
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                  {[
                    { label: 'صباحي', start: '09:00', end: '17:00', color: 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100' },
                    { label: 'مسائي', start: '14:00', end: '22:00', color: 'bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100' },
                    { label: 'كامل', start: '09:00', end: '21:00', color: 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100' },
                    { label: 'ليلي', start: '22:00', end: '06:00', color: 'bg-purple-50 border-purple-200 text-purple-800 hover:bg-purple-100' }
                  ].concat(customPresets).map((preset, idx) => {
                    const isCustom = idx >= 4;
                    return (
                      <div
                        key={idx}
                        draggable
                        onDragStart={(e) => handleDragStartPreset(e, preset.start, preset.end, preset.label)}
                        className={`border p-2.5 rounded-xl cursor-grab active:cursor-grabbing transition font-sans ${preset.color} select-none relative group`}
                      >
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-black">🕒 فترة {preset.label}</span>
                          <span className="text-[10px] font-mono font-bold">{preset.start} - {preset.end}</span>
                        </div>
                        {isCustom && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveCustomPreset(idx - 4);
                            }}
                            className="absolute -top-1 -left-1 hidden group-hover:flex bg-rose-600 text-white rounded-full p-0.5 hover:bg-rose-700 transition"
                            title="حذف القالب"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Roster Card */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
                <h6 className="text-[11px] font-black text-slate-800 flex items-center gap-1">
                  <User className="w-4 h-4 text-indigo-600" />
                  <span>👤 قائمة الموظفين المتوفرين</span>
                </h6>
                <p className="text-[9.5px] text-slate-400">اسحب الموظف وأفلته في أي يوم لإضافته لجدول العمل الأسبوعي:</p>

                {employees.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                    لا يوجد موظفون مسجلون حالياً.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {employees.map(emp => (
                      <div
                        key={emp.id}
                        draggable
                        onDragStart={(e) => handleDragStartEmployee(e, emp.id)}
                        className="bg-slate-50 border border-slate-200 hover:border-slate-350 hover:bg-slate-100 p-2.5 rounded-xl cursor-grab active:cursor-grabbing transition text-right space-y-1 select-none"
                      >
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-black text-slate-800">{emp.name}</span>
                          <span className="text-[9px] bg-slate-200 text-slate-655 px-1.5 py-0.5 rounded-lg font-bold">{emp.role}</span>
                        </div>
                        
                        {/* Quick edit inline form */}
                        {quickEditEmpId === emp.id ? (
                          <div className="bg-white border border-indigo-100 p-2 rounded-lg mt-1 space-y-2 text-right" onClick={e => e.stopPropagation()}>
                            <div className="flex gap-1.5 items-center justify-between text-[10px]">
                              <span>من:</span>
                              <input 
                                type="time" 
                                value={quickStart} 
                                onChange={e => setQuickStart(e.target.value)} 
                                className="border border-slate-200 rounded px-1.5 py-0.5 font-mono text-xs focus:outline-hidden bg-white text-slate-800"
                              />
                              <span>إلى:</span>
                              <input 
                                type="time" 
                                value={quickEnd} 
                                onChange={e => setQuickEnd(e.target.value)} 
                                className="border border-slate-200 rounded px-1.5 py-0.5 font-mono text-xs focus:outline-hidden bg-white text-slate-800"
                              />
                            </div>
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setQuickEditEmpId(null)}
                                className="text-[10px] text-slate-500 hover:text-slate-750 bg-slate-100 px-2 py-1 rounded"
                              >
                                إلغاء
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEmployees(prev => prev.map(e => {
                                    if (e.id === emp.id) {
                                      return { ...e, scheduleStart: quickStart, scheduleEnd: quickEnd };
                                    }
                                    return e;
                                  }));
                                  setQuickEditEmpId(null);
                                  showToast(`✅ تم تحديث ساعات عمل [${emp.name}] بنجاح.`);
                                }}
                                className="text-[10px] text-white hover:bg-indigo-700 bg-indigo-600 px-2.5 py-1 rounded font-bold"
                              >
                                حفظ 💾
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex justify-between items-center text-[9.5px] text-slate-500 font-mono">
                            <span>الدوام الرسمي:</span>
                            <div className="flex items-center gap-1">
                              <span className="text-indigo-600 font-bold">{emp.scheduleStart} - {emp.scheduleEnd}</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setQuickEditEmpId(emp.id);
                                  setQuickStart(emp.scheduleStart);
                                  setQuickEnd(emp.scheduleEnd);
                                }}
                                className="text-indigo-600 hover:text-indigo-800 p-0.5 rounded hover:bg-slate-200 cursor-pointer"
                                title="تعديل سريع لساعات العمل"
                              >
                                <Edit3 className="w-3 h-3 text-indigo-600" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Board View: 7 Days columns */}
            <div className="xl:col-span-3 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'].map(day => {
                  const dayEmployees = employees.filter(emp => emp.workingDays.includes(day));
                  const isOver = activeDragOverDay === day;

                  return (
                    <div
                      key={day}
                      onDragOver={(e) => handleDragOverDay(e, day)}
                      onDragLeave={handleDragLeaveDay}
                      onDrop={(e) => handleDropOnDay(e, day)}
                      className={`bg-white border rounded-2xl p-3 flex flex-col min-h-[220px] transition duration-200 ${
                        isOver 
                          ? 'border-indigo-500 bg-indigo-50/20 shadow-inner' 
                          : 'border-slate-200'
                      }`}
                    >
                      {/* Day Header */}
                      <div className="flex justify-between items-center pb-2 mb-2 border-b border-slate-100 select-none">
                        <span className="text-xs font-black text-slate-900">{day}</span>
                        <span className="text-[9px] bg-indigo-50 text-indigo-700 border border-indigo-100 font-black px-2 py-0.5 rounded-lg">
                          {dayEmployees.length} موظفين
                        </span>
                      </div>

                      {/* Day Employees List */}
                      <div className="flex-1 space-y-2 overflow-y-auto max-h-[280px] scrollbar-thin">
                        {dayEmployees.length === 0 ? (
                          <div className="h-full flex flex-col items-center justify-center py-8 text-center border-2 border-dashed border-slate-100 rounded-xl select-none">
                            <span className="text-[10px] text-slate-400">فارغ 📅</span>
                            <span className="text-[8.5px] text-slate-400 mt-1">اسحب موظفاً لهنا</span>
                          </div>
                        ) : (
                          dayEmployees.map(emp => {
                            const daySchedule = emp.customDaySchedules && emp.customDaySchedules[day]
                              ? emp.customDaySchedules[day]
                              : { start: emp.scheduleStart, end: emp.scheduleEnd };
                            const isEditingDay = editingDayEmpKey === `${emp.id}-${day}`;

                            return (
                              <div
                                key={emp.id}
                                draggable={!isEditingDay}
                                onDragStart={(e) => handleDragStartEmployee(e, emp.id, day)}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => handleDropOnEmployee(e, emp.id, day)}
                                className="bg-indigo-50/40 border border-indigo-100 hover:border-indigo-300 p-2 rounded-xl transition cursor-grab active:cursor-grabbing text-right space-y-1 relative group"
                              >
                                {/* Remove Button for Accessibility */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEmployees(prev => prev.map(e => {
                                      if (e.id === emp.id) {
                                        return { ...e, workingDays: e.workingDays.filter(d => d !== day) };
                                      }
                                      return e;
                                    }));
                                    showToast(`🗑️ تم إلغاء جدولة [${emp.name}] من يوم ${day}.`);
                                  }}
                                  className="absolute left-1.5 top-1.5 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                                  title="إلغاء الجدولة لهذا اليوم"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                </button>

                                <p className="text-[11px] font-black text-slate-850 pl-5">{emp.name}</p>
                                <p className="text-[9px] text-slate-450">{emp.role}</p>

                                {isEditingDay ? (
                                  <div className="bg-white border border-indigo-150 p-1.5 rounded-lg mt-1 space-y-1.5 text-right cursor-default" onClick={e => e.stopPropagation()} draggable={false}>
                                    <div className="flex gap-1 items-center justify-between text-[8px]">
                                      <span>من:</span>
                                      <input 
                                        type="time" 
                                        value={editingDayStart} 
                                        onChange={e => setEditingDayStart(e.target.value)} 
                                        className="border border-slate-200 rounded px-1 py-0.5 font-mono text-[10px] w-[55px] focus:outline-hidden bg-white text-slate-800 text-center"
                                      />
                                      <span>إلى:</span>
                                      <input 
                                        type="time" 
                                        value={editingDayEnd} 
                                        onChange={e => setEditingDayEnd(e.target.value)} 
                                        className="border border-slate-200 rounded px-1 py-0.5 font-mono text-[10px] w-[55px] focus:outline-hidden bg-white text-slate-800 text-center"
                                      />
                                    </div>
                                    <div className="flex justify-end gap-1 text-[8.5px]">
                                      <button
                                        type="button"
                                        onClick={() => setEditingDayEmpKey(null)}
                                        className="text-slate-500 hover:text-slate-750 bg-slate-100 px-1.5 py-0.5 rounded"
                                      >
                                        إلغاء
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEmployees(prev => prev.map(e => {
                                            if (e.id === emp.id) {
                                              const currentCustom = e.customDaySchedules || {};
                                              return {
                                                ...e,
                                                customDaySchedules: {
                                                  ...currentCustom,
                                                  [day]: { start: editingDayStart, end: editingDayEnd }
                                                }
                                              };
                                            }
                                            return e;
                                          }));
                                          setEditingDayEmpKey(null);
                                          showToast(`✅ تم تحديث ساعات عمل [${emp.name}] ليوم ${day} بنجاح.`);
                                        }}
                                        className="text-white hover:bg-indigo-700 bg-indigo-600 px-2 py-0.5 rounded font-bold"
                                      >
                                        حفظ 💾
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-between pt-1 mt-1 border-t border-indigo-100/30 text-[9px] text-indigo-800 font-mono font-bold">
                                    <div className="flex items-center gap-1">
                                      <Clock className="w-3 h-3 text-indigo-500" />
                                      <span>{daySchedule.start} - {daySchedule.end}</span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingDayEmpKey(`${emp.id}-${day}`);
                                        setEditingDayStart(daySchedule.start);
                                        setEditingDayEnd(daySchedule.end);
                                      }}
                                      className="text-indigo-600 hover:text-indigo-800 p-0.5 rounded hover:bg-slate-200 cursor-pointer"
                                      title="تعديل ساعات هذا اليوم فقط"
                                    >
                                      <Edit3 className="w-3 h-3 text-indigo-600" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Drag-over Trash Bin */}
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDragOverTrash(true); }}
                onDragLeave={() => setIsDragOverTrash(false)}
                onDrop={handleDropOnTrash}
                className={`border-2 border-dashed rounded-2xl p-4.5 text-center transition-all duration-200 select-none ${
                  isDragOverTrash 
                    ? 'border-rose-500 bg-rose-50/50 text-rose-800 scale-[1.01] shadow-md' 
                    : 'border-slate-300 bg-slate-100 text-slate-500'
                }`}
              >
                <div className="flex items-center justify-center gap-2">
                  <Trash2 className={`w-5 h-5 ${isDragOverTrash ? 'text-rose-600 animate-bounce' : 'text-slate-400'}`} />
                  <span className="text-xs font-black">
                    {isDragOverTrash 
                      ? '⚠️ أطلق العنصر الآن لإلغاء جدولته فوراً!' 
                      : '🗑️ اسحب كرت موظف من الجدول وأفلته هنا لإلغاء جدولته لهذا اليوم'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECURED PASSWORD CHECK MODAL OVERLAY */}
      {deletePendingAction && (() => {
        const isRevertAction = deletePendingAction.type === 'revert-checkin' || deletePendingAction.type === 'revert-checkout';
        
        let modalTitle = "🔒 تأكيد صلاحية المشرف المطلوبة";
        let modalSub = "عمليات الحذف تتطلب التحقق من الهوية لحماية بيانات العيادة.";
        if (deletePendingAction.type === 'revert-checkin') {
          modalTitle = "🔒 التراجع عن تسجيل الحضور (أدمن)";
          modalSub = "يتطلب هذا الإجراء صلاحيات المدير للتراجع عن حضور اليوم.";
        } else if (deletePendingAction.type === 'revert-checkout') {
          modalTitle = "🔒 التراجع عن تسجيل الانصراف (أدمن)";
          modalSub = "يتطلب هذا الإجراء صلاحيات المدير للتراجع عن انصراف اليوم.";
        }

        let questionText = `هل أنت متأكد من حذف ${deletePendingAction.type === 'employee' ? 'بيانات الموظف الكاملة' : 'سجل الدوام والعمل اليومي'} لـ:`;
        if (deletePendingAction.type === 'revert-checkin') {
          questionText = "هل أنت متأكد من التراجع عن تسجيل الحضور لـ:";
        } else if (deletePendingAction.type === 'revert-checkout') {
          questionText = "هل أنت متأكد من التراجع عن تسجيل الانصراف لـ:";
        }

        let descText = "هذا الإجراء غير قابل للتراجع. لتأكيد الموافقة الأمنية, يرجى كتابة رمز التحقق الرئيسي (كلمة مرور أدمن العيادة) أدناه.";
        if (deletePendingAction.type === 'revert-checkin') {
          descText = "سيتم مسح سجل حضور اليوم بالكامل للموظف. لتأكيد الموافقة، يرجى إدخال كلمة مرور مسؤول النظام أدناه.";
        } else if (deletePendingAction.type === 'revert-checkout') {
          descText = "سيتم إلغاء وقت انصراف الموظف وإعادته لوضعية 'قيد العمل بالعيادة'. لتأكيد الموافقة، يرجى إدخال كلمة مرور مسؤول النظام أدناه.";
        }

        let confirmBtnText = "تأكيد الحذف النهائي 🗑️";
        let confirmBtnBg = "bg-rose-600 hover:bg-rose-700 text-white";
        if (isRevertAction) {
          confirmBtnText = "تأكيد التراجع والتحقق 🔄";
          confirmBtnBg = "bg-indigo-600 hover:bg-indigo-700 text-white";
        }

        return (
          <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-900/75 p-4 animate-fadeIn">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 text-right space-y-4 font-sans animate-scaleIn">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900">
                <div className={`p-2 ${isRevertAction ? 'bg-indigo-50 text-indigo-600' : 'bg-rose-50 text-rose-600'} rounded-xl`}>
                  <Lock className="w-5 h-5 animate-bounce" />
                </div>
                <div>
                  <h4 className={`text-sm font-black ${isRevertAction ? 'text-indigo-950' : 'text-rose-950'}`}>{modalTitle}</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">{modalSub}</p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800">
                  {questionText}
                </p>
                <div className={`border px-3 py-2 rounded-xl text-xs font-black inline-block ${
                  isRevertAction ? 'bg-indigo-50/50 border-indigo-100 text-indigo-900' : 'bg-rose-50/50 border-rose-100 text-rose-900'
                }`}>
                  👤 {deletePendingAction.name}
                </div>
                <p className="text-[10px] text-slate-450 leading-relaxed">
                  {descText}
                </p>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-600">رمز التحقق (الأدمن) *</label>
                <input
                  type="password"
                  autoFocus
                  required
                  value={deleteConfirmPassword}
                  onChange={(e) => {
                    setDeleteConfirmPassword(e.target.value);
                    setDeletePasswordError(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      executeConfirmedDelete();
                    }
                  }}
                  placeholder="أدخل كلمة مرور المسؤول هنا..."
                  className={`w-full bg-slate-50 border ${
                    deletePasswordError ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-200 focus:ring-slate-200'
                  } rounded-xl px-3.5 py-2.5 text-xs text-slate-850 font-mono text-center focus:outline-none focus:ring-2`}
                />
                {deletePasswordError && (
                  <p className="text-[10px] font-bold text-rose-600 animate-pulse mt-1">❌ رمز التحقق غير مطابق للرمز المدون للمشرف.</p>
                )}
              </div>

              <div className="flex gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setDeletePendingAction(null);
                    setDeleteConfirmPassword('');
                    setDeletePasswordError(false);
                  }}
                  className="w-1/2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold py-2.5 rounded-xl text-xs transition text-center cursor-pointer"
                >
                  إلغاء الأمر 🚫
                </button>
                <button
                  type="button"
                  onClick={executeConfirmedDelete}
                  className={`w-1/2 font-extrabold py-2.5 rounded-xl text-xs transition text-center cursor-pointer shadow-xs ${confirmBtnBg}`}
                >
                  {confirmBtnText}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* CHECKOUT CONFIRMATION MODAL */}
      {checkoutPendingEmp && (() => {
        const todayStr = new Date().toISOString().split('T')[0];
        const activeLog = attendanceLogs.find(log => log.secretaryName === checkoutPendingEmp.name && log.date === todayStr && log.checkOut === null);
        
        let elapsedMins = 0;
        let hours = 0;
        let mins = 0;
        let checkInTimeStr = '';

        if (activeLog) {
          checkInTimeStr = new Date(activeLog.checkIn).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
          const diffMs = new Date().getTime() - new Date(activeLog.checkIn).getTime();
          elapsedMins = Math.max(1, Math.round(diffMs / 60000));
          hours = Math.floor(elapsedMins / 60);
          mins = elapsedMins % 60;
        }

        return (
          <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-900/75 p-4 animate-fadeIn">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 text-right space-y-4 font-sans animate-scaleIn">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900">
                <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
                  <Clock className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900">🚪 تأكيد تسجيل انصراف الموظف</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">يرجى تأكيد إنهاء فترة عمل الموظف وحفظ الساعات المنجزة.</p>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-bold text-slate-800">
                  هل أنت متأكد من تسجيل انصراف (الخروج) لـ:
                </p>
                
                <div className="bg-indigo-50/50 border border-indigo-100 p-3.5 rounded-2xl space-y-2 text-right">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black text-slate-400">👤 اسم الموظف:</span>
                    <span className="text-xs font-black text-slate-850">{checkoutPendingEmp.name}</span>
                  </div>
                  {activeLog && (
                    <>
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-black text-slate-400">⏱️ وقت الحضور اليوم:</span>
                        <span className="text-xs font-mono font-bold text-emerald-600">{checkInTimeStr}</span>
                      </div>
                      <div className="flex justify-between items-center pt-1 border-t border-slate-200/60">
                        <span className="text-[10px] font-black text-indigo-500">⏳ مدة العمل الحالية:</span>
                        <span className="text-xs font-black text-indigo-900">
                          {hours > 0 ? `${hours} ساعة و ` : ''}{mins} دقيقة <span className="text-[10px] font-mono text-slate-400">({elapsedMins} د)</span>
                        </span>
                      </div>
                    </>
                  )}
                </div>

                <p className="text-[10px] text-slate-450 leading-relaxed font-sans">
                  سيقوم النظام بإنهاء الدوام لليوم وحساب الساعات الفعلية والساعات الإضافية تلقائياً وحفظها في التقرير الشهري.
                </p>
              </div>

              <div className="flex gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCheckoutPendingEmp(null)}
                  className="w-1/2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold py-2.5 rounded-xl text-xs transition text-center cursor-pointer font-sans"
                >
                  إلغاء 🚫
                </button>
                <button
                  type="button"
                  onClick={() => executeFastCheckOut(checkoutPendingEmp)}
                  className="w-1/2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold py-2.5 rounded-xl text-xs transition text-center cursor-pointer shadow-xs font-sans"
                >
                  تأكيد الانصراف 🚪
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
});
