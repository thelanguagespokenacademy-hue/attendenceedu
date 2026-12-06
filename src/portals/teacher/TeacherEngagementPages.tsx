import React, { useMemo, useState } from 'react';
import {
  Award,
  Download,
  ExternalLink,
  Megaphone,
  MessageCircle,
  Pin,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import { addDaysISO, formatDisplayDate, formatRelativeTime, getTodayISO } from '../../lib/dateUtils';
import { computeSummary } from '../../lib/attendanceStats';
import { downloadAttendancePDF, downloadCSV } from '../../lib/exporters';
import {
  buildAbsentMessage,
  buildHomeworkMissedMessage,
  buildLowAttendanceMessage,
  buildResultMessage,
  buildWhatsAppLink,
} from '../../lib/whatsapp';
import { EmptyState } from '../../components/ui/Primitives';

/* ─────────────────── 1. STUDENT PROGRESS & CLASS REPORTS (PDF) ─────────────────── */

export function TeacherReportsPage() {
  const { currentTeacher, scoped } = useAcademy();
  const { toast } = useToast();

  const myClassIds = useMemo(() => currentTeacher?.classIds || [], [currentTeacher]);
  const myClasses = useMemo(
    () => scoped.classes.filter((c) => myClassIds.includes(c.id)),
    [scoped.classes, myClassIds]
  );

  const [classId, setClassId] = useState(myClasses[0]?.id || '');
  const [periodDays, setPeriodDays] = useState<7 | 30>(30);
  const [tab, setTab] = useState<'class' | 'student'>('class');

  const today = getTodayISO();
  const startISO = addDaysISO(today, -periodDays);

  const studentsInClass = useMemo(
    () =>
      scoped.students
        .filter((s) => s.classId === classId && s.status === 'active')
        .sort((a, b) => a.rollNo.localeCompare(b.rollNo)),
    [scoped.students, classId]
  );

  const [selectedStudentId, setSelectedStudentId] = useState(studentsInClass[0]?.id || '');

  const classRows = useMemo(() => {
    return studentsInClass.map((stu) => {
      const attRecs = scoped.attendance.filter(
        (r) => r.studentId === stu.id && r.date >= startISO && r.date <= today
      );
      const attSummary = computeSummary(attRecs);
      const results = scoped.testResults.filter((r) => r.studentId === stu.id);
      const avgMarks = results.length
        ? Math.round((results.reduce((s, r) => s + r.percentage, 0) / results.length) * 10) / 10
        : null;
      const xp = scoped.pointsLedger
        .filter((p) => p.studentId === stu.id)
        .reduce((s, p) => s + p.points, 0);
      return { stu, attSummary, avgMarks, testCount: results.length, xp };
    });
  }, [studentsInClass, scoped.attendance, scoped.testResults, scoped.pointsLedger, startISO, today]);

  const activeClass = myClasses.find((c) => c.id === classId) || myClasses[0];

  const handleExportPDF = () => {
    if (!scoped.academy || !activeClass) return;
    const avgAtt = classRows.length
      ? Math.round((classRows.reduce((s, r) => s + r.attSummary.ratePct, 0) / classRows.length) * 10) / 10
      : 0;
    const gradedRows = classRows.filter((r) => r.avgMarks !== null);
    const avgScore = gradedRows.length
      ? Math.round(
          (gradedRows.reduce((s, r) => s + (r.avgMarks || 0), 0) / gradedRows.length) * 10
        ) / 10
      : 0;

    downloadAttendancePDF({
      academy: scoped.academy,
      title: `${activeClass.name} (${activeClass.section}) — ${periodDays === 7 ? 'Weekly' : 'Monthly'} Academic Report`,
      subtitle: `Period: ${formatDisplayDate(startISO)} to ${formatDisplayDate(today)} · Faculty: ${currentTeacher?.name || 'Teacher'}`,
      summaryItems: [
        { label: 'Active Students', value: String(classRows.length) },
        { label: 'Avg Attendance', value: `${avgAtt}%` },
        { label: 'Avg Test Score', value: `${avgScore}%` },
      ],
      headers: ['Roll No', 'Student Name', 'Attendance %', 'Present/Total', 'Tests Taken', 'Avg Marks %', 'XP Points'],
      rows: classRows.map((r) => [
        r.stu.rollNo,
        r.stu.name,
        `${r.attSummary.ratePct}%`,
        `${r.attSummary.present + r.attSummary.late}/${r.attSummary.total}`,
        r.testCount,
        r.avgMarks !== null ? `${r.avgMarks}%` : '—',
        r.xp,
      ]),
      filename: `EduLink_${activeClass.name.replace(/\s+/g, '_')}_${periodDays}d_Report`,
    });
    toast({ variant: 'success', title: 'Class report PDF downloaded' });
  };

  const handleExportCSV = () => {
    if (!activeClass) return;
    downloadCSV(
      `EduLink_${activeClass.name.replace(/\s+/g, '_')}_Report`,
      ['Roll No', 'Student', 'Attendance %', 'Present', 'Absent', 'Tests', 'Avg Marks %', 'XP'],
      classRows.map((r) => [
        r.stu.rollNo,
        r.stu.name,
        r.attSummary.ratePct,
        r.attSummary.present,
        r.attSummary.absent,
        r.testCount,
        r.avgMarks ?? '',
        r.xp,
      ])
    );
    toast({ variant: 'success', title: 'Class report CSV exported' });
  };

  const focusedStudent =
    studentsInClass.find((s) => s.id === selectedStudentId) || studentsInClass[0] || null;
  const focusedResults = useMemo(() => {
    if (!focusedStudent) return [];
    return scoped.testResults
      .filter((r) => r.studentId === focusedStudent.id)
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }, [scoped.testResults, focusedStudent]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Student Progress & Class Reports
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Review individual student progress cards with teacher remarks or export weekly and monthly class reports (PDF/CSV).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Class PDF
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value);
              const firstStu = scoped.students.find((s) => s.classId === e.target.value);
              setSelectedStudentId(firstStu?.id || '');
            }}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-medium outline-none"
          >
            {myClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.section})
              </option>
            ))}
          </select>

          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setPeriodDays(7)}
              className={`px-3 py-1 rounded-lg font-medium ${
                periodDays === 7 ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs' : 'text-slate-500'
              }`}
            >
              Weekly (7d)
            </button>
            <button
              type="button"
              onClick={() => setPeriodDays(30)}
              className={`px-3 py-1 rounded-lg font-medium ${
                periodDays === 30 ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs' : 'text-slate-500'
              }`}
            >
              Monthly (30d)
            </button>
          </div>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => setTab('class')}
            className={`px-3 py-1 rounded-lg font-medium ${
              tab === 'class' ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs' : 'text-slate-500'
            }`}
          >
            Class Consolidated Table
          </button>
          <button
            type="button"
            onClick={() => setTab('student')}
            className={`px-3 py-1 rounded-lg font-medium ${
              tab === 'student' ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs' : 'text-slate-500'
            }`}
          >
            Student Progress Card
          </button>
        </div>
      </div>

      {classRows.length === 0 ? (
        <EmptyState
          icon={<Award className="w-5 h-5" />}
          title="No students in selected class"
          description="Select another assigned class or wait for Admin admissions."
        />
      ) : tab === 'class' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5">Student</th>
                  <th className="py-3.5 px-4 text-right">Attendance</th>
                  <th className="py-3.5 px-4 text-right">Tests Taken</th>
                  <th className="py-3.5 px-4 text-right">Avg Score</th>
                  <th className="py-3.5 px-4 text-right">XP Points</th>
                  <th className="py-3.5 px-5 text-right">Card</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {classRows.map((row) => (
                  <tr
                    key={row.stu.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white">
                        {row.stu.name}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">{row.stu.rollNo}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-cyan-700 dark:text-cyan-400">
                      {row.attSummary.ratePct}% ({row.attSummary.present + row.attSummary.late}/
                      {row.attSummary.total})
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {row.testCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {row.avgMarks !== null ? `${row.avgMarks}%` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                      {row.xp} XP
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStudentId(row.stu.id);
                          setTab('student');
                        }}
                        className="text-cyan-700 dark:text-cyan-400 font-semibold hover:underline whitespace-nowrap"
                      >
                        View Card →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        focusedStudent && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Student</label>
                <select
                  value={focusedStudent.id}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-sm font-semibold outline-none"
                >
                  {studentsInClass.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.rollNo})
                    </option>
                  ))}
                </select>
              </div>
              <a
                href={buildWhatsAppLink(
                  focusedStudent.parentPhone,
                  `Assalam-o-Alaikum ${focusedStudent.parentName},\nProgress Summary for *${focusedStudent.name}* (${focusedStudent.rollNo}) at *${scoped.academy?.name}*:\n- Attendance (${periodDays}d): ${classRows.find((r) => r.stu.id === focusedStudent.id)?.attSummary.ratePct ?? 0}%\n- Average Test Score: ${classRows.find((r) => r.stu.id === focusedStudent.id)?.avgMarks ?? 'N/A'}%\n- Appreciation Points: ${classRows.find((r) => r.stu.id === focusedStudent.id)?.xp ?? 0} XP\nRegards,\n${currentTeacher?.name || 'Teacher'}`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap self-start sm:self-center"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Share Progress on WhatsApp
                <ExternalLink className="w-3 h-3 opacity-80" />
              </a>
            </div>

            {focusedResults.length === 0 ? (
              <EmptyState
                icon={<Award className="w-5 h-5" />}
                title="No test marks recorded yet"
                description="Once you enter daily quizzes or weekly test marks for this student, they will appear here with remarks."
              />
            ) : (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] divide-y divide-slate-100 dark:divide-slate-800/80">
                {focusedResults.map((res) => {
                  const test = scoped.tests.find((t) => t.id === res.testId);
                  const sub = scoped.subjects.find((s) => s.id === res.subjectId);
                  return (
                    <div key={res.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                          {sub?.name} · {test?.type.toUpperCase()} · {test ? formatDisplayDate(test.date) : ''}
                        </p>
                        <h3 className="text-sm font-bold text-slate-950 dark:text-white mt-0.5">
                          {test?.title || 'Assessment'}
                        </h3>
                        {res.remarks && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                            Remark: “{res.remarks}”
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {res.obtainedMarks}/{res.totalMarks}
                        </span>
                        <span className="text-xs text-slate-500">{res.percentage}%</span>
                        <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {res.grade}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}

/* ─────────────────── 2. PARENT WHATSAPP MESSAGES ─────────────────── */

export function TeacherMessagesPage() {
  const { currentTeacher, scoped, recordAdHocAbsentAlert } = useAcademy();
  const { toast } = useToast();

  const myClassIds = useMemo(() => currentTeacher?.classIds || [], [currentTeacher]);
  const myStudents = useMemo(
    () =>
      scoped.students
        .filter((s) => myClassIds.includes(s.classId) && s.status === 'active')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [scoped.students, myClassIds]
  );

  const [studentId, setStudentId] = useState(myStudents[0]?.id || '');
  const [template, setTemplate] = useState<'absent' | 'result' | 'homework' | 'praise'>('absent');
  const [customNote, setCustomNote] = useState('');

  const stu = myStudents.find((s) => s.id === studentId) || myStudents[0] || null;
  const cls = stu ? scoped.classes.find((c) => c.id === stu.classId) : null;
  const today = getTodayISO();

  const latestResult = useMemo(() => {
    if (!stu) return null;
    return scoped.testResults
      .filter((r) => r.studentId === stu.id)
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0] || null;
  }, [scoped.testResults, stu]);

  const generatedMessage = useMemo(() => {
    if (!stu || !scoped.academy) return '';
    if (template === 'absent') {
      return buildAbsentMessage(
        {
          academyName: scoped.academy.name,
          academyUrduName: scoped.academy.urduName,
          parentName: stu.parentName,
          studentName: stu.name,
          rollNo: stu.rollNo,
          className: cls ? `${cls.name} (${cls.section})` : 'Class',
          dateISO: today,
          remark: customNote,
        },
        'english'
      );
    }
    if (template === 'result') {
      const test = latestResult ? scoped.tests.find((t) => t.id === latestResult.testId) : null;
      const sub = latestResult ? scoped.subjects.find((s) => s.id === latestResult.subjectId) : null;
      return buildResultMessage({
        academyName: scoped.academy.name,
        parentName: stu.parentName,
        studentName: stu.name,
        rollNo: stu.rollNo,
        testTitle: test?.title || 'Recent Class Assessment',
        subjectName: sub?.name || 'Subject',
        obtained: latestResult?.obtainedMarks ?? 0,
        total: latestResult?.totalMarks ?? 100,
        grade: latestResult?.grade || 'A',
        remark: customNote || latestResult?.remarks,
      });
    }
    if (template === 'homework') {
      return buildHomeworkMissedMessage({
        academyName: scoped.academy.name,
        parentName: stu.parentName,
        studentName: stu.name,
        rollNo: stu.rollNo,
        homeworkTitle: customNote || 'Assigned Chapter Practice',
        dueDateISO: today,
      });
    }
    return `Assalam-o-Alaikum ${stu.parentName},\nAppreciation Note from *${scoped.academy.name}*: We are pleased to share that *${stu.name}* (Roll #${stu.rollNo}) showed commendable focus and discipline in class today.${
      customNote ? `\nNote: ${customNote}` : ''
    }\nRegards,\n${currentTeacher?.name || 'Class Teacher'}`;
  }, [stu, cls, scoped.academy, scoped.tests, scoped.subjects, latestResult, template, customNote, today, currentTeacher]);

  const lowAttendanceQuick = useMemo(() => {
    const start = addDaysISO(today, -30);
    const minPct = scoped.academy?.minAttendancePct || 75;
    return myStudents
      .map((s) => ({
        stu: s,
        sum: computeSummary(scoped.attendance.filter((r) => r.studentId === s.id && r.date >= start)),
      }))
      .filter((x) => x.sum.total >= 5 && x.sum.ratePct < minPct)
      .slice(0, 5);
  }, [myStudents, scoped.attendance, scoped.academy, today]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Message Parents (WhatsApp)
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Send pre-filled WhatsApp updates to parents for attendance, test marks, homework follow-ups, or praise.
        </p>
      </div>

      {myStudents.length === 0 ? (
        <EmptyState
          icon={<MessageCircle className="w-5 h-5" />}
          title="No students found"
          description="Once students are enrolled in your assigned classes, their parent WhatsApp contacts appear here."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4 text-xs">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              Compose Parent Message
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-500 mb-1">Student & Parent</label>
                <select
                  value={stu?.id || ''}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
                >
                  {myStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.rollNo}) — {s.parentPhone}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Template</label>
                <select
                  value={template}
                  onChange={(e) => setTemplate(e.target.value as typeof template)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
                >
                  <option value="absent">Absent Notice</option>
                  <option value="result">Latest Test Result Update</option>
                  <option value="homework">Homework Missed Reminder</option>
                  <option value="praise">Appreciation / Good Conduct</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Additional Remark / Topic</label>
              <input
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Optional note appended to template…"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1">WhatsApp Message Preview</label>
              <pre className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">
                {generatedMessage}
              </pre>
            </div>

            {stu && (
              <div className="flex justify-end">
                <a
                  href={buildWhatsAppLink(stu.parentPhone, generatedMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    recordAdHocAbsentAlert(stu.id, today, 'english', generatedMessage);
                    toast({
                      variant: 'success',
                      title: 'WhatsApp composer opened & logged',
                      description: `Prepared message for ${stu.parentName}.`,
                    });
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  Open WhatsApp ({stu.parentPhone})
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              Quick Follow-Up Queue
            </h2>
            {lowAttendanceQuick.length === 0 ? (
              <p className="text-xs text-slate-500">
                No students in your classes currently fall below the academy minimum attendance rate.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {lowAttendanceQuick.map(({ stu: s, sum }) => {
                  const c = scoped.classes.find((cl) => cl.id === s.classId);
                  const msg = buildLowAttendanceMessage({
                    academyName: scoped.academy?.name || 'Academy',
                    parentName: s.parentName,
                    studentName: s.name,
                    rollNo: s.rollNo,
                    className: c ? `${c.name} (${c.section})` : 'Class',
                    attendancePct: sum.ratePct,
                    minPct: scoped.academy?.minAttendancePct || 75,
                  });
                  return (
                    <li key={s.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">
                          {s.name} ({sum.ratePct}%)
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {s.parentName} · {s.parentPhone}
                        </p>
                      </div>
                      <a
                        href={buildWhatsAppLink(s.parentPhone, msg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shrink-0"
                      >
                        Notify <ExternalLink className="w-3 h-3" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────── 3. CLASS ANNOUNCEMENTS ─────────────────── */

export function TeacherNoticesPage() {
  const { currentUser, currentTeacher, scoped, createNotice, deleteNotice } = useAcademy();
  const { toast } = useToast();

  const myClassIds = useMemo(() => currentTeacher?.classIds || [], [currentTeacher]);
  const myClasses = useMemo(
    () => scoped.classes.filter((c) => myClassIds.includes(c.id)),
    [scoped.classes, myClassIds]
  );

  const [classId, setClassId] = useState(myClasses[0]?.id || '');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [pinned, setPinned] = useState(false);

  const visibleNotices = useMemo(
    () =>
      scoped.notices
        .filter(
          (n) =>
            n.audience === 'all' ||
            n.audience === 'teachers' ||
            (n.audience === 'class' && n.classId && myClassIds.includes(n.classId))
        )
        .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (a.createdAt < b.createdAt ? 1 : -1)),
    [scoped.notices, myClassIds]
  );

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createNotice({
      title,
      body,
      audience: 'class',
      classId: classId || myClasses[0]?.id,
      pinned,
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Could not publish announcement', description: res.error });
      return;
    }
    setTitle('');
    setBody('');
    setPinned(false);
    toast({ variant: 'success', title: 'Class announcement posted' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Class Announcements & Circulars
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Post extra-class timings, test syllabi, or reminders directly to students in your assigned classes.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handlePublish}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4 text-xs"
        >
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-cyan-500" />
            New Class Notice
          </h2>

          <div>
            <label className="block text-slate-500 mb-1">Target Class</label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            >
              {myClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.section})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Headline</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Saturday Numerical Revision Session"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            />
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Message</label>
            <textarea
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share syllabus chapters, room numbers, or arrival instructions…"
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="rounded border-slate-300"
            />
            Pin notice to top of class feed
          </label>

          <button
            type="submit"
            disabled={myClasses.length === 0}
            className="w-full h-10 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Publish Announcement
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {visibleNotices.length === 0 ? (
            <EmptyState
              icon={<Megaphone className="w-5 h-5" />}
              title="No announcements yet"
              description="Post your first class circular on the left."
            />
          ) : (
            visibleNotices.map((notice) => {
              const cls = notice.classId ? scoped.classes.find((c) => c.id === notice.classId) : null;
              const isAuthor = notice.authorUserId === currentUser?.id;
              return (
                <article
                  key={notice.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-cyan-700 dark:text-cyan-400 font-semibold">
                        {notice.pinned && <Pin className="w-3.5 h-3.5" />}
                        <span>
                          {notice.audience === 'class' && cls
                            ? `${cls.name} (${cls.section})`
                            : notice.audience === 'teachers'
                            ? 'Faculty Circular'
                            : 'Academy-Wide'}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-950 dark:text-white mt-0.5">
                        {notice.title}
                      </h3>
                    </div>
                    {isAuthor && (
                      <button
                        type="button"
                        onClick={() => {
                          deleteNotice(notice.id);
                          toast({ variant: 'info', title: 'Notice removed' });
                        }}
                        aria-label="Delete announcement"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {notice.body}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Posted by {notice.authorName} · {formatRelativeTime(notice.createdAt)}
                  </p>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────── 4. BADGES & STUDENT POINTS ─────────────────── */

const PRESET_BADGES = [
  { title: 'Star Performer', points: 50 },
  { title: '100% Punctual', points: 30 },
  { title: 'Homework Champion', points: 25 },
  { title: 'Top Weekly Scorer', points: 40 },
  { title: 'Class Participation', points: 15 },
];

export function TeacherBadgesPage() {
  const { currentTeacher, scoped, awardStudentPoints } = useAcademy();
  const { toast } = useToast();

  const myClassIds = useMemo(() => currentTeacher?.classIds || [], [currentTeacher]);
  const myStudents = useMemo(
    () =>
      scoped.students
        .filter((s) => myClassIds.includes(s.classId) && s.status === 'active')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [scoped.students, myClassIds]
  );

  const [studentId, setStudentId] = useState(myStudents[0]?.id || '');
  const [badgeTitle, setBadgeTitle] = useState(PRESET_BADGES[0].title);
  const [points, setPoints] = useState(String(PRESET_BADGES[0].points));
  const [reason, setReason] = useState('Consistent effort and high test preparation');

  const classPointsFeed = useMemo(
    () =>
      scoped.pointsLedger
        .filter((p) => myClassIds.includes(p.classId))
        .sort((a, b) => (a.awardedAt < b.awardedAt ? 1 : -1)),
    [scoped.pointsLedger, myClassIds]
  );

  const handleAward = (e: React.FormEvent) => {
    e.preventDefault();
    const res = awardStudentPoints({
      studentId: studentId || myStudents[0]?.id || '',
      points: Number(points) || 20,
      badgeTitle,
      reason,
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Could not award points', description: res.error });
      return;
    }
    toast({
      variant: 'success',
      title: `Awarded +${points} XP (${badgeTitle})`,
      description: 'Updated immediately on the student dashboard & class leaderboard.',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Student Badges & Appreciation Points
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Motivate learners by awarding XP points and achievement badges that appear on their dashboard and class leaderboard.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleAward}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4 text-xs"
        >
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            Award Badge / XP Points
          </h2>

          <div>
            <label className="block text-slate-500 mb-1">Student</label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            >
              {myStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.rollNo})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Quick Badge Preset</label>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_BADGES.map((b) => (
                <button
                  key={b.title}
                  type="button"
                  onClick={() => {
                    setBadgeTitle(b.title);
                    setPoints(String(b.points));
                  }}
                  className={`px-2.5 py-1.5 rounded-xl border font-medium transition-colors ${
                    badgeTitle === b.title
                      ? 'bg-cyan-600 border-cyan-500 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {b.title} (+{b.points})
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-500 mb-1">Badge Title</label>
              <input
                type="text"
                value={badgeTitle}
                onChange={(e) => setBadgeTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">XP Points (1–500)</label>
              <input
                type="number"
                min={1}
                max={500}
                required
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Reason / Citation</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={myStudents.length === 0}
            className="w-full h-10 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold"
          >
            Award Points & Badge
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {classPointsFeed.length === 0 ? (
            <EmptyState
              icon={<Award className="w-5 h-5" />}
              title="No badges awarded yet"
              description="Recognize top scorers or punctual learners on the left."
            />
          ) : (
            classPointsFeed.map((entry) => (
              <article
                key={entry.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4 sm:p-5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                      {entry.studentName || 'Student'}
                    </h3>
                    {entry.rollNo && (
                      <span className="font-mono text-xs text-slate-500">{entry.rollNo}</span>
                    )}
                    {entry.badgeTitle && (
                      <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                        · {entry.badgeTitle}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{entry.reason}</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Awarded by {entry.awardedByName} · {formatRelativeTime(entry.awardedAt)}
                  </p>
                </div>
                <span className="font-mono text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                  +{entry.points} XP
                </span>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
