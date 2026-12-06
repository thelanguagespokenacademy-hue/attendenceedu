import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  LogIn,
  LogOut,
  MessageCircle,
  Wallet,
  X,
} from 'lucide-react';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import {
  addDaysISO,
  formatDisplayDate,
  formatMonthLabel,
  formatPKR,
  formatRelativeTime,
  getCurrentMonthISO,
  getMonthCalendarCells,
  getTodayISO,
  isSundayISO,
  shiftMonthISO,
} from '../../lib/dateUtils';
import { computeSummary, STATUS_META } from '../../lib/attendanceStats';
import { downloadSalarySlipPDF } from '../../lib/exporters';
import { buildLowAttendanceMessage, buildWhatsAppLink } from '../../lib/whatsapp';
import { EmptyState } from '../../components/ui/Primitives';

/* ─────────────────── 1. LEAVE REQUESTS (TEACHER) ─────────────────── */

export function TeacherLeaveRequestsPage() {
  const { currentTeacher, scoped, reviewLeaveRequest } = useAcademy();
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>(
    'all'
  );
  const [notes, setNotes] = useState<Record<string, string>>({});

  const myClassIds = useMemo(() => currentTeacher?.classIds || [], [currentTeacher]);

  const requests = useMemo(() => {
    return scoped.leaveRequests
      .filter((l) => myClassIds.includes(l.classId))
      .filter((l) => (statusFilter === 'all' ? true : l.status === statusFilter))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [scoped.leaveRequests, myClassIds, statusFilter]);

  const handleDecision = (id: string, decision: 'approved' | 'rejected', studentName: string) => {
    const res = reviewLeaveRequest(id, decision, notes[id]);
    if (!res.ok) {
      toast({ variant: 'error', title: 'Action failed', description: res.error });
      return;
    }
    toast({
      variant: decision === 'approved' ? 'success' : 'info',
      title: `Leave ${decision} for ${studentName}`,
      description:
        decision === 'approved'
          ? 'Attendance register automatically updated to Leave for those date(s).'
          : 'Student can see your decision in their portal.',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Student Leave Requests
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Approving a request automatically marks that student as <strong>Leave</strong> in the shared attendance register.
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/60 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                statusFilter === tab
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {requests.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="w-5 h-5" />}
          title="No leave requests here"
          description="When students in your classes apply for leave, they will appear here for one-tap review."
        />
      ) : (
        <div className="space-y-4">
          {requests.map((req) => {
            const stu = scoped.students.find((s) => s.id === req.studentId);
            const cls = scoped.classes.find((c) => c.id === req.classId);
            const statusTone =
              req.status === 'approved'
                ? 'text-emerald-600 dark:text-emerald-400'
                : req.status === 'rejected'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-amber-600 dark:text-amber-400';

            return (
              <article
                key={req.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                        {stu?.name || 'Student'}
                      </h2>
                      <span className="font-mono text-xs text-slate-500">{stu?.rollNo}</span>
                      <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs text-slate-600 dark:text-slate-400">
                        {cls?.name} ({cls?.section})
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                      Dates:{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {req.fromDate === req.toDate
                          ? formatDisplayDate(req.fromDate)
                          : `${formatDisplayDate(req.fromDate)} → ${formatDisplayDate(req.toDate)}`}
                      </strong>{' '}
                      · Parent: {req.parentContact} · Submitted {formatRelativeTime(req.createdAt)}
                    </p>
                  </div>
                  <span className={`text-xs font-semibold capitalize shrink-0 ${statusTone}`}>
                    {req.status}
                  </span>
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {req.reason}
                </p>

                {req.status === 'pending' ? (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3">
                    <input
                      type="text"
                      value={notes[req.id] || ''}
                      onChange={(e) =>
                        setNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      placeholder="Optional teacher remark (e.g. collect notes tomorrow)…"
                      className="flex-1 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-cyan-500"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleDecision(req.id, 'approved', stu?.name || 'student')
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleDecision(req.id, 'rejected', stu?.name || 'student')
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    Reviewed by <strong className="text-slate-700 dark:text-slate-300">{req.reviewedByName}</strong>
                    {req.reviewNote ? ` — “${req.reviewNote}”` : ''}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ─────────────────── 2. NEEDS ATTENTION (LOW ATTENDANCE OR LOW MARKS) ─────────────────── */

export function TeacherAttentionPage() {
  const { currentTeacher, scoped, recordAdHocAbsentAlert } = useAcademy();
  const { toast } = useToast();
  const today = getTodayISO();
  const minPct = scoped.academy?.minAttendancePct || 75;
  const minMarksPct = 55;
  const myClassIds = useMemo(() => currentTeacher?.classIds || [], [currentTeacher]);

  const flagged = useMemo(() => {
    const start = addDaysISO(today, -30);
    return scoped.students
      .filter((s) => myClassIds.includes(s.classId) && s.status === 'active')
      .map((s) => {
        const recs = scoped.attendance.filter((r) => r.studentId === s.id && r.date >= start);
        const summary = computeSummary(recs);
        const results = scoped.testResults.filter((r) => r.studentId === s.id);
        const avgMarks = results.length
          ? Math.round((results.reduce((sum, r) => sum + r.percentage, 0) / results.length) * 10) / 10
          : null;
        const lowAtt = summary.total >= 5 && summary.ratePct < minPct;
        const lowMarks = avgMarks !== null && avgMarks < minMarksPct;
        const cls = scoped.classes.find((c) => c.id === s.classId);
        return { student: s, cls, summary, avgMarks, lowAtt, lowMarks };
      })
      .filter((item) => item.lowAtt || item.lowMarks)
      .sort((a, b) => a.summary.ratePct - b.summary.ratePct);
  }, [scoped.students, scoped.attendance, scoped.testResults, scoped.classes, myClassIds, today, minPct]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Needs Attention — Attendance & Marks Alerts
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Students in your assigned classes below the <strong>{minPct}%</strong> attendance threshold or scoring under <strong>{minMarksPct}%</strong> average across tests.
        </p>
      </div>

      {flagged.length === 0 ? (
        <EmptyState
          icon={<AlertTriangle className="w-5 h-5" />}
          title="All students on track"
          description={`Every student in your classes is maintaining at least ${minPct}% attendance and satisfactory test averages.`}
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5">Student</th>
                  <th className="py-3.5 px-4">Class</th>
                  <th className="py-3.5 px-4">Alert Reason</th>
                  <th className="py-3.5 px-4 text-right">30d Attendance</th>
                  <th className="py-3.5 px-4 text-right">Avg Marks</th>
                  <th className="py-3.5 px-5 text-right">Parent WhatsApp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {flagged.map(({ student, cls, summary, avgMarks, lowAtt, lowMarks }) => {
                  const msg = lowAtt
                    ? buildLowAttendanceMessage({
                        academyName: scoped.academy?.name || 'Academy',
                        parentName: student.parentName,
                        studentName: student.name,
                        rollNo: student.rollNo,
                        className: cls ? `${cls.name} (${cls.section})` : 'Class',
                        attendancePct: summary.ratePct,
                        minPct,
                      })
                    : `Assalam-o-Alaikum ${student.parentName},\nAcademic Attention Notice from *${scoped.academy?.name || 'Academy'}*: *${student.name}* (Roll #${student.rollNo}) currently has a *${avgMarks}%* test average. Kindly review weekly practice tests at home.\nRegards,\n${currentTeacher?.name || 'Teacher'}`;
                  const href = buildWhatsAppLink(student.parentPhone, msg);

                  return (
                    <tr
                      key={student.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {student.name}
                        </p>
                        <p className="text-xs font-mono text-slate-500">
                          {student.rollNo} · {student.parentName}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                        {cls?.name} ({cls?.section})
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold text-rose-600 dark:text-rose-400">
                        {lowAtt && lowMarks
                          ? 'Low Attendance & Marks'
                          : lowAtt
                          ? 'Low Attendance'
                          : 'Low Test Marks'}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono text-xs font-bold tabular-nums ${
                          lowAtt ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {summary.ratePct}% ({summary.present + summary.late}/{summary.total})
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono text-sm font-bold tabular-nums ${
                          lowMarks ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {avgMarks !== null ? `${avgMarks}%` : '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            recordAdHocAbsentAlert(student.id, today, 'english', msg);
                            toast({
                              variant: 'success',
                              title: 'WhatsApp alert logged',
                              description: `Notice opened for ${student.parentName}.`,
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Notify</span>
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
  );
}

/* ─────────────────── 3. TEACHER OWN ATTENDANCE & SALARY SLIPS ─────────────────── */

export function TeacherSelfAttendancePage() {
  const { currentTeacher, scoped, saveTeacherAttendance } = useAcademy();
  const { toast } = useToast();
  const today = getTodayISO();
  const [monthISO, setMonthISO] = useState(getCurrentMonthISO());

  const myRecords = useMemo(() => {
    if (!currentTeacher) return [];
    return scoped.teacherAttendance.filter((r) => r.teacherId === currentTeacher.id);
  }, [currentTeacher, scoped.teacherAttendance]);

  const mySalarySlips = useMemo(() => {
    if (!currentTeacher) return [];
    return scoped.salarySlips
      .filter((s) => s.teacherId === currentTeacher.id)
      .sort((a, b) => (a.month < b.month ? 1 : -1));
  }, [currentTeacher, scoped.salarySlips]);

  const recordByDate = useMemo(() => {
    const map = new Map<string, (typeof myRecords)[number]>();
    myRecords.forEach((r) => map.set(r.date, r));
    return map;
  }, [myRecords]);

  const todayRec = recordByDate.get(today);
  const cells = useMemo(() => getMonthCalendarCells(monthISO), [monthISO]);

  const monthRecords = useMemo(
    () => myRecords.filter((r) => r.date.startsWith(monthISO)),
    [myRecords, monthISO]
  );

  const monthStats = useMemo(() => {
    let p = 0;
    let lt = 0;
    let lv = 0;
    let a = 0;
    monthRecords.forEach((r) => {
      if (r.status === 'present') p += 1;
      else if (r.status === 'late') lt += 1;
      else if (r.status === 'leave') lv += 1;
      else a += 1;
    });
    const total = p + lt + lv + a;
    return { p, lt, lv, a, total, pct: total ? Math.round(((p + lt) / total) * 1000) / 10 : 0 };
  }, [monthRecords]);

  const currentHHMM = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const handleCheckIn = () => {
    if (!currentTeacher) return;
    const t = currentHHMM();
    saveTeacherAttendance(currentTeacher.id, today, 'present', t);
    toast({ variant: 'success', title: `Checked in at ${t}` });
  };

  const handleCheckOut = () => {
    if (!currentTeacher) return;
    const t = currentHHMM();
    saveTeacherAttendance(
      currentTeacher.id,
      today,
      todayRec?.status || 'present',
      todayRec?.checkInTime || t,
      t
    );
    toast({ variant: 'success', title: `Checked out at ${t}` });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            My Attendance & Salary Slips
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Daily shift check-in/out, monthly attendance log, and downloadable PKR salary slips.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {!todayRec?.checkInTime ? (
            <button
              type="button"
              onClick={handleCheckIn}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              Check In Now
            </button>
          ) : !todayRec?.checkOutTime ? (
            <button
              type="button"
              onClick={handleCheckOut}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 text-xs font-semibold whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Check Out (In {todayRec.checkInTime})
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
              <Clock className="w-4 h-4" />
              Shift complete: {todayRec.checkInTime} – {todayRec.checkOutTime}
            </span>
          )}
        </div>
      </div>

      {/* Month KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
          <p className="text-xs text-slate-500">Attendance Rate</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-cyan-700 dark:text-cyan-400">
            {monthStats.total ? `${monthStats.pct}%` : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
          <p className="text-xs text-slate-500">Present Days</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
            {monthStats.p}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
          <p className="text-xs text-slate-500">Late Arrivals</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-amber-600 dark:text-amber-400">
            {monthStats.lt}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
          <p className="text-xs text-slate-500">Approved Leaves</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-sky-600 dark:text-sky-400">
            {monthStats.lv}
          </p>
        </div>
      </div>

      {/* Calendar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 sm:p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
            {formatMonthLabel(monthISO)}
          </h2>
          <div className="flex items-center gap-1">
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

        <div className="grid grid-cols-7 gap-2">
          {cells.map((iso, i) => {
            if (!iso) return <div key={`blank_${i}`} className="h-14 sm:h-16" />;
            const rec = recordByDate.get(iso);
            const dayNum = Number(iso.slice(8, 10));
            const isSun = isSundayISO(iso);
            const isToday = iso === today;
            const style = rec
              ? STATUS_META[rec.status].calendarClass
              : isSun
              ? 'bg-slate-100/70 dark:bg-slate-900/40 border-transparent text-slate-400 dark:text-slate-600'
              : 'border-slate-200/70 dark:border-slate-800/70 text-slate-500 dark:text-slate-400';

            return (
              <div
                key={iso}
                className={`h-14 sm:h-16 rounded-xl border p-1.5 sm:p-2 flex flex-col justify-between text-left ${style} ${
                  isToday ? 'ring-2 ring-cyan-500/70' : ''
                }`}
              >
                <span className="font-mono text-[11px] font-semibold tabular-nums">{dayNum}</span>
                {rec ? (
                  <span className="text-[10px] font-semibold truncate tabular-nums">
                    {rec.checkInTime || STATUS_META[rec.status].short}
                  </span>
                ) : isSun ? (
                  <span className="text-[10px] opacity-70">Off</span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* Monthly Salary Slips */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
              <Wallet className="w-4 h-4 text-cyan-500" />
              Monthly Salary Slips
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Base monthly salary: {currentTeacher ? formatPKR(currentTeacher.monthlySalaryPKR) : '—'}
            </p>
          </div>
        </div>

        {mySalarySlips.length === 0 ? (
          <div className="p-6 text-xs text-slate-500 dark:text-slate-400">
            No monthly salary slips have been generated yet. Once the Admin Accountant processes payroll, slips appear here for PDF download.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {mySalarySlips.map((slip) => (
              <div
                key={slip.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-sm text-slate-950 dark:text-white">
                    {formatMonthLabel(slip.month)}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    Base {formatPKR(slip.baseSalaryPKR)}
                    {slip.bonusPKR > 0 ? ` + Bonus ${formatPKR(slip.bonusPKR)}` : ''}
                    {slip.deductionPKR > 0 ? ` − Deduction ${formatPKR(slip.deductionPKR)}` : ''} ·{' '}
                    <span className="uppercase">{slip.method}</span>
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold tabular-nums text-slate-950 dark:text-white">
                      {formatPKR(slip.netPayPKR)}
                    </p>
                    <p
                      className={`font-semibold capitalize ${
                        slip.status === 'paid'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {slip.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!scoped.academy || !currentTeacher) return;
                      downloadSalarySlipPDF({
                        academy: scoped.academy,
                        teacherName: currentTeacher.name,
                        employeeCode: currentTeacher.employeeCode,
                        qualification: currentTeacher.qualification,
                        monthLabel: formatMonthLabel(slip.month),
                        baseSalaryPKR: slip.baseSalaryPKR,
                        bonusPKR: slip.bonusPKR,
                        deductionPKR: slip.deductionPKR,
                        netPayPKR: slip.netPayPKR,
                        status: slip.status,
                        method: slip.method,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Slip PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
