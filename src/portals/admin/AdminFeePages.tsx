import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  FileSpreadsheet,
  MessageCircle,
  Plus,
  Receipt,
  Send,
} from 'lucide-react';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import {
  formatDisplayDate,
  formatMonthLabel,
  formatPKR,
  formatRelativeTime,
  getCurrentMonthISO,
  getTodayISO,
} from '../../lib/dateUtils';
import { downloadInvoicePDF, downloadReceiptPDF } from '../../lib/exporters';
import { buildFeeReminderMessage, buildWhatsAppLink } from '../../lib/whatsapp';
import type { AlertLanguage, PaymentMethod } from '../../types/domain';
import { EmptyState } from '../../components/ui/Primitives';

/* ─────────────────── 1. FEE STRUCTURE (/admin/fee-structure) ─────────────────── */

export function AdminFeeStructurePage() {
  const { scoped, saveFeeStructure, updateStudentFeeOverride } = useAcademy();
  const { toast } = useToast();

  const [classId, setClassId] = useState(scoped.classes[0]?.id || '');
  const activeRule = useMemo(
    () => scoped.feeStructures.find((f) => f.classId === classId),
    [scoped.feeStructures, classId]
  );
  const selectedClass = scoped.classes.find((c) => c.id === classId);

  const [monthlyFeePKR, setMonthlyFeePKR] = useState<number>(
    activeRule?.monthlyFeePKR || selectedClass?.monthlyFeePKR || 6500
  );
  const [admissionFeePKR, setAdmissionFeePKR] = useState<number>(activeRule?.admissionFeePKR || 3500);
  const [siblingDiscountPct, setSiblingDiscountPct] = useState<number>(
    activeRule?.siblingDiscountPct || 10
  );
  const [meritScholarshipPct, setMeritScholarshipPct] = useState<number>(
    activeRule?.meritScholarshipPct || 25
  );
  const [dueDayOfMonth, setDueDayOfMonth] = useState<number>(activeRule?.dueDayOfMonth || 10);
  const [lateFinePKR, setLateFinePKR] = useState<number>(activeRule?.lateFinePKR || 300);

  const [stuOverrideId, setStuOverrideId] = useState('');
  const [stuFee, setStuFee] = useState(6500);
  const [stuDisc, setStuDisc] = useState(500);

  const handleSelectClass = (cid: string) => {
    setClassId(cid);
    const rule = scoped.feeStructures.find((f) => f.classId === cid);
    const cls = scoped.classes.find((c) => c.id === cid);
    setMonthlyFeePKR(rule?.monthlyFeePKR ?? cls?.monthlyFeePKR ?? 6500);
    setAdmissionFeePKR(rule?.admissionFeePKR ?? 3500);
    setSiblingDiscountPct(rule?.siblingDiscountPct ?? 10);
    setMeritScholarshipPct(rule?.meritScholarshipPct ?? 25);
    setDueDayOfMonth(rule?.dueDayOfMonth ?? 10);
    setLateFinePKR(rule?.lateFinePKR ?? 300);
  };

  const handleSaveRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!classId) return;
    const res = saveFeeStructure({
      id: activeRule?.id || `fs_${classId}`,
      classId,
      monthlyFeePKR,
      admissionFeePKR,
      siblingDiscountPct,
      meritScholarshipPct,
      dueDayOfMonth,
      lateFinePKR,
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Save failed', description: res.error });
      return;
    }
    toast({ variant: 'success', title: 'Class fee structure saved' });
  };

  const handleSaveOverride = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuOverrideId) return;
    const res = updateStudentFeeOverride(stuOverrideId, stuFee, stuDisc);
    if (!res.ok) {
      toast({ variant: 'error', title: 'Update failed', description: res.error });
      return;
    }
    toast({ variant: 'success', title: 'Student concession / fee override saved' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Fee Structure & Scholarships (PKR)
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Configure monthly tuition, admission charges, sibling discounts, due dates, and student merit scholarships.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              Class Fee Rules
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Class</th>
                  <th className="py-3 px-3 text-right">Monthly Fee</th>
                  <th className="py-3 px-3 text-right">Admission</th>
                  <th className="py-3 px-3 text-right">Sibling / Merit</th>
                  <th className="py-3 px-5 text-right">Due Day</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {scoped.classes.map((cls) => {
                  const rule = scoped.feeStructures.find((f) => f.classId === cls.id);
                  return (
                    <tr
                      key={cls.id}
                      onClick={() => handleSelectClass(cls.id)}
                      className={`cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/30 ${
                        classId === cls.id ? 'bg-indigo-500/[0.06]' : ''
                      }`}
                    >
                      <td className="py-3.5 px-5 font-semibold text-slate-900 dark:text-white">
                        {cls.name}
                        <span className="block text-[11px] font-normal text-slate-500">
                          {cls.section}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono font-semibold tabular-nums">
                        {formatPKR(rule?.monthlyFeePKR ?? cls.monthlyFeePKR)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {formatPKR(rule?.admissionFeePKR ?? 3500)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {rule?.siblingDiscountPct ?? 10}% / {rule?.meritScholarshipPct ?? 25}%
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums">
                        {rule?.dueDayOfMonth ?? 10}th
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleSaveRule}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4 text-xs"
          >
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-indigo-500" />
              Edit Class Fee Rule
            </h2>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                Select Class
              </label>
              <select
                value={classId}
                onChange={(e) => handleSelectClass(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-medium outline-none"
              >
                {scoped.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.section})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Monthly Tuition (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={monthlyFeePKR}
                  onChange={(e) => setMonthlyFeePKR(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Admission Fee (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={admissionFeePKR}
                  onChange={(e) => setAdmissionFeePKR(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Sibling Discount %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={siblingDiscountPct}
                  onChange={(e) => setSiblingDiscountPct(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Merit Scholarship %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={meritScholarshipPct}
                  onChange={(e) => setMeritScholarshipPct(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Monthly Due Day</label>
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={dueDayOfMonth}
                  onChange={(e) => setDueDayOfMonth(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Late Fine (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={lateFinePKR}
                  onChange={(e) => setLateFinePKR(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
            >
              Save Class Fee Structure
            </button>
          </form>

          <form
            onSubmit={handleSaveOverride}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4 text-xs"
          >
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              Student Scholarship / Concession Override
            </h2>
            <select
              value={stuOverrideId}
              onChange={(e) => {
                const sid = e.target.value;
                setStuOverrideId(sid);
                const s = scoped.students.find((x) => x.id === sid);
                if (s) {
                  setStuFee(s.monthlyFeePKR);
                  setStuDisc(s.discountPKR);
                }
              }}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            >
              <option value="">Select Student…</option>
              {scoped.students
                .filter((s) => s.status === 'active')
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.rollNo}) — Fee {formatPKR(s.monthlyFeePKR - s.discountPKR)}
                  </option>
                ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Tuition (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={stuFee}
                  onChange={(e) => setStuFee(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Monthly Discount (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={stuDisc}
                  onChange={(e) => setStuDisc(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={!stuOverrideId}
              className="w-full h-10 rounded-xl border border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20 font-semibold disabled:opacity-50"
            >
              Apply Student Concession
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────── 2. MONTHLY INVOICES PDF (/admin/invoices) ─────────────────── */

export function AdminInvoicesPage() {
  const { scoped, generateMonthlyInvoices } = useAcademy();
  const { toast } = useToast();

  const [month, setMonth] = useState(getCurrentMonthISO());
  const [dueDate, setDueDate] = useState(`${getCurrentMonthISO()}-10`);
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unpaid' | 'partial' | 'paid'>('all');

  const filtered = useMemo(() => {
    return scoped.invoices
      .filter((inv) => {
        if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
        const stu = scoped.students.find((s) => s.id === inv.studentId);
        if (classFilter !== 'all' && stu?.classId !== classFilter) return false;
        return true;
      })
      .sort((a, b) => (a.month < b.month ? 1 : -1));
  }, [scoped.invoices, scoped.students, statusFilter, classFilter]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, i) => {
        acc.billed += i.amountPKR;
        acc.collected += i.paidPKR;
        acc.pending += Math.max(0, i.amountPKR - i.paidPKR);
        return acc;
      },
      { billed: 0, collected: 0, pending: 0 }
    );
  }, [filtered]);

  const handleGenerate = () => {
    const res = generateMonthlyInvoices({
      month,
      dueDate,
      classId: classFilter,
      includeAdmissionForNew: true,
    });
    if (!res.ok) {
      toast({ variant: 'info', title: 'Nothing to generate', description: res.error });
      return;
    }
    toast({
      variant: 'success',
      title: `Generated ${res.count} fee invoice(s)`,
      description: `Monthly PKR challans for ${formatMonthLabel(month)} are ready.`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Monthly Fee Invoices (PDF Challans)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Auto-generate monthly PKR fee challans for active students and export branded PDF vouchers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setDueDate(`${e.target.value}-10`);
            }}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] font-mono outline-none"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] font-mono outline-none"
          />
          <button
            type="button"
            onClick={handleGenerate}
            className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Auto-Generate {formatMonthLabel(month)}
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <p className="text-xs text-slate-500">Total Billed</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-slate-950 dark:text-white">
            {formatPKR(totals.billed)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <p className="text-xs text-slate-500">Collected</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
            {formatPKR(totals.collected)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <p className="text-xs text-slate-500">Pending Receivable</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-rose-600 dark:text-rose-400">
            {formatPKR(totals.pending)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] outline-none"
        >
          <option value="all">All Classes</option>
          {scoped.classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.section})
            </option>
          ))}
        </select>
        {(['all', 'unpaid', 'partial', 'paid'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-xl capitalize font-medium border transition-colors ${
              statusFilter === st
                ? 'bg-indigo-600 border-indigo-500 text-white'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] text-slate-600 dark:text-slate-300'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-5 h-5" />}
          title="No fee invoices match filters"
          description="Click Auto-Generate above to create monthly PKR fee challans for active students."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Invoice #</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Month / Due</th>
                  <th className="py-3 px-4 text-right">Payable</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">PDF Challan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filtered.map((inv) => {
                  const stu = scoped.students.find((s) => s.id === inv.studentId);
                  const cls = scoped.classes.find((c) => c.id === stu?.classId);
                  const statusClass =
                    inv.status === 'paid'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : inv.status === 'partial'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-rose-600 dark:text-rose-400';

                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/25">
                      <td className="py-3.5 px-5 font-mono font-semibold text-slate-900 dark:text-white">
                        {inv.invoiceNo}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {stu?.name || 'Student'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {stu?.rollNo} · {cls?.name}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums">
                        <p className="font-medium text-slate-800 dark:text-slate-200">
                          {formatMonthLabel(inv.month)}
                        </p>
                        <p className="text-[11px] text-slate-500">Due {formatDisplayDate(inv.dueDate)}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">
                        {formatPKR(inv.amountPKR)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatPKR(inv.paidPKR)}
                      </td>
                      <td className={`py-3.5 px-4 font-semibold capitalize ${statusClass}`}>
                        {inv.status}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (!scoped.academy || !stu) return;
                            downloadInvoicePDF({
                              academy: scoped.academy,
                              invoiceNo: inv.invoiceNo,
                              monthLabel: formatMonthLabel(inv.month),
                              dueDate: inv.dueDate,
                              status: inv.status,
                              studentName: stu.name,
                              rollNo: stu.rollNo,
                              className: cls ? `${cls.name} (${cls.section})` : 'Class',
                              parentName: stu.parentName,
                              parentPhone: stu.parentPhone,
                              tuitionPKR: inv.tuitionPKR ?? stu.monthlyFeePKR,
                              admissionFeePKR: inv.admissionFeePKR ?? 0,
                              discountPKR: inv.discountPKR ?? stu.discountPKR,
                              amountPKR: inv.amountPKR,
                              paidPKR: inv.paidPKR,
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5 text-indigo-500" />
                          Download PDF
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────── 3. WHATSAPP FEE REMINDERS (/admin/reminders) ─────────────────── */

export function AdminRemindersPage() {
  const { scoped, logFeeReminders } = useAcademy();
  const { toast } = useToast();
  const today = getTodayISO();
  const [language, setLanguage] = useState<AlertLanguage>('english');
  const [timingFilter, setTimingFilter] = useState<'all' | 'before_due' | 'overdue'>('all');

  const pendingInvoices = useMemo(() => {
    return scoped.invoices
      .filter((inv) => inv.status !== 'paid')
      .map((inv) => {
        const stu = scoped.students.find((s) => s.id === inv.studentId);
        const cls = scoped.classes.find((c) => c.id === stu?.classId);
        const overdue = inv.dueDate < today;
        const pendingPKR = Math.max(0, inv.amountPKR - inv.paidPKR);
        return { inv, stu, cls, overdue, pendingPKR };
      })
      .filter((item) => Boolean(item.stu))
      .filter((item) =>
        timingFilter === 'all'
          ? true
          : timingFilter === 'overdue'
          ? item.overdue
          : !item.overdue
      );
  }, [scoped.invoices, scoped.students, scoped.classes, today, timingFilter]);

  const handleBulkLog = () => {
    if (!scoped.academy || pendingInvoices.length === 0) return;
    const payload = pendingInvoices.map(({ inv, stu, overdue, pendingPKR }) => ({
      invoiceId: inv.id,
      studentId: stu!.id,
      parentPhone: stu!.parentPhone,
      timing: overdue ? ('overdue' as const) : ('before_due' as const),
      language,
      messagePreview: buildFeeReminderMessage(
        {
          academyName: scoped.academy!.name,
          academyUrduName: scoped.academy!.urduName,
          parentName: stu!.parentName,
          studentName: stu!.name,
          rollNo: stu!.rollNo,
          invoiceNo: inv.invoiceNo,
          monthLabel: formatMonthLabel(inv.month),
          pendingPKR,
          dueDateISO: inv.dueDate,
          overdue,
        },
        language
      ),
    }));
    const res = logFeeReminders(payload);
    toast({
      variant: 'success',
      title: `Dispatched ${res.count} fee reminder(s)`,
      description: 'In-app fee notices are now visible in Student Portals and logged in audit trail.',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            WhatsApp & In-App Fee Reminders
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Send pre-due and overdue fee reminders via <code className="font-mono text-xs">wa.me</code> templates and sync notifications to Student Portals.
          </p>
        </div>

        <button
          type="button"
          disabled={pendingInvoices.length === 0}
          onClick={handleBulkLog}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
          Send Reminder to All Defaulters ({pendingInvoices.length})
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          {(['all', 'before_due', 'overdue'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTimingFilter(t)}
              className={`px-3 py-1.5 rounded-xl border font-medium ${
                timingFilter === t
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] text-slate-600 dark:text-slate-300'
              }`}
            >
              {t === 'all' ? 'All Pending' : t === 'before_due' ? 'Before Due Date' : 'Overdue'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500">Template Language:</span>
          {(['english', 'roman_urdu', 'urdu'] as AlertLanguage[]).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLanguage(lang)}
              className={`px-3 py-1.5 rounded-xl border font-medium ${
                language === lang
                  ? 'bg-slate-900 dark:bg-slate-800 border-slate-700 text-white'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {lang === 'english' ? 'English' : lang === 'roman_urdu' ? 'Roman Urdu' : 'اردو'}
            </button>
          ))}
        </div>
      </div>

      {pendingInvoices.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="w-5 h-5" />}
          title="Zero pending fee defaulters"
          description="All active student invoices matching this filter are fully settled."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pendingInvoices.map(({ inv, stu, cls, overdue, pendingPKR }) => {
            const msg = buildFeeReminderMessage(
              {
                academyName: scoped.academy?.name || 'Academy',
                academyUrduName: scoped.academy?.urduName || 'اکیڈمی',
                parentName: stu!.parentName,
                studentName: stu!.name,
                rollNo: stu!.rollNo,
                invoiceNo: inv.invoiceNo,
                monthLabel: formatMonthLabel(inv.month),
                pendingPKR,
                dueDateISO: inv.dueDate,
                overdue,
              },
              language
            );
            const waHref = buildWhatsAppLink(stu!.parentPhone, msg);
            return (
              <div
                key={inv.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                      {stu!.name}{' '}
                      <span className="font-mono text-xs text-slate-500">({stu!.rollNo})</span>
                    </h2>
                    <p className="text-xs text-slate-500">
                      {cls?.name} · Parent: {stu!.parentName} ({stu!.parentPhone})
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                      {formatPKR(pendingPKR)}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {overdue ? 'Overdue' : 'Due'} {formatDisplayDate(inv.dueDate)}
                    </p>
                  </div>
                </div>

                <pre
                  dir={language === 'urdu' ? 'rtl' : 'ltr'}
                  className={`p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed ${
                    language === 'urdu' ? 'font-urdu text-sm' : 'font-sans'
                  }`}
                >
                  {msg}
                </pre>

                <div className="flex items-center justify-end gap-2">
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      logFeeReminders([
                        {
                          invoiceId: inv.id,
                          studentId: stu!.id,
                          parentPhone: stu!.parentPhone,
                          timing: overdue ? 'overdue' : 'before_due',
                          language,
                          messagePreview: msg,
                        },
                      ]);
                      toast({ variant: 'success', title: `Reminder logged for ${stu!.name}` });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Send on WhatsApp
                    <ExternalLink className="w-3 h-3 opacity-80" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {scoped.feeReminders.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2 mb-3">
            <Bell className="w-4 h-4 text-indigo-500" />
            Recent Sent Reminder Log
          </h2>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
            {scoped.feeReminders.slice(0, 6).map((r) => {
              const stu = scoped.students.find((s) => s.id === r.studentId);
              return (
                <li key={r.id} className="py-2.5 flex items-center justify-between gap-3">
                  <span>
                    <strong className="text-slate-900 dark:text-white">{stu?.name || r.studentId}</strong> ·{' '}
                    <span className="text-slate-500">{r.parentPhone}</span> ({r.timing.replace('_', ' ')})
                  </span>
                  <span className="text-slate-500 tabular-nums">{formatRelativeTime(r.sentAt)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ─────────────────── 4. PAYMENTS & DEFAULTERS (/admin/payments) ─────────────────── */

export function AdminPaymentsPage() {
  const { scoped, recordFeePayment } = useAcademy();
  const { toast } = useToast();

  const [tab, setTab] = useState<'defaulters' | 'receipts'>('defaulters');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [amountPKR, setAmountPKR] = useState(0);
  const [method, setMethod] = useState<PaymentMethod>('jazzcash');
  const [referenceNo, setReferenceNo] = useState('');
  const [note, setNote] = useState('');

  const defaulters = useMemo(() => {
    return scoped.invoices
      .filter((i) => i.status !== 'paid')
      .map((inv) => {
        const stu = scoped.students.find((s) => s.id === inv.studentId);
        const cls = scoped.classes.find((c) => c.id === stu?.classId);
        const pendingPKR = Math.max(0, inv.amountPKR - inv.paidPKR);
        return { inv, stu, cls, pendingPKR };
      })
      .sort((a, b) => b.pendingPKR - a.pendingPKR);
  }, [scoped.invoices, scoped.students, scoped.classes]);

  const handleOpenPay = (invId: string, pending: number) => {
    setSelectedInvoiceId(invId);
    setAmountPKR(pending);
    setReferenceNo('');
    setNote('');
  };

  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoiceId) return;
    const res = recordFeePayment({
      invoiceId: selectedInvoiceId,
      amountPKR,
      method,
      referenceNo,
      note,
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Payment error', description: res.error });
      return;
    }
    toast({
      variant: 'success',
      title: `Payment recorded · Receipt ${res.receiptNo}`,
      description: `${formatPKR(amountPKR)} received via ${method.toUpperCase()}.`,
    });
    setSelectedInvoiceId('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Fee Collection, Receipts & Defaulters
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Post Cash, JazzCash, Easypaisa, or Bank payments with instant printable receipts.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1">
          <button
            type="button"
            onClick={() => setTab('defaulters')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
              tab === 'defaulters'
                ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Pending / Defaulters ({defaulters.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('receipts')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
              tab === 'receipts'
                ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Payment Receipts ({scoped.payments.length})
          </button>
        </div>
      </div>

      {selectedInvoiceId && (
        <form
          onSubmit={handleSubmitPayment}
          className="rounded-2xl border border-indigo-500/40 bg-indigo-500/[0.06] p-5 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-indigo-500" />
              Post Fee Payment
            </h2>
            <button
              type="button"
              onClick={() => setSelectedInvoiceId('')}
              className="text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-slate-500 mb-1">Amount (PKR)</label>
              <input
                type="number"
                min={1}
                required
                value={amountPKR}
                onChange={(e) => setAmountPKR(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] font-mono outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Channel</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] outline-none"
              >
                <option value="cash">Cash (Office Counter)</option>
                <option value="jazzcash">JazzCash</option>
                <option value="easypaisa">Easypaisa</option>
                <option value="bank">Bank Transfer (IBFT)</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Trx ID / Reference</label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="TID-8849201"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] font-mono outline-none"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                Confirm & Issue Receipt
              </button>
            </div>
          </div>
        </form>
      )}

      {tab === 'defaulters' ? (
        defaulters.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="w-5 h-5" />}
            title="No pending fee balances"
            description="Every issued fee invoice has been paid in full."
          />
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Student</th>
                    <th className="py-3 px-4">Invoice</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4 text-right">Pending Balance</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {defaulters.map(({ inv, stu, cls, pendingPKR }) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/25">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {stu?.name || 'Student'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {stu?.rollNo} · {cls?.name} · {stu?.parentPhone}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        {inv.invoiceNo}
                        <span className="block text-[11px] text-slate-500 capitalize">
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums">
                        {formatDisplayDate(inv.dueDate)}
                        {inv.dueDate < getTodayISO() && (
                          <span className="ml-1.5 text-rose-600 dark:text-rose-400 font-semibold inline-flex items-center gap-0.5">
                            <AlertCircle className="w-3 h-3" /> Overdue
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                        {formatPKR(pendingPKR)}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => handleOpenPay(inv.id, pendingPKR)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold whitespace-nowrap"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Record Payment
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Receipt #</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Method & Ref</th>
                  <th className="py-3 px-4 text-right">Amount Paid</th>
                  <th className="py-3 px-5 text-right">Receipt PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {scoped.payments.map((pay) => {
                  const stu = scoped.students.find((s) => s.id === pay.studentId);
                  const cls = scoped.classes.find((c) => c.id === stu?.classId);
                  const inv = scoped.invoices.find((i) => i.id === pay.invoiceId);
                  return (
                    <tr key={pay.id}>
                      <td className="py-3.5 px-5 font-mono font-semibold text-slate-900 dark:text-white">
                        {pay.receiptNo}
                        <span className="block text-[11px] font-normal text-slate-500">
                          {formatDisplayDate(pay.paidAt.slice(0, 10))}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {stu?.name || 'Student'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {inv?.invoiceNo || pay.invoiceId}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 uppercase font-medium">
                        {pay.method}
                        {pay.referenceNo && (
                          <span className="block font-mono text-[11px] text-slate-500 normal-case">
                            {pay.referenceNo}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatPKR(pay.amountPKR)}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (!scoped.academy || !stu) return;
                            downloadReceiptPDF({
                              academy: scoped.academy,
                              receiptNo: pay.receiptNo,
                              invoiceNo: inv?.invoiceNo || pay.invoiceId,
                              studentName: stu.name,
                              rollNo: stu.rollNo,
                              className: cls ? `${cls.name} (${cls.section})` : 'Class',
                              amountPKR: pay.amountPKR,
                              method: pay.method,
                              referenceNo: pay.referenceNo,
                              paidAt: pay.paidAt,
                              receivedByName: pay.receivedByName,
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5 text-emerald-500" />
                          Receipt PDF
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
