// @ts-nocheck
import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Syringe, Plus, Trash2 } from 'lucide-react';
import { NursingRecord, Patient } from '../types';
import { getLocalDateString } from '../utils';

interface NursingPortalProps {
  patients?: Patient[];
  nursingRecords: NursingRecord[];
  onAddRecord: (record: Omit<NursingRecord, 'id' | 'registrationTime'>) => void;
  onDeleteRecord: (id: string) => void;
  onUpdateRecordPayment: (id: string, paidAmount: number) => void;
  onUpdateRecord: (record: NursingRecord) => void;
  selectedDate: string;
  userRole: string;
  customNursingName?: string;
  nursingServicesCatalog?: any;
  nursingViewPermission?: string;
  nursingEditPermission?: string;
  nursingDeletePermission?: string;
  nursingModifyRecordPermission?: string;
  showToast: (msg: string) => void;
  expenseItems?: any[];
  onSaveMabarraExpenses?: (m: number, e: number) => void;
}

import { NursingServiceData } from './nursingServicesData';

export const NursingPortal: React.FC<NursingPortalProps> = React.memo(({
  nursingRecords,
  onAddRecord,
  onDeleteRecord,
  selectedDate,
  nursingServicesCatalog = []
}) => {
  const [patientName, setPatientName] = useState('');
  const [selectedServices, setSelectedServices] = useState<NursingServiceData[]>([]);
  const [autoAmount, setAutoAmount] = useState<number>(0);
  const [paidAmount, setPaidAmount] = useState<number | ''>('');

  const handleToggleService = (service: NursingServiceData) => {
    setSelectedServices(prev => {
      const exists = prev.some(s => s.no === service.no);
      let next = exists ? prev.filter(s => s.no !== service.no) : [...prev, service];
      const sum = next.reduce((acc, s) => acc + s.price, 0);
      setAutoAmount(sum);
      if (paidAmount === '' || typeof paidAmount === 'number') {
         setPaidAmount(sum);
      }
      return next;
    });
  };

  const handleAddRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName.trim()) return;
    if (selectedServices.length === 0) return;
    
    const amount = typeof paidAmount === 'number' ? paidAmount : 0;
    
    const targetDate = selectedDate || getLocalDateString(new Date());
    onAddRecord({
      patientName: patientName.trim(),
      services: selectedServices.map(s => s.name).join(' + '),
      totalAmount: amount,
      discountPercentage: 0,
      finalAmount: amount,
      paidAmount: amount,
      remainingAmount: 0,
      date: targetDate
    });

    setPatientName('');
    setSelectedServices([]);
    setPaidAmount('');
  };

  // Filter for the selected date
  const todaysRecords = nursingRecords.filter(r => !selectedDate || r.date === selectedDate);
  const totalIncome = todaysRecords.reduce((sum, r) => sum + r.paidAmount, 0);

  return (
    <div className="p-6 max-w-5xl mx-auto font-sans" style={{ direction: 'rtl' }}>
      <div className="flex items-center gap-3 mb-8 border-b border-slate-200 pb-4">
        <div className="w-10 h-10 bg-indigo-50 flex items-center justify-center rounded-xl">
          <Syringe className="w-5 h-5 text-indigo-600" />
        </div>
        <h2 className="text-xl font-black text-slate-800">قسم التمريض</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-3 gap-6">
        {/* Registration Form */}
        <div className="sm:col-span-1 md:col-span-1 lg:col-span-1">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-4 text-sm flex items-center gap-2">
              <Plus className="w-4 h-4 text-indigo-600" />
              تسجيل خدمة تمريض جديدة
            </h3>
            
            <form onSubmit={handleAddRecord} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">اسم المريض</label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={e => setPatientName(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition"
                  placeholder="اسم المريض..."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">الخدمة المقدمة</label>
                <div className="space-y-2">
                  {nursingServicesCatalog.map(service => (
                    <label key={service.no} className="flex items-center gap-2 cursor-pointer p-2 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-100 transition">
                      <input
                        type="checkbox"
                        checked={selectedServices.some(s => s.no === service.no)}
                        onChange={() => handleToggleService(service)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-sm text-slate-700 font-medium">{service.name}</span>
                      <span className="text-xs text-slate-400 font-bold mr-auto">{service.price} ج.م</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">المبلغ المدفوع</label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    required
                    value={paidAmount}
                    onChange={e => setPaidAmount(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition"
                    placeholder="0"
                  />
                  <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">ج.م</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={!patientName.trim() || selectedServices.length === 0 || paidAmount === ''}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold py-2.5 rounded-xl transition mt-2"
              >
                تسجيل
              </button>
            </form>
          </div>
        </div>

        {/* Records List & Stats */}
        <div className="sm:col-span-2 md:col-span-2 lg:col-span-2 space-y-6">
          <div className="bg-indigo-50 rounded-2xl p-5 border border-indigo-100 flex justify-between items-center">
            <div>
              <p className="text-indigo-800/70 text-xs font-black mb-1">إجمالي إيرادات التمريض اليوم</p>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-black text-indigo-900 font-mono">{totalIncome.toLocaleString()}</span>
                <span className="text-sm font-bold text-indigo-700">ج.م</span>
              </div>
            </div>
            <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center">
              <Syringe className="w-6 h-6 text-indigo-600" />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4 font-black text-slate-600">اسم المريض</th>
                  <th className="py-3 px-4 font-black text-slate-600">الخدمات</th>
                  <th className="py-3 px-4 font-black text-slate-600">المبلغ</th>
                  <th className="py-3 px-4 font-black text-slate-600 text-center">أدوات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {todaysRecords.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400 text-sm">
                      لا يوجد خدمات تمريض مسجلة اليوم
                    </td>
                  </tr>
                ) : (
                  todaysRecords.map(record => (
                    <motion.tr key={record.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-bold text-slate-800">{record.patientName}</td>
                      <td className="py-3 px-4 text-slate-600 text-xs">{record.services}</td>
                      <td className="py-3 px-4 font-mono font-bold text-indigo-600">{record.paidAmount} ج.م</td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => onDeleteRecord(record.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition"
                          title="حذف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
});

export default NursingPortal;
