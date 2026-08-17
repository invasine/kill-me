import React, { useState, useEffect } from 'react';
import { Beaker, Save, Sun, Moon, TrendingDown, HelpCircle } from 'lucide-react';
import { ExpenseItem } from '../types';

interface MabarraLabExpensesWidgetProps {
  expenseItems: ExpenseItem[];
  selectedDate: string;
  onSaveMabarraExpenses: (morning: number, evening: number) => void;
}

export const MabarraLabExpensesWidget: React.FC<MabarraLabExpensesWidgetProps> = ({
  expenseItems,
  selectedDate,
  onSaveMabarraExpenses,
}) => {
  const morningId = `mabarra-morning-${selectedDate}`;
  const eveningId = `mabarra-evening-${selectedDate}`;

  const morningItem = expenseItems.find(it => it.id === morningId);
  const eveningItem = expenseItems.find(it => it.id === eveningId);

  const currentMorningVal = morningItem ? morningItem.amount : 0;
  const currentEveningVal = eveningItem ? eveningItem.amount : 0;

  const [morningInput, setMorningInput] = useState<string>('');
  const [eveningInput, setEveningInput] = useState<string>('');
  const [showHelp, setShowHelp] = useState<boolean>(false);

  // Sync state with props when selectedDate or expenseItems change
  useEffect(() => {
    setMorningInput(currentMorningVal > 0 ? currentMorningVal.toString() : '');
    setEveningInput(currentEveningVal > 0 ? currentEveningVal.toString() : '');
  }, [selectedDate, currentMorningVal, currentEveningVal]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const morningNum = parseFloat(morningInput) || 0;
    const eveningNum = parseFloat(eveningInput) || 0;

    if (morningNum < 0 || eveningNum < 0) {
      alert('⚠️ يرجى إدخال قيم صحيحة وموجبة لمصاريف الشفتات.');
      return;
    }

    onSaveMabarraExpenses(morningNum, eveningNum);
  };

  const totalMabarra = (parseFloat(morningInput) || 0) + (parseFloat(eveningInput) || 0);

  return (
    <section className="bg-white border border-slate-300 rounded-sm shadow-sm overflow-hidden mt-4" dir="rtl">
      {/* Header */}
      <div className="bg-indigo-900 text-white px-4 py-2 border-b border-indigo-950 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="px-1.5 py-0.5 bg-indigo-200 text-indigo-950 font-mono text-[9px] font-black rounded">
            LAB-TO-LAB EXPENSES
          </span>
          <h2 className="text-xs font-bold flex items-center gap-1.5 font-sans">
            <Beaker className="w-4 h-4 text-indigo-300" />
            مصاريف معمل مبرة العصافرة (اللاب تو لاب) 🧪
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setShowHelp(!showHelp)}
          className="text-indigo-300 hover:text-white transition p-0.5 rounded cursor-pointer"
          title="دليل توضيحي"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 bg-slate-50 space-y-3">
        {/* Help Panel */}
        {showHelp && (
          <div className="bg-indigo-50 border border-indigo-200 rounded p-2 text-[10.5px] text-indigo-950 leading-relaxed font-sans space-y-1">
            <p className="font-bold">💡 ما هي مصاريف اللاب تو لاب (Lab-to-Lab)؟</p>
            <p>
              هي التحليلات الطبية التي نرسلها إلى معمل خارجي متعاقد معه مثل{" "}
              <strong>(مختبر مبرة العصافرة)</strong> نتيجة عدم توافر المواد أو
              الأجهزة لعملها داخل معملنا.
            </p>
            <p>
              يتم هنا تسجيل المبالغ المدفوعة للمعمل الخارجي في الشفت الصباحي
              والمسائي لكل يوم، ويتم خصم هذه المصاريف تلقائياً من صافي أرباح
              العيادة والمعمل لليوم لتقديم حسابات دقيقة للمدير والأدمن.
            </p>
          </div>
        )}

        {/* Inputs Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            {/* Morning Shift */}
            <div className="bg-white p-2.5 rounded border border-slate-200 shadow-3xs space-y-1.5">
              <label className="text-[10.5px] font-bold text-slate-650 flex items-center gap-1.5 text-slate-700">
                <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>الشيفت الصباحي</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  placeholder="0.0"
                  value={morningInput}
                  onChange={(e) => setMorningInput(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-250 hover:border-slate-350 focus:border-indigo-500 focus:bg-white text-xs px-2 py-1.5 rounded outline-hidden transition font-mono font-bold text-slate-800 text-center pl-7"
                />
                <span className="absolute left-2 top-1.5 text-[9px] font-bold text-slate-400 font-sans">
                  ج.م
                </span>
              </div>
            </div>

            {/* Evening Shift */}
            <div className="bg-white p-2.5 rounded border border-slate-200 shadow-3xs space-y-1.5">
              <label className="text-[10.5px] font-bold text-slate-650 flex items-center gap-1.5 text-slate-700">
                <Moon className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <span>الشيفت المسائي</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  placeholder="0.0"
                  value={eveningInput}
                  onChange={(e) => setEveningInput(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-250 hover:border-slate-350 focus:border-indigo-500 focus:bg-white text-xs px-2 py-1.5 rounded outline-hidden transition font-mono font-bold text-slate-800 text-center pl-7"
                />
                <span className="absolute left-2 top-1.5 text-[9px] font-bold text-slate-400 font-sans">
                  ج.م
                </span>
              </div>
            </div>
          </div>

          {/* Quick Stats Summary */}
          <div className="bg-white p-2.5 rounded border border-slate-200 shadow-3xs flex items-center justify-between text-xs select-none">
            <span className="font-bold text-slate-600">إجمالي مصروف خارجي اليوم:</span>
            <span className="font-mono font-black text-rose-600 bg-rose-50 border border-rose-150 px-2 py-0.5 rounded flex items-center gap-1">
              <TrendingDown className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              <span>{totalMabarra.toLocaleString()} ج.م</span>
            </span>
          </div>

          {/* Save Button */}
          <button
            type="submit"
            className="w-full bg-indigo-700 hover:bg-indigo-800 active:bg-indigo-900 text-white font-extrabold text-[11px] py-1.5 px-3 rounded transition shadow-3xs cursor-pointer flex items-center justify-center gap-1.5 select-none active:scale-[0.98]"
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ وتحديث مصاريف اللاب تو لاب 💾</span>
          </button>
        </form>
      </div>
    </section>
  );
};
