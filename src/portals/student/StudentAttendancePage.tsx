import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
} from 'lucide-react';
import type { AttendanceStatus } from '../../types/domain';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import {
  formatDisplayDate,
  formatMonthLabel,
  formatTimeShort,
  getCurrentMonthISO,
  getMonthCalendarCells,
  getTodayISO,
  isSundayISO,
  shiftMonthISO,
} from '../../lib/dateUtils';
import { computeSummary, STATUS_META } from '../../lib/attendanceStats';
import { downloadAttendancePDF, downloadCSV } from '../../lib/exporters';
import { EmptyState, StatusText } from '../../components/ui/Primitives';

export function StudentAttendancePage() {
  const { currentStudent, scoped } = useAcademy();
  const { toast } = useToast();
  const today = getTodayISO();

  const [monthISO, setMonthISO] = useState(getCurrentMonthISO());
  const [selectedDay, setSelectedDay] = useState<string>(today);
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');

  const studentClass = useMemo(
    () => scoped.classes.find((c) => c.id === currentStudent?.classId) || null,
    [scoped.classes, currentStudent]
  );

  const myRecords = useMemo(() => {
    if (!currentStudent) return [];
    return scoped.attendance.filter((r) => r.studentId === currentStudent.id);
  }, [scoped.attendance, currentStudent]);

  const recordByDate = useMemo(() => {
    const map = new Map<string, (typeof myRecords)[number]>();
    myRecords.forEach((r) => map.set(r.date, r));
    return map;
  }, [myRecords]);

  const monthRecords = useMemo(
    () =>
      myRecords
        .filter((r) => r.date.startsWith(monthISO))
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
    [myRecords, monthISO]
  );

  const monthSummary = useMemo(() => computeSummary(monthRecords), [monthRecords]);
  const cells = useMemo(() => getMonthCalendarCells(monthISO), [monthISO]);

  const filteredLog = useMemo(
    () =>
      statusFilter === 'all'
        ? monthRecords
        : monthRecords.filter((r) => r.status === statusFilter),
    [monthRecords, statusFilter]
  );

  const selectedRec = recordByDate.get(selectedDay);

  const handleExportCSV = () => {
    if (!currentStudent) return;
    downloadCSV(
      `attendance_${currentStudent.rollNo}_${monthISO}.csv`,
      ['Date', 'Status', 'Marked By', 'Updated At', 'Remark'],
      monthRecords.map((r) => [
        r.date,
        STATUS_META[r.status].label,
        r.markedByName,
        formatTimeShort(r.updatedAt),
        r.remark || '',
      ])
    );
    toast({ variant: 'success', title: 'CSV exported' });
  };

  const handleExportPDF = () => {
    if (!currentStudent || !scoped.academy) return;
    downloadAttendancePDF({
      academy: scoped.academy,
      title: `Student Attendance Report — ${formatMonthLabel(monthISO)}`,
      subtitle: `${currentStudent.name} · Roll #${currentStudent.rollNo} · ${studentClass?.name || ''} (${studentClass?.section || ''})`,
      summaryItems: [
        { label: 'Attendance Rate', value: `${monthSummary.ratePct}%` },
        { label: 'Present', value: String(monthSummary.present) },
        { label: 'Late', value: String(monthSummary.late) },
        { label: 'Leave', value: String(monthSummary.leave) },
        { label: 'Absent', value: String(monthSummary.absent) },
      ],
      headers: ['Date', 'Status', 'Marked By', 'Remark'],
      rows: monthRecords.map((r) => [
        formatDisplayDate(r.date),
        STATUS_META[r.status].label,
        r.markedByName,
        r.remark || '—',
      ]),
      filename: `attendance_${currentStudent.rollNo}_${monthISO}.pdf`,
    });
    toast({ variant: 'success', title: 'PDF attendance report downloaded' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Monthly Attendance Calendar
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Color-coded record synced live with your class teachers. Tap any date for details.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={monthRecords.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={monthRecords.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-40 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Download PDF
          </button>
        </div>
      </div>

      {/* Month Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
          <p className="text-xs text-slate-500">Rate</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-slate-950 dark:text-white">
            {monthSummary.total ? `${monthSummary.ratePct}%` : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
          <p className="text-xs text-slate-500">Present</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
            {monthSummary.present}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
          <p className="text-xs text-slate-500">Absent</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-rose-600 dark:text-rose-400">
            {monthSummary.absent}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
          <p className="text-xs text-slate-500">Late</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-amber-600 dark:text-amber-400">
            {monthSummary.late}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-slate-500">Leave</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-sky-600 dark:text-sky-400">
            {monthSummary.leave}
          </p>
        </div>
      </div>

      {/* Calendar + Day Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="text-base font-semibold text-slate-950 dark:text-white">
              {formatMonthLabel(monthISO)}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMonthISO((m) => shiftMonthISO(m, -1))}
                aria-label="Previous month"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMonthISO(getCurrentMonthISO());
                  setSelectedDay(today);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setMonthISO((m) => shiftMonthISO(m, 1))}
                aria-label="Next month"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-medium text-slate-500 mb-2">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {cells.map((iso, i) => {
              if (!iso) return <div key={`b_${i}`} className="h-14 sm:h-[68px]" />;
              const rec = recordByDate.get(iso);
              const isSun = isSundayISO(iso);
              const isSelected = iso === selectedDay;
              const isToday = iso === today;
              const dayNum = Number(iso.slice(8, 10));

              const tone = rec
                ? STATUS_META[rec.status].calendarClass
                : isSun
                ? 'bg-slate-100/70 dark:bg-slate-900/40 border-transparent text-slate-400 dark:text-slate-600'
                : 'border-slate-200/80 dark:border-slate-800/80 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700';

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedDay(iso)}
                  className={`h-14 sm:h-[68px] rounded-xl border p-1.5 sm:p-2 flex flex-col justify-between text-left transition-all ${tone} ${
                    isSelected
                      ? 'ring-2 ring-emerald-500 ring-offset-1 ring-offset-white dark:ring-offset-[#0D1322]'
                      : isToday
                      ? 'ring-1 ring-slate-400 dark:ring-slate-500'
                      : ''
                  }`}
                >
                  <span className="font-mono text-[11px] font-semibold tabular-nums">
                    {dayNum}
                  </span>
                  {rec ? (
                    <span className="text-[10px] sm:text-[11px] font-semibold leading-none truncate">
                      <span className="sm:hidden">{STATUS_META[rec.status].short}</span>
                      <span className="hidden sm:inline">{STATUS_META[rec.status].label}</span>
                    </span>
                  ) : isSun ? (
                    <span className="text-[10px] opacity-60">Off</span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
            {(['present', 'absent', 'late', 'leave'] as AttendanceStatus[]).map((st) => (
              <span key={st} className="inline-flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-xs ${STATUS_META[st].dotClass}`} />
                {STATUS_META[st].label}
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 dark:bg-slate-700" />
              Sunday / Off
            </span>
          </div>
        </section>

        {/* Day Inspector */}
        <aside className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Calendar className="w-3.5 h-3.5 text-emerald-500" />
            <span>Selected Date Details</span>
          </div>
          <h3 className="text-lg font-semibold text-slate-950 dark:text-white tabular-nums">
            {formatDisplayDate(selectedDay)}
          </h3>

          {selectedRec ? (
            <dl className="space-y-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Attendance Status</dt>
                <dd className="mt-1">
                  <StatusText status={selectedRec.status} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Marked By</dt>
                <dd className="mt-0.5 text-slate-800 dark:text-slate-200 font-medium">
                  {selectedRec.markedByName}
                  {selectedRec.overriddenByAdmin ? ' (Admin correction)' : ''}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Updated Time</dt>
                <dd className="mt-0.5 font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                  {formatTimeShort(selectedRec.updatedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Teacher Remark</dt>
                <dd className="mt-0.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {selectedRec.remark || 'No remark attached.'}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800 leading-relaxed">
              {selectedDay > today
                ? 'Future date — attendance has not been recorded yet.'
                : isSundayISO(selectedDay)
                ? 'Weekly academy off-day (Sunday).'
                : 'No attendance record logged for this date.'}
            </p>
          )}
        </aside>
      </div>

      {/* Detailed Month Log */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
            Chronological Log — {formatMonthLabel(monthISO)}
          </h2>
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1 overflow-x-auto no-scrollbar">
            {(['all', 'present', 'absent', 'late', 'leave'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setStatusFilter(f)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  statusFilter === f
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {filteredLog.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Calendar className="w-5 h-5" />}
              title="No records for this selection"
              description="Try switching months (e.g. previous month has seeded history) or select All statuses."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Marked By</th>
                  <th className="py-3 px-6">Remark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredLog.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/25 transition-colors"
                  >
                    <td className="py-3 px-6 font-medium text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                      {formatDisplayDate(r.date)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusText status={r.status} />
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {r.markedByName}
                    </td>
                    <td className="py-3 px-6 text-slate-500 dark:text-slate-400">
                      {r.remark || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
