import React, { useMemo, useState } from 'react';
import { Download, Plus, Wallet } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import {
  formatDisplayDate,
  formatMonthLabel,
  formatPKR,
  getCurrentMonthISO,
  getTodayISO,
} from '../../lib/dateUtils';
import { downloadSalarySlipPDF } from '../../lib/exporters';
import type { ExpenseRecord, PaymentMethod } from '../../types/domain';
import { EmptyState } from '../../components/ui/Primitives';

export function AdminExpensesPage() {
  const { scoped, recordExpense, saveSalarySlip } = useAcademy();
  const { toast } = useToast();

  const [tab, setTab] = useState<'payroll' | 'expenses'>('payroll');
  const [month, setMonth] = useState(getCurrentMonthISO());

  // Salary editing state
  const [bonusMap, setBonusMap] = useState<Record<string, number>>({});
  const [deductionMap, setDeductionMap] = useState<Record<string, number>>({});
  const [methodMap, setMethodMap] = useState<Record<string, PaymentMethod>>({});

  // Expense form
  const [expCategory, setExpCategory] = useState<ExpenseRecord['category']>('rent');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState(15000);
  const [expDate, setExpDate] = useState(getTodayISO());
  const [expPaidTo, setExpPaidTo] = useState('');
  const [expMethod, setExpMethod] = useState<PaymentMethod>('bank');

  const monthIncome = useMemo(
    () =>
      scoped.payments
        .filter((p) => p.paidAt.startsWith(month))
        .reduce((s, p) => s + p.amountPKR, 0),
    [scoped.payments, month]
  );

  const monthSalariesPaid = useMemo(
    () =>
      scoped.salarySlips
        .filter((s) => s.month === month && s.status === 'paid')
        .reduce((sum, s) => sum + s.netPayPKR, 0),
    [scoped.salarySlips, month]
  );

  const monthExpenses = useMemo(
    () =>
      scoped.expenses
        .filter((e) => e.month === month)
        .reduce((sum, e) => sum + e.amountPKR, 0),
    [scoped.expenses, month]
  );

  const chartData = useMemo(() => {
    const months = Array.from(
      new Set([
        month,
        ...scoped.payments.map((p) => p.paidAt.slice(0, 7)),
        ...scoped.expenses.map((e) => e.month),
      ])
    )
      .sort()
      .slice(-6);
    return months.map((m) => ({
      month: formatMonthLabel(m).split(' ')[0],
      Collection: scoped.payments
        .filter((p) => p.paidAt.startsWith(m))
        .reduce((s, p) => s + p.amountPKR, 0),
      Expenses:
        scoped.expenses.filter((e) => e.month === m).reduce((s, e) => s + e.amountPKR, 0) +
        scoped.salarySlips
          .filter((sl) => sl.month === m && sl.status === 'paid')
          .reduce((s, sl) => s + sl.netPayPKR, 0),
    }));
  }, [month, scoped.payments, scoped.expenses, scoped.salarySlips]);

  const handleSaveSlip = (teacherId: string, status: 'paid' | 'pending') => {
    const slip = scoped.salarySlips.find((s) => s.teacherId === teacherId && s.month === month);
    const res = saveSalarySlip({
      teacherId,
      month,
      bonusPKR: bonusMap[teacherId] ?? slip?.bonusPKR ?? 0,
      deductionPKR: deductionMap[teacherId] ?? slip?.deductionPKR ?? 0,
      status,
      method: methodMap[teacherId] ?? slip?.method ?? 'bank',
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Payroll error', description: res.error });
      return;
    }
    toast({
      variant: 'success',
      title: `Salary ${status === 'paid' ? 'marked PAID' : 'saved as pending'}`,
    });
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordExpense({
      category: expCategory,
      title: expTitle,
      amountPKR: expAmount,
      date: expDate,
      paidTo: expPaidTo,
      method: expMethod,
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Expense error', description: res.error });
      return;
    }
    toast({ variant: 'success', title: 'Expense logged cleanly' });
    setExpTitle('');
    setExpPaidTo('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Teacher Salaries & Academy Expenses
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Process monthly teacher salary slips (PDF), track rent/utilities/printing costs, and monitor net surplus in PKR.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] text-xs font-mono outline-none"
          />
          <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1">
            <button
              type="button"
              onClick={() => setTab('payroll')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                tab === 'payroll'
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Teacher Payroll
            </button>
            <button
              type="button"
              onClick={() => setTab('expenses')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                tab === 'expenses'
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Expense Ledger ({scoped.expenses.length})
            </button>
          </div>
        </div>
      </div>

      {/* Summary + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
            <p className="text-xs text-slate-500">Fee Collection ({formatMonthLabel(month)})</p>
            <p className="text-xl font-bold font-mono tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
              {formatPKR(monthIncome)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
            <p className="text-xs text-slate-500">Salaries Disbursed</p>
            <p className="text-xl font-bold font-mono tabular-nums mt-1 text-indigo-600 dark:text-indigo-400">
              {formatPKR(monthSalariesPaid)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
            <p className="text-xs text-slate-500">Operating Expenses</p>
            <p className="text-xl font-bold font-mono tabular-nums mt-1 text-rose-600 dark:text-rose-400">
              {formatPKR(monthExpenses)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
            <p className="text-xs text-slate-500">Net Monthly Cashflow</p>
            <p className="text-xl font-bold font-mono tabular-nums mt-1 text-slate-950 dark:text-white">
              {formatPKR(monthIncome - monthSalariesPaid - monthExpenses)}
            </p>
          </div>
        </div>

        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <h2 className="text-xs font-semibold text-slate-950 dark:text-white mb-3">
            Fee Collection vs Salaries & Operating Expenses (PKR)
          </h2>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v) => formatPKR(Number(v))}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#1e293b',
                    borderRadius: 12,
                    fontSize: 12,
                    color: '#f8fafc',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Collection" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="Expenses" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {tab === 'payroll' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Teacher</th>
                  <th className="py-3 px-3 text-right">Base Salary</th>
                  <th className="py-3 px-3 text-right">Bonus</th>
                  <th className="py-3 px-3 text-right">Deduction</th>
                  <th className="py-3 px-3 text-right">Net Pay</th>
                  <th className="py-3 px-3">Method</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {scoped.teachers.map((tch) => {
                  const slip = scoped.salarySlips.find(
                    (s) => s.teacherId === tch.id && s.month === month
                  );
                  const bonus = bonusMap[tch.id] ?? slip?.bonusPKR ?? 0;
                  const deduction = deductionMap[tch.id] ?? slip?.deductionPKR ?? 0;
                  const net = Math.max(0, tch.monthlySalaryPKR + bonus - deduction);
                  const method = methodMap[tch.id] ?? slip?.method ?? 'bank';

                  return (
                    <tr key={tch.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/25">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-slate-900 dark:text-white">{tch.name}</p>
                        <p className="text-[11px] font-mono text-slate-500">
                          {tch.employeeCode} ·{' '}
                          <span
                            className={
                              slip?.status === 'paid'
                                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                : 'text-amber-600 dark:text-amber-400'
                            }
                          >
                            {slip?.status === 'paid' ? `Paid (${slip.paidAt})` : 'Pending'}
                          </span>
                        </p>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                        {formatPKR(tch.monthlySalaryPKR)}
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          value={bonus}
                          onChange={(e) =>
                            setBonusMap((p) => ({ ...p, [tch.id]: Number(e.target.value) }))
                          }
                          className="w-20 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-right font-mono outline-none"
                        />
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          value={deduction}
                          onChange={(e) =>
                            setDeductionMap((p) => ({ ...p, [tch.id]: Number(e.target.value) }))
                          }
                          className="w-20 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-right font-mono outline-none"
                        />
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono font-bold tabular-nums text-slate-950 dark:text-white">
                        {formatPKR(net)}
                      </td>
                      <td className="py-3.5 px-3">
                        <select
                          value={method}
                          onChange={(e) =>
                            setMethodMap((p) => ({ ...p, [tch.id]: e.target.value as PaymentMethod }))
                          }
                          className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
                        >
                          <option value="bank">Bank</option>
                          <option value="jazzcash">JazzCash</option>
                          <option value="easypaisa">Easypaisa</option>
                          <option value="cash">Cash</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSaveSlip(tch.id, 'paid')}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold whitespace-nowrap"
                          >
                            {slip?.status === 'paid' ? 'Update Paid' : 'Mark Paid'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!scoped.academy) return;
                              downloadSalarySlipPDF({
                                academy: scoped.academy,
                                teacherName: tch.name,
                                employeeCode: tch.employeeCode,
                                qualification: tch.qualification,
                                monthLabel: formatMonthLabel(month),
                                baseSalaryPKR: tch.monthlySalaryPKR,
                                bonusPKR: bonus,
                                deductionPKR: deduction,
                                netPayPKR: net,
                                status: slip?.status || 'pending',
                                method,
                              });
                            }}
                            title="Download Salary Slip PDF"
                            className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Download className="w-3.5 h-3.5 text-indigo-500" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddExpense}
            className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-3.5 text-xs"
          >
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
              <Wallet className="w-4 h-4 text-indigo-500" />
              Record Expense
            </h2>
            <div>
              <label className="block text-slate-500 mb-1">Category</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as ExpenseRecord['category'])}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              >
                <option value="rent">Campus Rent</option>
                <option value="utilities">Electricity / Internet / Gas</option>
                <option value="printing">Test Printing & Stationery</option>
                <option value="maintenance">Maintenance & Equipment</option>
                <option value="other">Other Expense</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Description</label>
              <input
                type="text"
                required
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                placeholder="e.g. LESCO Electricity Bill"
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-slate-500 mb-1">Amount (PKR)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={expAmount}
                  onChange={(e) => setExpAmount(Number(e.target.value))}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Date</label>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-slate-500 mb-1">Paid To</label>
                <input
                  type="text"
                  value={expPaidTo}
                  onChange={(e) => setExpPaidTo(e.target.value)}
                  placeholder="Payee / Vendor"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Method</label>
                <select
                  value={expMethod}
                  onChange={(e) => setExpMethod(e.target.value as PaymentMethod)}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
                >
                  <option value="cash">Cash</option>
                  <option value="bank">Bank</option>
                  <option value="jazzcash">JazzCash</option>
                  <option value="easypaisa">Easypaisa</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              className="w-full h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Save Expense Entry
            </button>
          </form>

          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
            {scoped.expenses.length === 0 ? (
              <EmptyState
                icon={<Wallet className="w-5 h-5" />}
                title="No operating expenses logged"
                description="Use the form on the left to record rent, utility bills, or stationery purchases."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                      <th className="py-3 px-5">Expense</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                    {scoped.expenses.map((ex) => (
                      <tr key={ex.id}>
                        <td className="py-3.5 px-5">
                          <p className="font-semibold text-slate-900 dark:text-white">{ex.title}</p>
                          <p className="text-[11px] text-slate-500">
                            Paid to {ex.paidTo} via {ex.method.toUpperCase()}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 capitalize text-slate-600 dark:text-slate-300">
                          {ex.category}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums">{formatDisplayDate(ex.date)}</td>
                        <td className="py-3.5 px-5 text-right font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                          {formatPKR(ex.amountPKR)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
