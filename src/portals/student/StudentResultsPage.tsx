import React, { useMemo, useState } from 'react';
import { ClipboardList, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAcademy } from '../../context/AcademyContext';
import { formatDisplayDate, formatShortDate } from '../../lib/dateUtils';
import { EmptyState } from '../../components/ui/Primitives';

/* ─────────────────── 1. DAILY CLASS RESULTS ─────────────────── */

export function StudentDailyResultsPage() {
  const { currentStudent, scoped } = useAcademy();
  const [subjectFilter, setSubjectFilter] = useState('all');

  const dailyResults = useMemo(() => {
    if (!currentStudent) return [];
    return scoped.testResults
      .filter((r) => r.studentId === currentStudent.id)
      .map((r) => ({
        result: r,
        test: scoped.tests.find((t) => t.id === r.testId),
        subject: scoped.subjects.find((s) => s.id === r.subjectId),
      }))
      .filter((row) => row.test?.type === 'daily')
      .filter((row) => (subjectFilter === 'all' ? true : row.result.subjectId === subjectFilter))
      .sort((a, b) => ((a.test?.date || '') < (b.test?.date || '') ? 1 : -1));
  }, [currentStudent, scoped.testResults, scoped.tests, scoped.subjects, subjectFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Daily Class Results & Remarks
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Daily class quizzes, oral checks, and personal feedback notes entered by your subject teachers.
          </p>
        </div>

        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] text-xs font-medium outline-none"
        >
          <option value="all">All Subjects</option>
          {scoped.subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {dailyResults.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="w-5 h-5" />}
          title="No daily quiz scores yet"
          description="Daily classwork checks and teacher remarks will appear here as soon as your teacher records them."
        />
      ) : (
        <div className="space-y-3">
          {dailyResults.map(({ result, test, subject }) => {
            const gradeTone =
              result.grade === 'A+' || result.grade === 'A'
                ? 'text-emerald-600 dark:text-emerald-400'
                : result.grade === 'F'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-cyan-600 dark:text-cyan-400';

            return (
              <article
                key={result.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {subject?.name || 'Subject'} · {test ? formatDisplayDate(test.date) : ''}
                  </p>
                  <h2 className="text-sm font-bold text-slate-950 dark:text-white mt-0.5">
                    {test?.title || 'Daily Assessment'}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {result.remarks
                      ? `Teacher Remark: “${result.remarks}”`
                      : `Graded by ${result.enteredByName}`}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums">
                  <div className="text-right">
                    <p className="text-base font-bold text-slate-950 dark:text-white">
                      {result.obtainedMarks}/{result.totalMarks}
                    </p>
                    <p className="text-xs text-slate-500">{result.percentage}%</p>
                  </div>
                  <span className={`text-lg font-bold ${gradeTone}`}>{result.grade}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ─────────────────── 2. WEEKLY / MONTHLY TEST REPORTS & GRAPH ─────────────────── */

export function StudentWeeklyTestsPage() {
  const { currentStudent, scoped } = useAcademy();
  const [typeFilter, setTypeFilter] = useState<'all' | 'weekly' | 'monthly' | 'final'>('all');

  const testRows = useMemo(() => {
    if (!currentStudent) return [];
    return scoped.testResults
      .filter((r) => r.studentId === currentStudent.id)
      .map((r) => ({
        result: r,
        test: scoped.tests.find((t) => t.id === r.testId),
        subject: scoped.subjects.find((s) => s.id === r.subjectId),
      }))
      .filter((row) => row.test && row.test.type !== 'daily')
      .filter((row) => (typeFilter === 'all' ? true : row.test?.type === typeFilter))
      .sort((a, b) => ((a.test?.date || '') < (b.test?.date || '') ? -1 : 1));
  }, [currentStudent, scoped.testResults, scoped.tests, scoped.subjects, typeFilter]);

  const chartData = useMemo(
    () =>
      testRows.map(({ result, test, subject }) => ({
        label: test ? formatShortDate(test.date) : 'Test',
        title: `${subject?.name || ''} — ${test?.title || ''}`,
        percentage: result.percentage,
      })),
    [testRows]
  );

  const avgPct = useMemo(() => {
    if (testRows.length === 0) return 0;
    return (
      Math.round(
        (testRows.reduce((s, r) => s + r.result.percentage, 0) / testRows.length) * 10
      ) / 10
    );
  }, [testRows]);

  const bestScore = useMemo(() => {
    if (testRows.length === 0) return null;
    return testRows.reduce((best, cur) =>
      cur.result.percentage > best.result.percentage ? cur : best
    );
  }, [testRows]);

  const subjectAverages = useMemo(() => {
    const map = new Map<string, { name: string; totalPct: number; count: number }>();
    testRows.forEach(({ result, subject }) => {
      const key = result.subjectId;
      const prev = map.get(key) || { name: subject?.name || 'Subject', totalPct: 0, count: 0 };
      prev.totalPct += result.percentage;
      prev.count += 1;
      map.set(key, prev);
    });
    return Array.from(map.values()).map((s) => ({
      name: s.name,
      avg: Math.round((s.totalPct / s.count) * 10) / 10,
      count: s.count,
    }));
  }, [testRows]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Weekly & Monthly Test Reports
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Track your multi-week test marks trend, subject averages, and grade progression.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-200/60 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1 text-xs">
          {(['all', 'weekly', 'monthly', 'final'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 rounded-lg font-medium capitalize ${
                typeFilter === t
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <p className="text-xs text-slate-500">Tests Evaluated</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-slate-950 dark:text-white">
            {testRows.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <p className="text-xs text-slate-500">Overall Average</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
            {testRows.length ? `${avgPct}%` : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <p className="text-xs text-slate-500">Highest Score</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-cyan-700 dark:text-cyan-400">
            {bestScore ? `${bestScore.result.percentage}% (${bestScore.subject?.code || ''})` : '—'}
          </p>
        </div>
      </div>

      {testRows.length === 0 ? (
        <EmptyState
          icon={<TrendingUp className="w-5 h-5" />}
          title="No weekly or exam scores yet"
          description="Once your teachers publish weekly or monthly test marks, your marks-trend graph will render here."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6">
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white mb-4">
                Marks Trend Over Time (%)
              </h2>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="studentMarksFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      formatter={(val) => [`${val}%`, 'Score']}
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.title || ''}
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#1e293b',
                        borderRadius: 12,
                        fontSize: 12,
                        color: '#f8fafc',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="percentage"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      fill="url(#studentMarksFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-3">
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Subject-Wise Averages
              </h2>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {subjectAverages.map((sub) => (
                  <li key={sub.name} className="py-2.5 flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">{sub.name}</p>
                      <p className="text-[11px] text-slate-500">{sub.count} test(s)</p>
                    </div>
                    <span className="font-mono text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {sub.avg}%
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Scorecards Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 px-5">Assessment</th>
                    <th className="py-3.5 px-4">Subject</th>
                    <th className="py-3.5 px-4">Type</th>
                    <th className="py-3.5 px-4 text-right">Marks</th>
                    <th className="py-3.5 px-4 text-right">%</th>
                    <th className="py-3.5 px-5 text-center">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {[...testRows].reverse().map(({ result, test, subject }) => (
                    <tr
                      key={result.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-sm text-slate-900 dark:text-white">
                          {test?.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {test ? formatDisplayDate(test.date) : ''}
                          {result.remarks ? ` · “${result.remarks}”` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                        {subject?.name}
                      </td>
                      <td className="py-3.5 px-4 uppercase font-mono text-[11px] text-slate-500">
                        {test?.type}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">
                        {result.obtainedMarks}/{result.totalMarks}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        {result.percentage}%
                      </td>
                      <td className="py-3.5 px-5 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {result.grade}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
