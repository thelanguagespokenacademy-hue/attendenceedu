import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
} from 'lucide-react';
import { useAcademy } from '../../context/AcademyContext';
import { addDaysISO, formatDisplayDate, getTodayISO, parseISODate } from '../../lib/dateUtils';
import { buildClassAttendanceRows, computeSummary } from '../../lib/attendanceStats';

export function TeacherDashboard() {
  const { currentTeacher, scoped, saveTeacherAttendance } = useAcademy();
  const today = getTodayISO();
  const dayOfWeek = parseISODate(today).getDay();

  const myClasses = useMemo(() => {
    if (!currentTeacher) return [];
    return scoped.classes.filter((c) => currentTeacher.classIds.includes(c.id));
  }, [currentTeacher, scoped.classes]);

  const classRows = useMemo(
    () => buildClassAttendanceRows(myClasses, scoped.students, scoped.attendance, today, 30),
    [myClasses, scoped.students, scoped.attendance, today]
  );

  const todaySlots = useMemo(() => {
    if (!currentTeacher) return [];
    return scoped.timetable
      .filter((s) => s.teacherId === currentTeacher.id && s.dayOfWeek === dayOfWeek)
      .sort((a, b) => (a.startTime < b.startTime ? -1 : 1));
  }, [currentTeacher, scoped.timetable, dayOfWeek]);

  const myTodayCheckIn = useMemo(() => {
    if (!currentTeacher) return null;
    return (
      scoped.teacherAttendance.find(
        (r) => r.teacherId === currentTeacher.id && r.date === today
      ) || null
    );
  }, [currentTeacher, scoped.teacherAttendance, today]);

  const myClassIds = useMemo(() => myClasses.map((c) => c.id), [myClasses]);

  const pendingLeaves = useMemo(
    () =>
      scoped.leaveRequests.filter(
        (l) => l.status === 'pending' && myClassIds.includes(l.classId)
      ),
    [scoped.leaveRequests, myClassIds]
  );

  const lowAttendanceStudents = useMemo(() => {
    const minPct = scoped.academy?.minAttendancePct || 75;
    const start = addDaysISO(today, -30);
    return scoped.students
      .filter((s) => myClassIds.includes(s.classId))
      .map((s) => {
        const sum = computeSummary(
          scoped.attendance.filter((r) => r.studentId === s.id && r.date >= start)
        );
        return { student: s, summary: sum };
      })
      .filter((item) => item.summary.total >= 5 && item.summary.ratePct < minPct)
      .sort((a, b) => a.summary.ratePct - b.summary.ratePct);
  }, [scoped.students, scoped.attendance, scoped.academy, myClassIds, today]);

  const totalMyStudents = useMemo(
    () => scoped.students.filter((s) => myClassIds.includes(s.classId)).length,
    [scoped.students, myClassIds]
  );

  const markedClassesCount = classRows.filter(
    (c) => c.markedToday > 0 && c.markedToday >= c.totalStudents
  ).length;

  const todayAllRecs = useMemo(
    () =>
      scoped.attendance.filter(
        (r) => r.date === today && myClassIds.includes(r.classId)
      ),
    [scoped.attendance, today, myClassIds]
  );
  const todaySummary = computeSummary(todayAllRecs);

  const handleQuickCheckIn = () => {
    if (!currentTeacher) return;
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    saveTeacherAttendance(currentTeacher.id, today, 'present', hhmm);
  };

  return (
    <div className="space-y-7">
      {/* Greeting & Quick Check-In */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {formatDisplayDate(today)} · {scoped.academy?.name}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white mt-1">
            Assalam-o-Alaikum, {currentTeacher?.name}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {currentTeacher?.qualification} · {myClasses.length} assigned classes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!myTodayCheckIn ? (
            <button
              type="button"
              onClick={handleQuickCheckIn}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Clock className="w-4 h-4" />
              Check in for today
            </button>
          ) : (
            <Link
              to="/teacher/my-attendance"
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors tabular-nums whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Checked in {myTodayCheckIn.checkInTime || 'today'}
            </Link>
          )}
          <Link
            to="/teacher/attendance"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-sm shadow-cyan-600/20 transition-colors whitespace-nowrap"
          >
            <CalendarCheck2 className="w-4 h-4" />
            Mark Attendance
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Registers Completed</p>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums mt-2 text-slate-950 dark:text-white">
            {markedClassesCount}
            <span className="text-base font-medium text-slate-400"> / {myClasses.length}</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {totalMyStudents} total students
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Today’s Attendance</p>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums mt-2 text-cyan-700 dark:text-cyan-400">
            {todaySummary.total > 0 ? `${todaySummary.ratePct}%` : '—'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {todaySummary.present + todaySummary.late} present · {todaySummary.absent} absent
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pending Leave Requests</p>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums mt-2 text-slate-950 dark:text-white">
            {pendingLeaves.length}
          </p>
          <Link
            to="/teacher/leave-requests"
            className="text-xs font-medium text-cyan-700 dark:text-cyan-400 hover:underline underline-offset-2 mt-1 inline-block"
          >
            Review requests →
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Needs Attention (&lt;75%)</p>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums mt-2 text-rose-600 dark:text-rose-400">
            {lowAttendanceStudents.length}
          </p>
          <Link
            to="/teacher/attention"
            className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline underline-offset-2 mt-1 inline-block"
          >
            View & notify parents →
          </Link>
        </div>
      </div>

      {/* Main Split: Assigned Classes + Today's Timetable */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                My Assigned Classes
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tap a class to open today’s one-tap attendance register.
              </p>
            </div>
            <Link
              to="/teacher/attendance"
              className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline whitespace-nowrap"
            >
              Open register
            </Link>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {classRows.map((row) => {
              const cls = myClasses.find((c) => c.id === row.classId)!;
              const isDone = row.markedToday >= row.totalStudents && row.totalStudents > 0;
              return (
                <div
                  key={row.classId}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {row.name} — {row.section}
                      </h3>
                      <span
                        className={`text-xs font-semibold ${
                          isDone
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        · {isDone ? 'Marked today' : 'Pending today'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                      {cls.room} · {cls.timing} · {row.totalStudents} students · 30d avg{' '}
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {row.monthRatePct}%
                      </span>
                    </p>
                    {isDone && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                        Today: <span className="text-emerald-600 dark:text-emerald-400 font-medium">{row.presentToday} P</span> ·{' '}
                        <span className="text-amber-600 dark:text-amber-400 font-medium">{row.lateToday} Lt</span> ·{' '}
                        <span className="text-sky-600 dark:text-sky-400 font-medium">{row.leaveToday} L</span> ·{' '}
                        <span className="text-rose-600 dark:text-rose-400 font-medium">{row.absentToday} A</span>
                      </p>
                    )}
                  </div>

                  <Link
                    to={`/teacher/attendance?classId=${row.classId}`}
                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isDone
                        ? 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        : 'bg-cyan-600 hover:bg-cyan-500 text-white'
                    }`}
                  >
                    <span>{isDone ? 'Edit Today' : 'Take Attendance'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* Today's Timetable & Pending Alerts */}
        <div className="lg:col-span-4 space-y-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              Today’s Lectures
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {dayOfWeek === 0 ? 'Sunday review & test prep schedule' : 'Regular academy timetable'}
            </p>

            {todaySlots.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-4 py-4 border-t border-slate-100 dark:border-slate-800">
                No scheduled lectures for you today. You can still mark extra-class attendance.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800/80">
                {todaySlots.map((slot) => {
                  const cls = scoped.classes.find((c) => c.id === slot.classId);
                  const sub = scoped.subjects.find((s) => s.id === slot.subjectId);
                  return (
                    <li key={slot.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {sub?.name} · {cls?.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {slot.room} · Section {cls?.section}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] font-medium text-cyan-700 dark:text-cyan-400 tabular-nums whitespace-nowrap shrink-0">
                        {slot.startTime}–{slot.endTime}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {lowAttendanceStudents.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-500" />
                  Low Attendance Watch
                </h2>
                <Link
                  to="/teacher/attention"
                  className="text-xs font-medium text-cyan-700 dark:text-cyan-400 hover:underline"
                >
                  All
                </Link>
              </div>
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/80">
                {lowAttendanceStudents.slice(0, 3).map(({ student, summary }) => (
                  <li key={student.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {student.name}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {student.rollNo} · {summary.absent} absences
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                      {summary.ratePct}%
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {pendingLeaves.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-cyan-500" />
                  Awaiting Leave Approval
                </h2>
                <Link
                  to="/teacher/leave-requests"
                  className="text-xs font-medium text-cyan-700 dark:text-cyan-400 hover:underline"
                >
                  Review
                </Link>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2">
                {pendingLeaves.length} student leave application{pendingLeaves.length > 1 ? 's' : ''} awaiting action. Approving automatically updates attendance.
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
