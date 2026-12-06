import React, { useMemo, useState } from 'react';
import { BarChart3, Download, Trophy } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAcademy } from '../../context/AcademyContext';
import { formatDisplayDate } from '../../lib/dateUtils';
import { downloadAttendancePDF, downloadCSV } from '../../lib/exporters';
import { EmptyState } from '../../components/ui/Primitives';

export function AdminResultsPage() {
  const { scoped } = useAcademy();
  const [classFilter, setClassFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'daily' | 'weekly' | 'monthly' | 'final'>('all');

  const classAverages = useMemo(() => {
    return scoped.classes.map((c) => {
      const results = scoped.testResults.filter((r) => r.classId === c.id);
      const avg = results.length
        ? Math.round((results.reduce((s, r) => s + r.percentage, 0) / results.length) * 10) / 10
        : 0;
      return {
        name: c.name.replace('Computer Science', 'CS'),
        avgPct: avg,
        count: results.length,
      };
    });
  }, [scoped.classes, scoped.testResults]);

  const topPerformers = useMemo(() => {
    return scoped.students
      .filter((s) => s.status === 'active' && (classFilter === 'all' || s.classId === classFilter))
      .map((s) => {
        const res = scoped.testResults.filter((r) => r.studentId === s.id);
        const avg = res.length
          ? Math.round((res.reduce((acc, r) => acc + r.percentage, 0) / res.length) * 10) / 10
          : 0;
        const cls = scoped.classes.find((c) => c.id === s.classId);
        return { student: s, cls, avgPct: avg, testsCount: res.length };
      })
      .filter((x) => x.testsCount > 0)
      .sort((a, b) => b.avgPct - a.avgPct)
      .slice(0, 8);
  }, [scoped.students, scoped.testResults, scoped.classes, classFilter]);

  const filteredResults = useMemo(() => {
    return scoped.testResults
      .filter((r) => {
        if (classFilter !== 'all' && r.classId !== classFilter) return false;
        const test = scoped.tests.find((t) => t.id === r.testId);
        if (typeFilter !== 'all' && test?.type !== typeFilter) return false;
        return true;
      })
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }, [scoped.testResults, scoped.tests, classFilter, typeFilter]);

  const handleExportPDF = () => {
    if (!scoped.academy) return;
    downloadAttendancePDF({
      academy: scoped.academy,
      title: 'Consolidated Academic Results Report',
      subtitle: `${classFilter === 'all' ? 'All Classes' : scoped.classes.find((c) => c.id === classFilter)?.name} · ${filteredResults.length} entries`,
      summaryItems: [
        { label: 'Total Results', value: String(filteredResults.length) },
        { label: 'Top Student', value: topPerformers[0]?.student.name || '—' },
        { label: 'Top Average', value: topPerformers[0] ? `${topPerformers[0].avgPct}%` : '—' },
      ],
      headers: ['Student', 'Roll No', 'Test', 'Marks', '%', 'Grade'],
      rows: filteredResults.map((r) => {
        const stu = scoped.students.find((s) => s.id === r.studentId);
        const tst = scoped.tests.find((t) => t.id === r.testId);
        return [
          stu?.name || r.studentId,
          stu?.rollNo || '—',
          tst?.title || r.testId,
          `${r.obtainedMarks}/${r.totalMarks}`,
          `${r.percentage}%`,
          r.grade,
        ];
      }),
      filename: 'EduLink_Results_Overview',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Academic Results Overview
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Monitor class-wise averages, top performers, and daily, weekly, and monthly exam scorecards.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCSV(
                'EduLink_Test_Results',
                ['Student', 'Roll No', 'Test', 'Subject', 'Obtained', 'Total', 'Percentage', 'Grade'],
                filteredResults.map((r) => {
                  const stu = scoped.students.find((s) => s.id === r.studentId);
                  const tst = scoped.tests.find((t) => t.id === r.testId);
                  const sub = scoped.subjects.find((s) => s.id === r.subjectId);
                  return [
                    stu?.name,
                    stu?.rollNo,
                    tst?.title,
                    sub?.name,
                    r.obtainedMarks,
                    r.totalMarks,
                    r.percentage,
                    r.grade,
                  ];
                })
              )
            }
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="h-9 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> Export PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white mb-4">
            Class-Wise Average Score (%)
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classAverages} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v) => [`${v}%`, 'Class Avg']}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: 12, fontSize: 12, color: '#f8fafc' }}
                />
                <Bar dataKey="avgPct" fill="#6366f1" radius={[8, 8, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2 mb-3">
            <Trophy className="w-4 h-4 text-amber-500" />
            Top Performers
          </h2>
          {topPerformers.length === 0 ? (
            <p className="text-xs text-slate-500 py-6">No graded test results recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {topPerformers.map((item, idx) => (
                <li key={item.student.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono font-bold text-slate-400 w-5">#{idx + 1}</span>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">
                        {item.student.name}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {item.student.rollNo} · {item.cls?.name} · {item.testsCount} test(s)
                      </p>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {item.avgPct}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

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
        {(['all', 'daily', 'weekly', 'monthly', 'final'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`px-3 py-1.5 rounded-xl border capitalize font-medium ${
              typeFilter === t
                ? 'bg-indigo-600 border-indigo-500 text-white'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] text-slate-600 dark:text-slate-300'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {filteredResults.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="w-5 h-5" />}
          title="No graded tests matching filter"
          description="Teachers can enter daily, weekly, and exam marks from the Teacher Portal."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Student</th>
                  <th className="py-3 px-4">Test & Subject</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Score</th>
                  <th className="py-3 px-5 text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredResults.map((r) => {
                  const stu = scoped.students.find((s) => s.id === r.studentId);
                  const tst = scoped.tests.find((t) => t.id === r.testId);
                  const sub = scoped.subjects.find((s) => s.id === r.subjectId);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/25">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {stu?.name || r.studentId}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500">{stu?.rollNo}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900 dark:text-white">{tst?.title}</p>
                        <p className="text-[11px] text-slate-500 capitalize">
                          {sub?.name} · {tst?.type} test
                        </p>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums">
                        {tst?.date ? formatDisplayDate(tst.date) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">
                        {r.obtainedMarks}/{r.totalMarks} ({r.percentage}%)
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {r.grade}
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
