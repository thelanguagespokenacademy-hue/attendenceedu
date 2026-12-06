import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  MessageCircle,
  Search,
} from 'lucide-react';
import type { AbsentAlert, AttendanceStatus } from '../../types/domain';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import {
  addDaysISO,
  formatDisplayDate,
  formatMonthLabel,
  formatRelativeTime,
  getCurrentMonthISO,
  getDaysInMonthISO,
  getTodayISO,
  isSundayISO,
  shiftMonthISO,
} from '../../lib/dateUtils';
import { computeSummary, STATUS_META } from '../../lib/attendanceStats';
import { downloadAttendancePDF, downloadCSV } from '../../lib/exporters';
import { buildLowAttendanceMessage, buildWhatsAppLink } from '../../lib/whatsapp';
import { EmptyState } from '../../components/ui/Primitives';
import { WhatsAppAlertModal } from '../../components/WhatsAppAlertModal';

type ReportTab = 'daily' | 'matrix' | 'teachers' | 'alerts' | 'low';

export function AdminAttendancePage() {
  const {
    scoped,
    updateSingleAttendance,
    saveTeacherAttendance,
    recordAdHocAbsentAlert,
  } = useAcademy();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const today = getTodayISO();
  const minPct = scoped.academy?.minAttendancePct || 75;

  const initialTab = (searchParams.get('tab') as ReportTab) || 'daily';
  const [activeTab, setActiveTab] = useState<ReportTab>(
    ['daily', 'matrix', 'teachers', 'alerts', 'low'].includes(initialTab)
      ? initialTab
      : 'daily'
  );

  // Shared Filters
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [monthISO, setMonthISO] = useState<string>(getCurrentMonthISO());
  const [classFilter, setClassFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unmarked' | AttendanceStatus>('all');
  const [search, setSearch] = useState('');

  // WhatsApp bulk modal
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [modalAlerts, setModalAlerts] = useState<AbsentAlert[]>([]);

  const switchTab = (tab: ReportTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'daily' ? {} : { tab });
  };

  /* ── Daily Register Computed Data ── */
  const dailyRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const recMap = new Map<string, (typeof scoped.attendance)[number]>();
    scoped.attendance
      .filter((r) => r.date === selectedDate)
      .forEach((r) => recMap.set(r.studentId, r));

    return scoped.students
      .filter((s) => s.status === 'active')
      .filter((s) => (classFilter === 'all' ? true : s.classId === classFilter))
      .map((s) => ({
        student: s,
        cls: scoped.classes.find((c) => c.id === s.classId)!,
        record: recMap.get(s.id) || null,
      }))
      .filter((row) => {
        const st = row.record?.status;
        if (statusFilter === 'unmarked' && st) return false;
        if (statusFilter !== 'all' && statusFilter !== 'unmarked' && st !== statusFilter)
          return false;
        if (!q) return true;
        return (
          row.student.name.toLowerCase().includes(q) ||
          row.student.rollNo.toLowerCase().includes(q) ||
          row.student.parentName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.student.rollNo.localeCompare(b.student.rollNo));
  }, [scoped.students, scoped.classes, scoped.attendance, selectedDate, classFilter, statusFilter, search]);

  const dailySummary = useMemo(() => {
    const recs = scoped.attendance.filter(
      (r) =>
        r.date === selectedDate &&
        (classFilter === 'all' ? true : r.classId === classFilter)
    );
    return computeSummary(recs);
  }, [scoped.attendance, selectedDate, classFilter]);

  /* ── Monthly Matrix Computed Data ── */
  const monthDays = useMemo(() => getDaysInMonthISO(monthISO), [monthISO]);

  const matrixStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoped.students
      .filter((s) => s.status === 'active')
      .filter((s) => (classFilter === 'all' ? true : s.classId === classFilter))
      .filter((s) =>
        q ? s.name.toLowerCase().includes(q) || s.rollNo.toLowerCase().includes(q) : true
      )
      .sort((a, b) => a.rollNo.localeCompare(b.rollNo));
  }, [scoped.students, classFilter, search]);

  const matrixLookup = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    scoped.attendance
      .filter((r) => r.date.startsWith(monthISO))
      .forEach((r) => map.set(`${r.studentId}_${r.date}`, r.status));
    return map;
  }, [scoped.attendance, monthISO]);

  /* ── Low Attendance Computed Data ── */
  const lowAttendanceRows = useMemo(() => {
    const start = addDaysISO(today, -30);
    return scoped.students
      .filter((s) => s.status === 'active')
      .filter((s) => (classFilter === 'all' ? true : s.classId === classFilter))
      .map((s) => {
        const recs = scoped.attendance.filter((r) => r.studentId === s.id && r.date >= start);
        const cls = scoped.classes.find((c) => c.id === s.classId)!;
        return { student: s, cls, summary: computeSummary(recs) };
      })
      .filter((r) => r.summary.total >= 5 && r.summary.ratePct < minPct)
      .sort((a, b) => a.summary.ratePct - b.summary.ratePct);
  }, [scoped.students, scoped.classes, scoped.attendance, classFilter, today, minPct]);

  /* ── Handlers ── */
  const handleAdminOverride = (
    studentId: string,
    classId: string,
    status: AttendanceStatus,
    studentName: string
  ) => {
    const res = updateSingleAttendance(studentId, classId, selectedDate, status);
    if (!res.ok) {
      toast({ variant: 'error', title: 'Update failed', description: res.error });
      return;
    }
    toast({
      variant: 'success',
      title: 'Attendance updated',
      description: `${studentName} marked ${STATUS_META[status].label} for ${selectedDate}. Logged in audit trail.`,
    });
  };

  const handleOpenDailyAbsentAlerts = () => {
    const dateAlerts = scoped.absentAlerts.filter(
      (a) =>
        a.date === selectedDate &&
        (classFilter === 'all' ? true : a.classId === classFilter)
    );
    if (dateAlerts.length === 0) {
      toast({ variant: 'info', title: 'No absent alerts for this date' });
      return;
    }
    setModalAlerts(dateAlerts);
    setAlertModalOpen(true);
  };

  const handleExportDailyCSV = () => {
    downloadCSV(
      `edulink_daily_attendance_${selectedDate}.csv`,
      ['Roll No', 'Student', 'Class', 'Parent', 'Phone', 'Status', 'Marked By', 'Remark'],
      dailyRows.map((r) => [
        r.student.rollNo,
        r.student.name,
        `${r.cls?.name || ''} (${r.cls?.section || ''})`,
        r.student.parentName,
        r.student.parentPhone,
        r.record ? STATUS_META[r.record.status].label : 'Unmarked',
        r.record?.markedByName || '—',
        r.record?.remark || '',
      ])
    );
    toast({ variant: 'success', title: 'Daily register exported (CSV)' });
  };

  const handleExportDailyPDF = () => {
    if (!scoped.academy) return;
    const clsName =
      classFilter === 'all'
        ? 'All Classes'
        : scoped.classes.find((c) => c.id === classFilter)?.name || 'Class';
    downloadAttendancePDF({
      academy: scoped.academy,
      title: `Daily Attendance Report — ${formatDisplayDate(selectedDate)}`,
      subtitle: `Scope: ${clsName} · ${dailyRows.length} student records`,
      summaryItems: [
        { label: 'Attendance Rate', value: dailySummary.total ? `${dailySummary.ratePct}%` : '—' },
        { label: 'Present', value: String(dailySummary.present) },
        { label: 'Late', value: String(dailySummary.late) },
        { label: 'Leave', value: String(dailySummary.leave) },
        { label: 'Absent', value: String(dailySummary.absent) },
      ],
      headers: ['Roll No', 'Student', 'Class', 'Parent Phone', 'Status', 'Remark'],
      rows: dailyRows.map((r) => [
        r.student.rollNo,
        r.student.name,
        `${r.cls?.name || ''} (${r.cls?.section || ''})`,
        r.student.parentPhone,
        r.record ? STATUS_META[r.record.status].label : 'Unmarked',
        r.record?.remark || '—',
      ]),
      filename: `edulink_daily_attendance_${selectedDate}.pdf`,
    });
    toast({ variant: 'success', title: 'Branded PDF report downloaded' });
  };

  const handleExportMatrixCSV = () => {
    const headers = [
      'Roll No',
      'Student',
      'Class',
      ...monthDays.map((d) => d.slice(8, 10)),
      'P',
      'Lt',
      'L',
      'A',
      'Rate %',
    ];
    const rows = matrixStudents.map((stu) => {
      const cls = scoped.classes.find((c) => c.id === stu.classId);
      let p = 0;
      let lt = 0;
      let lv = 0;
      let a = 0;
      const cells = monthDays.map((d) => {
        const st = matrixLookup.get(`${stu.id}_${d}`);
        if (!st) return isSundayISO(d) ? 'OFF' : '-';
        if (st === 'present') p += 1;
        else if (st === 'late') lt += 1;
        else if (st === 'leave') lv += 1;
        else a += 1;
        return STATUS_META[st].short;
      });
      const total = p + lt + lv + a;
      const pct = total ? `${Math.round(((p + lt) / total) * 1000) / 10}%` : '—';
      return [stu.rollNo, stu.name, cls?.name || '', ...cells, p, lt, lv, a, pct];
    });
    downloadCSV(`edulink_monthly_matrix_${monthISO}.csv`, headers, rows);
    toast({ variant: 'success', title: 'Monthly matrix exported (CSV)' });
  };

  const handleExportMatrixPDF = () => {
    if (!scoped.academy) return;
    const headers = [
      'Roll',
      'Student',
      ...monthDays.map((d) => String(Number(d.slice(8, 10)))),
      'P',
      'A',
      '%',
    ];
    const rows = matrixStudents.map((stu) => {
      let p = 0;
      let lt = 0;
      let lv = 0;
      let a = 0;
      const cells = monthDays.map((d) => {
        const st = matrixLookup.get(`${stu.id}_${d}`);
        if (!st) return isSundayISO(d) ? '·' : '';
        if (st === 'present') p += 1;
        else if (st === 'late') lt += 1;
        else if (st === 'leave') lv += 1;
        else a += 1;
        return STATUS_META[st].short;
      });
      const total = p + lt + lv + a;
      const pct = total ? `${Math.round(((p + lt) / total) * 100)}%` : '—';
      return [stu.rollNo, stu.name, ...cells, p + lt, a, pct];
    });
    downloadAttendancePDF({
      academy: scoped.academy,
      title: `Monthly Attendance Matrix — ${formatMonthLabel(monthISO)}`,
      subtitle: `${matrixStudents.length} students · Legend: P=Present, Lt=Late, L=Leave, A=Absent`,
      summaryItems: [],
      headers,
      rows,
      filename: `edulink_monthly_matrix_${monthISO}.pdf`,
      orientation: 'landscape',
    });
    toast({ variant: 'success', title: 'Landscape monthly PDF downloaded' });
  };

  const handleExportTeacherPDF = () => {
    if (!scoped.academy) return;
    const start = addDaysISO(today, -30);
    downloadAttendancePDF({
      academy: scoped.academy,
      title: `Teacher Attendance Report — ${formatDisplayDate(selectedDate)}`,
      subtitle: `${scoped.teachers.length} faculty members · 30-day rolling reliability`,
      summaryItems: [],
      headers: ['Code', 'Teacher', 'Date Status', 'Check-In', 'Check-Out', '30d Rate'],
      rows: scoped.teachers.map((t) => {
        const rec = scoped.teacherAttendance.find(
          (r) => r.teacherId === t.id && r.date === selectedDate
        );
        const monthRecs = scoped.teacherAttendance.filter(
          (r) => r.teacherId === t.id && r.date >= start
        );
        const present = monthRecs.filter(
          (r) => r.status === 'present' || r.status === 'late'
        ).length;
        const pct = monthRecs.length
          ? `${Math.round((present / monthRecs.length) * 1000) / 10}%`
          : '—';
        return [
          t.employeeCode,
          t.name,
          rec ? STATUS_META[rec.status].label : 'Unmarked',
          rec?.checkInTime || '—',
          rec?.checkOutTime || '—',
          pct,
        ];
      }),
      filename: `edulink_teacher_attendance_${selectedDate}.pdf`,
    });
    toast({ variant: 'success', title: 'Teacher attendance PDF downloaded' });
  };

  const queuedAlerts = scoped.absentAlerts.filter((a) => a.status === 'queued');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Attendance Reports
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Daily registers with admin override, monthly matrix, teacher check-ins, PDF/CSV exports, and WhatsApp absent alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeTab === 'daily' && (
            <>
              <button
                type="button"
                onClick={handleOpenDailyAbsentAlerts}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 text-xs font-semibold whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Absent Alerts ({dailySummary.absent})
              </button>
              <button
                type="button"
                onClick={handleExportDailyCSV}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={handleExportDailyPDF}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                Export PDF
              </button>
            </>
          )}
          {activeTab === 'matrix' && (
            <>
              <button
                type="button"
                onClick={handleExportMatrixCSV}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Matrix CSV
              </button>
              <button
                type="button"
                onClick={handleExportMatrixPDF}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                Landscape PDF
              </button>
            </>
          )}
          {activeTab === 'teachers' && (
            <button
              type="button"
              onClick={handleExportTeacherPDF}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              Export PDF
            </button>
          )}
          {activeTab === 'alerts' && queuedAlerts.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setModalAlerts(queuedAlerts);
                setAlertModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Send All Queued ({queuedAlerts.length})
            </button>
          )}
        </div>
      </div>

      {/* Sub-Tabs Bar */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar w-full sm:w-fit">
        {(
          [
            { key: 'daily', label: 'Daily Register' },
            { key: 'matrix', label: 'Monthly Matrix' },
            { key: 'teachers', label: 'Teacher Attendance' },
            {
              key: 'alerts',
              label:
                queuedAlerts.length > 0
                  ? `Absent Alerts (${queuedAlerts.length})`
                  : 'Absent Alerts',
            },
            {
              key: 'low',
              label: `Low Attendance (${lowAttendanceRows.length})`,
            },
          ] as Array<{ key: ReportTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => switchTab(tab.key)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab.key
                ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ════════════ TAB 1: DAILY REGISTER ════════════ */}
      {activeTab === 'daily' && (
        <div className="space-y-4">
          {/* Controls */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="date"
                max={today}
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                aria-label="Select attendance date"
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono outline-none focus:border-indigo-500"
              />
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                aria-label="Filter by class"
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
              >
                <option value="all">All Classes ({scoped.classes.length})</option>
                {scoped.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.section})
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                aria-label="Filter by status"
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
              >
                <option value="all">All Statuses</option>
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="late">Late</option>
                <option value="leave">Leave</option>
                <option value="unmarked">Unmarked</option>
              </select>
            </div>

            <div className="relative w-full lg:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student or roll no…"
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Inline numeric summary */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-1 text-xs tabular-nums">
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatDisplayDate(selectedDate)}
            </span>
            <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
              {dailySummary.total ? `${dailySummary.ratePct}% rate` : 'No marks yet'}
            </span>
            <span className="text-emerald-600 dark:text-emerald-400">{dailySummary.present} Present</span>
            <span className="text-rose-600 dark:text-rose-400">{dailySummary.absent} Absent</span>
            <span className="text-amber-600 dark:text-amber-400">{dailySummary.late} Late</span>
            <span className="text-sky-600 dark:text-sky-400">{dailySummary.leave} Leave</span>
          </div>

          {dailyRows.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck2 className="w-5 h-5" />}
              title="No matching student records"
              description="Adjust your class, status, or search filters to view attendance entries."
            />
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                      <th className="py-3.5 px-5">Student</th>
                      <th className="py-3.5 px-4">Class</th>
                      <th className="py-3.5 px-4">Parent Phone</th>
                      <th className="py-3.5 px-4">Marked By</th>
                      <th className="py-3.5 px-4">Status (Admin Override)</th>
                      <th className="py-3.5 px-5">Remark</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                    {dailyRows.map(({ student, cls, record }) => (
                      <tr
                        key={student.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/25 transition-colors"
                      >
                        <td className="py-3 px-5 whitespace-nowrap">
                          <p className="font-semibold text-slate-900 dark:text-white text-[13px]">
                            {student.name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">{student.rollNo}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {cls?.name} ({cls?.section})
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                          {student.parentPhone}
                        </td>
                        <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {record ? (
                            <>
                              {record.markedByName}
                              {record.overriddenByAdmin && (
                                <span className="ml-1 text-indigo-500">(edited)</span>
                              )}
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <select
                            value={record?.status || ''}
                            aria-label={`Attendance status for ${student.name}`}
                            onChange={(e) => {
                              const val = e.target.value as AttendanceStatus;
                              if (val) {
                                handleAdminOverride(student.id, student.classId, val, student.name);
                              }
                            }}
                            className={`h-8 px-2.5 rounded-lg border text-xs font-semibold outline-none bg-slate-50 dark:bg-slate-950/70 border-slate-200 dark:border-slate-700 focus:border-indigo-500 ${
                              record ? STATUS_META[record.status].textClass : 'text-slate-400'
                            }`}
                          >
                            <option value="" disabled>
                              Unmarked
                            </option>
                            <option value="present">Present</option>
                            <option value="absent">Absent</option>
                            <option value="late">Late</option>
                            <option value="leave">Leave</option>
                          </select>
                        </td>
                        <td className="py-3 px-5 text-slate-500 dark:text-slate-400 max-w-[200px] truncate">
                          {record?.remark || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ════════════ TAB 2: MONTHLY MATRIX ════════════ */}
      {activeTab === 'matrix' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMonthISO((m) => shiftMonthISO(m, -1))}
                aria-label="Previous month"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold min-w-[140px] text-center text-slate-950 dark:text-white">
                {formatMonthLabel(monthISO)}
              </span>
              <button
                type="button"
                onClick={() => setMonthISO((m) => shiftMonthISO(m, 1))}
                aria-label="Next month"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-44">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter student…"
                  className="w-full h-9 pl-8 pr-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                aria-label="Filter matrix by class"
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
              >
                <option value="all">All Classes</option>
                {scoped.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.section})
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-3 text-[11px] text-slate-500 px-2">
                <span><strong className="text-emerald-500">P</strong> Present</span>
                <span><strong className="text-rose-500">A</strong> Absent</span>
                <span><strong className="text-amber-500">Lt</strong> Late</span>
                <span><strong className="text-sky-500">L</strong> Leave</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-3 px-4 sticky left-0 z-10 bg-white dark:bg-[#0D1322] min-w-[180px] border-r border-slate-200 dark:border-slate-800">
                      Student
                    </th>
                    {monthDays.map((d) => {
                      const sun = isSundayISO(d);
                      return (
                        <th
                          key={d}
                          className={`py-3 px-1 text-center font-mono min-w-[26px] ${
                            sun ? 'text-slate-300 dark:text-slate-600' : ''
                          }`}
                        >
                          {Number(d.slice(8, 10))}
                        </th>
                      );
                    })}
                    <th className="py-3 px-2 text-right font-mono border-l border-slate-200 dark:border-slate-800">
                      P
                    </th>
                    <th className="py-3 px-2 text-right font-mono">A</th>
                    <th className="py-3 px-3 text-right font-mono">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {matrixStudents.map((stu) => {
                    let p = 0;
                    let lt = 0;
                    let lv = 0;
                    let a = 0;
                    monthDays.forEach((d) => {
                      const st = matrixLookup.get(`${stu.id}_${d}`);
                      if (st === 'present') p += 1;
                      else if (st === 'late') lt += 1;
                      else if (st === 'leave') lv += 1;
                      else if (st === 'absent') a += 1;
                    });
                    const total = p + lt + lv + a;
                    const pct = total ? Math.round(((p + lt) / total) * 100) : null;

                    return (
                      <tr
                        key={stu.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/20"
                      >
                        <td className="py-2.5 px-4 sticky left-0 z-10 bg-white dark:bg-[#0D1322] border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {stu.name}
                          </span>{' '}
                          <span className="font-mono text-[10px] text-slate-400">
                            {stu.rollNo}
                          </span>
                        </td>
                        {monthDays.map((d) => {
                          const st = matrixLookup.get(`${stu.id}_${d}`);
                          if (!st) {
                            return (
                              <td
                                key={d}
                                className="py-2 px-0.5 text-center font-mono text-slate-300 dark:text-slate-700"
                              >
                                {isSundayISO(d) ? '·' : ''}
                              </td>
                            );
                          }
                          return (
                            <td key={d} className="py-1.5 px-0.5 text-center">
                              <span
                                title={`${stu.name} · ${d}: ${STATUS_META[st].label}`}
                                className={`inline-flex items-center justify-center w-5 h-5 rounded-xs font-mono text-[9.5px] font-semibold ${STATUS_META[st].matrixClass}`}
                              >
                                {STATUS_META[st].short}
                              </span>
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400 border-l border-slate-200 dark:border-slate-800">
                          {p + lt}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                          {a}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono font-bold tabular-nums ${
                            pct === null
                              ? 'text-slate-400'
                              : pct < minPct
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {pct === null ? '—' : `${pct}%`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1">
            Tip: Switch to the previous month using the arrow button to inspect full seeded history across earlier weeks.
          </p>
        </div>
      )}

      {/* ════════════ TAB 3: TEACHER ATTENDANCE ════════════ */}
      {activeTab === 'teachers' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <label htmlFor="tch-date" className="text-xs text-slate-500">
              Faculty Register Date
            </label>
            <input
              id="tch-date"
              type="date"
              max={today}
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] text-xs font-mono outline-none focus:border-indigo-500"
            />
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                    <th className="py-3.5 px-6">Teacher</th>
                    <th className="py-3.5 px-4">Subjects / Classes</th>
                    <th className="py-3.5 px-4">Check-In / Out</th>
                    <th className="py-3.5 px-4 text-right">30d Rate</th>
                    <th className="py-3.5 px-6 text-right">Mark Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {scoped.teachers.map((t) => {
                    const rec = scoped.teacherAttendance.find(
                      (r) => r.teacherId === t.id && r.date === selectedDate
                    );
                    const start = addDaysISO(today, -30);
                    const monthRecs = scoped.teacherAttendance.filter(
                      (r) => r.teacherId === t.id && r.date >= start
                    );
                    const attended = monthRecs.filter(
                      (r) => r.status === 'present' || r.status === 'late'
                    ).length;
                    const rate = monthRecs.length
                      ? Math.round((attended / monthRecs.length) * 1000) / 10
                      : 0;

                    return (
                      <tr
                        key={t.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/25"
                      >
                        <td className="py-4 px-6 whitespace-nowrap">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {t.name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {t.employeeCode} · {t.phone}
                          </p>
                        </td>
                        <td className="py-4 px-4 text-slate-600 dark:text-slate-300">
                          {t.subjectIds
                            .map((sid) => scoped.subjects.find((s) => s.id === sid)?.name)
                            .filter(Boolean)
                            .join(', ')}{' '}
                          · {t.classIds.length} classes
                        </td>
                        <td className="py-4 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {rec?.checkInTime
                            ? `${rec.checkInTime}${rec.checkOutTime ? ` – ${rec.checkOutTime}` : ' (In)'}`
                            : '—'}
                        </td>
                        <td className="py-4 px-4 text-right font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                          {monthRecs.length ? `${rate}%` : '—'}
                        </td>
                        <td className="py-4 px-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {(['present', 'late', 'leave', 'absent'] as AttendanceStatus[]).map(
                              (st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => {
                                    saveTeacherAttendance(
                                      t.id,
                                      selectedDate,
                                      st,
                                      st === 'present' || st === 'late'
                                        ? rec?.checkInTime || '15:00'
                                        : undefined
                                    );
                                    toast({
                                      variant: 'success',
                                      title: `${t.name} marked ${STATUS_META[st].label}`,
                                    });
                                  }}
                                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                                    rec?.status === st
                                      ? STATUS_META[st].chipActiveClass
                                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {STATUS_META[st].short}
                                </button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ════════════ TAB 4: ABSENT ALERTS LOG ════════════ */}
      {activeTab === 'alerts' && (
        <div className="space-y-4">
          {scoped.absentAlerts.length === 0 ? (
            <EmptyState
              icon={<MessageCircle className="w-5 h-5" />}
              title="No absent alerts queued"
              description="Whenever a teacher marks a student absent, a WhatsApp parent alert is automatically queued here."
            />
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] divide-y divide-slate-100 dark:divide-slate-800/80">
              {scoped.absentAlerts.map((alert) => {
                const stu = scoped.students.find((s) => s.id === alert.studentId);
                const cls = scoped.classes.find((c) => c.id === alert.classId);
                return (
                  <div
                    key={alert.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {stu?.name || 'Student'}
                        </p>
                        <span className="font-mono text-xs text-slate-500">{stu?.rollNo}</span>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="text-xs text-slate-500">{cls?.name}</span>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span
                          className={`text-xs font-semibold ${
                            alert.status === 'sent'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {alert.status === 'sent' ? 'Sent' : 'Queued'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        Date: {formatDisplayDate(alert.date)} · Parent: {alert.parentName} (
                        {alert.parentPhone})
                        {alert.sentByName
                          ? ` · Sent by ${alert.sentByName} ${formatRelativeTime(alert.sentAt || alert.createdAt)}`
                          : ` · Auto-queued ${formatRelativeTime(alert.createdAt)}`}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setModalAlerts([alert]);
                        setAlertModalOpen(true);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 ${
                        alert.status === 'queued'
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      {alert.status === 'queued' ? 'Send WhatsApp' : 'Preview / Resend'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ════════════ TAB 5: LOW ATTENDANCE (<75%) ════════════ */}
      {activeTab === 'low' && (
        <div className="space-y-4">
          {lowAttendanceRows.length === 0 ? (
            <EmptyState
              icon={<AlertTriangle className="w-5 h-5" />}
              title="No students below minimum policy"
              description={`All students are above the ${minPct}% 30-day attendance benchmark.`}
            />
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                      <th className="py-3.5 px-6">Student</th>
                      <th className="py-3.5 px-4">Class</th>
                      <th className="py-3.5 px-4">Parent Contact</th>
                      <th className="py-3.5 px-4 text-right">Absent (30d)</th>
                      <th className="py-3.5 px-4 text-right">Rate</th>
                      <th className="py-3.5 px-6 text-right">WhatsApp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                    {lowAttendanceRows.map(({ student, cls, summary }) => {
                      const msg = buildLowAttendanceMessage({
                        academyName: scoped.academy?.name || 'Academy',
                        parentName: student.parentName,
                        studentName: student.name,
                        rollNo: student.rollNo,
                        className: `${cls.name} (${cls.section})`,
                        attendancePct: summary.ratePct,
                        minPct,
                      });
                      const href = buildWhatsAppLink(student.parentPhone, msg);
                      return (
                        <tr
                          key={student.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/25"
                        >
                          <td className="py-3.5 px-6 whitespace-nowrap">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">
                              {student.name}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {student.rollNo}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {cls.name} ({cls.section})
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                            {student.parentName} ·{' '}
                            <span className="font-mono text-slate-500">
                              {student.parentPhone}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                            {summary.absent} / {summary.total}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-sm font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                            {summary.ratePct}%
                          </td>
                          <td className="py-3.5 px-6 text-right whitespace-nowrap">
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => {
                                recordAdHocAbsentAlert(student.id, today, 'english', msg);
                                toast({
                                  variant: 'success',
                                  title: 'Low-attendance notice logged',
                                });
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              Warn Parent
                              <ExternalLink className="w-3 h-3 opacity-80" />
                            </a>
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
      )}

      <WhatsAppAlertModal
        open={alertModalOpen}
        onClose={() => setAlertModalOpen(false)}
        alerts={modalAlerts}
        title="Send WhatsApp Absent Alerts"
        subtitle="Preview message in English, Roman Urdu, or Urdu script and launch wa.me directly."
      />
    </div>
  );
}
