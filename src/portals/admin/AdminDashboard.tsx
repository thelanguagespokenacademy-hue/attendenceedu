import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck2,
  GraduationCap,
  MessageCircle,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { useToast } from '../../context/ToastContext';
import {
  formatDisplayDate,
  formatPKR,
  formatRelativeTime,
  getTodayISO,
} from '../../lib/dateUtils';
import {
  buildClassAttendanceRows,
  buildDailyTrend,
  computeSummary,
} from '../../lib/attendanceStats';

export function AdminDashboard() {
  const { scoped, currentUser, authProvider, seedCloudAcademyData } = useAcademy();
  const { toast } = useToast();
  const [seedingCloud, setSeedingCloud] = React.useState(false);
  const today = getTodayISO();
  const minPct = scoped.academy?.minAttendancePct || 75;

  const activeStudents = useMemo(
    () => scoped.students.filter((s) => s.status === 'active'),
    [scoped.students]
  );

  const activeTeachers = useMemo(
    () => scoped.teachers.filter((t) => t.status === 'active'),
    [scoped.teachers]
  );

  const todayRecs = useMemo(
    () => scoped.attendance.filter((r) => r.date === today),
    [scoped.attendance, today]
  );
  const todaySummary = useMemo(() => computeSummary(todayRecs), [todayRecs]);

  const classRows = useMemo(
    () =>
      buildClassAttendanceRows(
        scoped.classes,
        scoped.students,
        scoped.attendance,
        today,
        30
      ),
    [scoped.classes, scoped.students, scoped.attendance, today]
  );

  const trendData = useMemo(
    () => buildDailyTrend(scoped.attendance, today, 16),
    [scoped.attendance, today]
  );

  const queuedAlerts = useMemo(
    () => scoped.absentAlerts.filter((a) => a.status === 'queued'),
    [scoped.absentAlerts]
  );

  const pendingFeesPKR = useMemo(
    () =>
      scoped.invoices.reduce(
        (sum, inv) => sum + Math.max(0, inv.amountPKR - inv.paidPKR),
        0
      ),
    [scoped.invoices]
  );

  const unpaidInvoiceCount = useMemo(
    () => scoped.invoices.filter((i) => i.status !== 'paid').length,
    [scoped.invoices]
  );

  const markedClasses = classRows.filter(
    (c) => c.totalStudents > 0 && c.markedToday >= c.totalStudents
  ).length;

  const teachersCheckedIn = useMemo(
    () =>
      scoped.teacherAttendance.filter(
        (r) => r.date === today && (r.status === 'present' || r.status === 'late')
      ).length,
    [scoped.teacherAttendance, today]
  );

  const pendingStudentApps = useMemo(
    () =>
      scoped.registrationRequests.filter(
        (r) => r.type === 'student' && r.status === 'pending'
      ).length,
    [scoped.registrationRequests]
  );

  const pendingTeacherApps = useMemo(
    () =>
      scoped.registrationRequests.filter(
        (r) => r.type === 'teacher' && r.status === 'pending'
      ).length,
    [scoped.registrationRequests]
  );

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {formatDisplayDate(today)} · {scoped.academy?.name} ·{' '}
            <span className="font-urdu text-[13px]" dir="rtl">
              {scoped.academy?.urduName}
            </span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white mt-1">
            Academy Control Desk
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Signed in as {currentUser?.name} ·{' '}
            {authProvider === 'firebase' ? (
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                Firebase Firestore Live
              </span>
            ) : (
              <span>Local Sandbox</span>
            )}{' '}
            ·{' '}
            <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
              {scoped.academy?.id}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {queuedAlerts.length > 0 && (
            <Link
              to="/admin/attendance?tab=alerts"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {queuedAlerts.length} Absent Alert{queuedAlerts.length > 1 ? 's' : ''} Queued
            </Link>
          )}
          <Link
            to="/admin/students"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <GraduationCap className="w-3.5 h-3.5 text-indigo-500" />
            Add / Approve Students
          </Link>
          <Link
            to="/admin/teachers"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5 text-indigo-500" />
            Add / Approve Teachers
          </Link>
          <Link
            to="/admin/attendance"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm shadow-indigo-600/25 transition-colors whitespace-nowrap"
          >
            <CalendarCheck2 className="w-4 h-4" />
            Attendance Reports
          </Link>
        </div>
      </div>

      {/* Fresh Cloud Academy Starter Action */}
      {authProvider === 'firebase' && scoped.classes.length === 0 && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs space-y-0.5">
            <p className="font-semibold text-slate-950 dark:text-white">
              Your Firestore database is connected and ready
            </p>
            <p className="text-slate-600 dark:text-slate-400">
              Initialize sample Pakistani classes (9th & 10th Science), Physics/Maths subjects, 1 faculty profile, and starter students into Firestore, or add records manually.
            </p>
          </div>
          <button
            type="button"
            disabled={seedingCloud}
            onClick={async () => {
              setSeedingCloud(true);
              const res = await seedCloudAcademyData();
              setSeedingCloud(false);
              if (res.ok) {
                toast({
                  variant: 'success',
                  title: 'Sample academy saved to Firestore',
                  description: 'Starter classes, subjects, teacher, and students are now live in Cloud Firestore.',
                });
              } else {
                toast({
                  variant: 'error',
                  title: 'Could not initialize sample data',
                  description: res.error,
                });
              }
            }}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {seedingCloud ? 'Writing to Firestore…' : 'Load Sample Academy to Firestore'}
          </button>
        </div>
      )}

      {/* Pending Admissions & Faculty Approvals Strip */}
      {(pendingStudentApps > 0 || pendingTeacherApps > 0) && (
        <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/[0.06] dark:bg-indigo-500/[0.08] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <UserCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <p className="text-slate-800 dark:text-slate-200">
              <strong className="font-semibold text-slate-950 dark:text-white">
                Pending Account Approvals:
              </strong>{' '}
              <span className="tabular-nums">
                {pendingStudentApps} student admission{pendingStudentApps === 1 ? '' : 's'}
              </span>{' '}
              ·{' '}
              <span className="tabular-nums">
                {pendingTeacherApps} teacher application{pendingTeacherApps === 1 ? '' : 's'}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            {pendingStudentApps > 0 && (
              <Link
                to="/admin/students"
                className="text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
              >
                Review students ({pendingStudentApps}) →
              </Link>
            )}
            {pendingTeacherApps > 0 && (
              <Link
                to="/admin/teachers"
                className="text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
              >
                Review teachers ({pendingTeacherApps}) →
              </Link>
            )}
          </div>
        </div>
      )}

      {/* 4 Primary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/admin/students"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 hover:border-indigo-500/40 transition-colors block"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Students</p>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums mt-2 text-slate-950 dark:text-white">
            {activeStudents.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Across {scoped.classes.length} active class{scoped.classes.length === 1 ? '' : 'es'}
            {pendingStudentApps > 0 ? ` · ${pendingStudentApps} pending` : ''}
          </p>
        </Link>

        <Link
          to="/admin/teachers"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 hover:border-indigo-500/40 transition-colors block"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Teachers</p>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums mt-2 text-slate-950 dark:text-white">
            {activeTeachers.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {teachersCheckedIn}/{activeTeachers.length} checked in today
            {pendingTeacherApps > 0 ? ` · ${pendingTeacherApps} pending` : ''}
          </p>
        </Link>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Today’s Attendance</p>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums mt-2 text-indigo-600 dark:text-indigo-400">
            {todaySummary.total > 0 ? `${todaySummary.ratePct}%` : '—'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {markedClasses}/{scoped.classes.length} registers · {todaySummary.absent} absent
          </p>
        </div>

        <Link
          to="/admin/invoices"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 hover:border-indigo-500/40 transition-colors block"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Pending Fees</p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums mt-2 text-slate-950 dark:text-white truncate">
            {formatPKR(pendingFeesPKR)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {unpaidInvoiceCount} pending invoice{unpaidInvoiceCount === 1 ? '' : 's'} · View challans →
          </p>
        </Link>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Attendance Trend (Last 14 Working Days)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Daily percentage of present + late students across all classes
              </p>
            </div>
            <Link
              to="/admin/attendance?tab=matrix"
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
            >
              Monthly matrix →
            </Link>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="indigoTrend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148,163,184,0.15)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[40, 100]}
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
                <ReferenceLine y={minPct} stroke="#f43f5e" strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="ratePct"
                  stroke="#6366f1"
                  strokeWidth={2.2}
                  fill="url(#indigoTrend)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6">
          <div className="mb-5">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              Class-Wise 30-Day Rate
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Average attendance vs {minPct}% academy benchmark
            </p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={classRows.map((c) => ({
                  name: c.name.replace('Computer Science', 'CS'),
                  rate: c.monthRatePct,
                }))}
                margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148,163,184,0.15)"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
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
                  formatter={(value) => [`${value}%`, '30-Day Avg']}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#1e293b',
                    borderRadius: 12,
                    fontSize: 12,
                    color: '#f8fafc',
                  }}
                />
                <ReferenceLine y={minPct} stroke="#f43f5e" strokeDasharray="4 4" />
                <Bar dataKey="rate" fill="#818cf8" radius={[8, 8, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Today's Class Roll Call Status + Recent Activity Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              Today’s Class Roll-Call Status
            </h2>
            <Link
              to="/admin/attendance"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Full register <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Class</th>
                  <th className="py-3 px-3 text-right">Marked</th>
                  <th className="py-3 px-3 text-right">P / Lt</th>
                  <th className="py-3 px-3 text-right">Absent</th>
                  <th className="py-3 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {classRows.map((row) => {
                  const done = row.markedToday >= row.totalStudents && row.totalStudents > 0;
                  return (
                    <tr
                      key={row.classId}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/25 transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {row.name}
                        </p>
                        <p className="text-[11px] text-slate-500">Section {row.section}</p>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.markedToday}/{row.totalStudents}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {row.presentToday + row.lateToday}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400 font-semibold">
                        {row.absentToday}
                      </td>
                      <td className="py-3.5 px-6 text-right font-semibold whitespace-nowrap">
                        <span
                          className={
                            done
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }
                        >
                          {done ? `${row.todayRatePct}% · Done` : 'Pending'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-indigo-500" />
              Recent Activity
            </h2>
            <Link
              to="/admin/activity-log"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Audit log
            </Link>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {scoped.activityLogs.slice(0, 6).map((log) => (
              <li key={log.id} className="px-6 py-3 text-xs space-y-0.5">
                <p className="text-slate-800 dark:text-slate-200 leading-snug">
                  <strong className="font-semibold text-slate-950 dark:text-white">
                    {log.actorName}
                  </strong>{' '}
                  {log.action.charAt(0).toLowerCase() + log.action.slice(1)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {log.targetLabel} · {formatRelativeTime(log.timestamp)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
