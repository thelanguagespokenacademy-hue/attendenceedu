import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Flame,
  Send,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAcademy } from '../../context/AcademyContext';
import {
  addDaysISO,
  formatDisplayDate,
  formatPKR,
  formatShortDate,
  getTodayISO,
} from '../../lib/dateUtils';
import { computeStudentStreak, computeSummary } from '../../lib/attendanceStats';
import { StatusText } from '../../components/ui/Primitives';

export function StudentDashboard() {
  const { currentStudent, scoped } = useAcademy();
  const today = getTodayISO();
  const minPct = scoped.academy?.minAttendancePct || 75;

  const studentClass = useMemo(
    () => scoped.classes.find((c) => c.id === currentStudent?.classId) || null,
    [scoped.classes, currentStudent]
  );

  const myRecords = useMemo(() => {
    if (!currentStudent) return [];
    return scoped.attendance
      .filter((r) => r.studentId === currentStudent.id)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [scoped.attendance, currentStudent]);

  const last30Records = useMemo(() => {
    const start = addDaysISO(today, -30);
    return myRecords.filter((r) => r.date >= start && r.date <= today);
  }, [myRecords, today]);

  const summary = useMemo(() => computeSummary(last30Records), [last30Records]);
  const streak = useMemo(() => computeStudentStreak(myRecords), [myRecords]);
  const todayRec = myRecords.find((r) => r.date === today);

  const myLeaves = useMemo(() => {
    if (!currentStudent) return [];
    return scoped.leaveRequests.filter((l) => l.studentId === currentStudent.id);
  }, [scoped.leaveRequests, currentStudent]);

  const latestInvoice = useMemo(() => {
    if (!currentStudent) return null;
    return scoped.invoices.find((i) => i.studentId === currentStudent.id) || null;
  }, [scoped.invoices, currentStudent]);

  const avgTestPct = useMemo(() => {
    if (!currentStudent) return null;
    const mine = scoped.testResults.filter((r) => r.studentId === currentStudent.id);
    if (mine.length === 0) return null;
    return Math.round((mine.reduce((s, r) => s + r.percentage, 0) / mine.length) * 10) / 10;
  }, [scoped.testResults, currentStudent]);

  const totalXp = useMemo(() => {
    if (!currentStudent) return 0;
    return scoped.pointsLedger
      .filter((p) => p.studentId === currentStudent.id)
      .reduce((s, p) => s + p.points, 0);
  }, [scoped.pointsLedger, currentStudent]);

  // 4-week rolling attendance percentage for Recharts
  const weeklyChart = useMemo(() => {
    const buckets: Array<{ label: string; ratePct: number; present: number; total: number }> = [];
    for (let w = 3; w >= 0; w--) {
      const end = addDaysISO(today, -w * 7);
      const start = addDaysISO(end, -6);
      const recs = myRecords.filter((r) => r.date >= start && r.date <= end);
      const sum = computeSummary(recs);
      buckets.push({
        label: `${formatShortDate(start)}`,
        ratePct: sum.ratePct,
        present: sum.present + sum.late,
        total: sum.total,
      });
    }
    return buckets;
  }, [myRecords, today]);

  const isLow = summary.total >= 5 && summary.ratePct < minPct;
  const ringRadius = 42;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (Math.min(100, summary.ratePct) / 100) * ringCirc;

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {formatDisplayDate(today)} · Roll #{currentStudent?.rollNo} · {studentClass?.name} ({studentClass?.section})
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white mt-1">
            {currentStudent?.name}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Parent / Guardian: {currentStudent?.parentName} · {currentStudent?.parentPhone}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/student/leave-requests"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            Request Leave
          </Link>
          <Link
            to="/student/attendance"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm shadow-emerald-600/20 transition-colors whitespace-nowrap"
          >
            <Calendar className="w-4 h-4" />
            View Calendar
          </Link>
        </div>
      </div>

      {/* Low attendance alert banner */}
      {isLow && (
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 sm:p-5 flex items-start gap-3.5">
          <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm">
            <p className="font-semibold text-rose-800 dark:text-rose-200">
              Attendance below {minPct}% academy requirement ({summary.ratePct}%)
            </p>
            <p className="text-rose-700/90 dark:text-rose-300/85 mt-0.5 leading-relaxed">
              You have {summary.absent} unexcused absence{summary.absent === 1 ? '' : 's'} in the past 30 days. Regular attendance is required for monthly assessments and certificates.
            </p>
          </div>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
        {/* Hero Attendance Gauge */}
        <div className="md:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 flex items-center gap-6">
          <div className="relative w-28 h-28 shrink-0">
            <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                strokeWidth="8"
                fill="none"
                className="stroke-slate-200 dark:stroke-slate-800"
              />
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                strokeWidth="8"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                className={isLow ? 'stroke-rose-500' : 'stroke-emerald-500'}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-xl font-bold tabular-nums text-slate-950 dark:text-white">
                {summary.ratePct}%
              </span>
              <span className="text-[10px] text-slate-500">30 days</span>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Personal Attendance
            </p>
            <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-xs tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                {summary.present} Present
              </span>
              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                {summary.absent} Absent
              </span>
              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                {summary.late} Late
              </span>
              <span className="text-sky-600 dark:text-sky-400 font-semibold">
                {summary.leave} Leave
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
              Minimum required: {minPct}% · {todayRec ? `Today: ${todayRec.status}` : 'Unmarked today'}
            </p>
          </div>
        </div>

        {/* Supporting KPI tiles */}
        <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            to="/student/weekly-tests"
            className="rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 bg-white dark:bg-[#0D1322] p-5 flex flex-col justify-between transition-colors"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">Average Marks</p>
            <div className="my-2">
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                {avgTestPct !== null ? `${avgTestPct}%` : '—'}
              </p>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5 font-medium">
                {scoped.testResults.filter((r) => r.studentId === currentStudent?.id).length} graded test(s)
              </p>
            </div>
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              View test trend →
            </span>
          </Link>

          <Link
            to="/student/achievements"
            className="rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 bg-white dark:bg-[#0D1322] p-5 flex flex-col justify-between transition-colors"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">Streak & Points</p>
            <div className="flex items-baseline gap-1.5 my-2">
              <Flame className="w-5 h-5 text-amber-500 self-center" />
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                {streak}d
              </span>
              <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                · {totalXp} XP
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {myLeaves.filter((l) => l.status === 'pending').length} pending leave request
            </p>
          </Link>

          <Link
            to="/student/invoices"
            className="rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 bg-white dark:bg-[#0D1322] p-5 flex flex-col justify-between transition-colors"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">Monthly Fee Status</p>
            <div className="my-2">
              <p className="text-lg font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                {latestInvoice ? formatPKR(latestInvoice.amountPKR) : '—'}
              </p>
              <p
                className={`text-xs font-semibold capitalize mt-0.5 ${
                  latestInvoice?.status === 'paid'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : latestInvoice?.status === 'partial'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {latestInvoice?.status || '—'}
              </p>
            </div>
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              Download PDF invoice →
            </span>
          </Link>
        </div>
      </div>

      {/* Chart + Recent Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Weekly Attendance Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Last 4 weeks vs {minPct}% academy policy line
              </p>
            </div>
            <Link
              to="/student/attendance"
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Full calendar →
            </Link>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChart} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [`${value}%`, 'Attendance']}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#1e293b',
                    borderRadius: 12,
                    fontSize: 12,
                    color: '#f8fafc',
                  }}
                />
                <ReferenceLine
                  y={minPct}
                  stroke="#f43f5e"
                  strokeDasharray="4 4"
                  label={{
                    value: `${minPct}% min`,
                    position: 'insideTopRight',
                    fill: '#f43f5e',
                    fontSize: 10,
                  }}
                />
                <Bar dataKey="ratePct" fill="#10b981" radius={[8, 8, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              Recent Attendance
            </h2>
            <Link
              to="/student/attendance"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              All <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {myRecords.slice(0, 7).map((rec) => (
              <li
                key={rec.id}
                className="px-6 py-3 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatDisplayDate(rec.date)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {rec.remark || `Marked by ${rec.markedByName}`}
                  </p>
                </div>
                <StatusText status={rec.status} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
