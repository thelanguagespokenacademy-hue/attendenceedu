import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  MessageCircle,
  Plus,
  Save,
  TrendingUp,
} from 'lucide-react';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import { formatDisplayDate, getTodayISO } from '../../lib/dateUtils';
import { buildResultMessage, buildWhatsAppLink } from '../../lib/whatsapp';
import type { TestType } from '../../types/domain';
import { EmptyState } from '../../components/ui/Primitives';

interface DraftMarkRow {
  obtainedMarks: string;
  remarks: string;
}

function calcGrade(pct: number): string {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 50) return 'D';
  return 'F';
}

export function TeacherResultsTestsPage({ mode }: { mode: 'daily' | 'weekly' | 'exam' }) {
  const { currentTeacher, scoped, createTest, saveTestResults } = useAcademy();
  const { toast } = useToast();

  const myClassIds = useMemo(() => currentTeacher?.classIds || [], [currentTeacher]);
  const myClasses = useMemo(
    () => scoped.classes.filter((c) => myClassIds.includes(c.id)),
    [scoped.classes, myClassIds]
  );

  const mySubjects = useMemo(() => {
    if (!currentTeacher) return scoped.subjects;
    const assigned = scoped.subjects.filter((s) => currentTeacher.subjectIds.includes(s.id));
    return assigned.length > 0 ? assigned : scoped.subjects;
  }, [scoped.subjects, currentTeacher]);

  const allowedTypes: TestType[] = useMemo(
    () => (mode === 'daily' ? ['daily'] : mode === 'weekly' ? ['weekly'] : ['monthly', 'final']),
    [mode]
  );

  const matchingTests = useMemo(
    () =>
      scoped.tests
        .filter((t) => myClassIds.includes(t.classId) && allowedTypes.includes(t.type))
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
    [scoped.tests, myClassIds, allowedTypes]
  );

  const [selectedTestId, setSelectedTestId] = useState<string>(matchingTests[0]?.id || '');
  const [showCreator, setShowCreator] = useState(false);

  // Creator form state
  const [newClassId, setNewClassId] = useState(myClasses[0]?.id || '');
  const [newSubjectId, setNewSubjectId] = useState(mySubjects[0]?.id || '');
  const [newType, setNewType] = useState<TestType>(allowedTypes[0]);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(getTodayISO());
  const [newTotalMarks, setNewTotalMarks] = useState(
    mode === 'daily' ? '20' : mode === 'weekly' ? '50' : '100'
  );

  useEffect(() => {
    setNewType(allowedTypes[0]);
    setNewTotalMarks(mode === 'daily' ? '20' : mode === 'weekly' ? '50' : '100');
  }, [allowedTypes, mode]);

  useEffect(() => {
    if (!myClasses.some((c) => c.id === newClassId)) {
      setNewClassId(myClasses[0]?.id || '');
    }
  }, [myClasses, newClassId]);

  useEffect(() => {
    if (!mySubjects.some((s) => s.id === newSubjectId)) {
      setNewSubjectId(mySubjects[0]?.id || '');
    }
  }, [mySubjects, newSubjectId]);

  useEffect(() => {
    if (!matchingTests.some((t) => t.id === selectedTestId)) {
      setSelectedTestId(matchingTests[0]?.id || '');
    }
  }, [matchingTests, selectedTestId]);

  const activeTest = useMemo(
    () => matchingTests.find((t) => t.id === selectedTestId) || null,
    [matchingTests, selectedTestId]
  );

  const classStudents = useMemo(() => {
    if (!activeTest) return [];
    return scoped.students
      .filter((s) => s.classId === activeTest.classId && s.status === 'active')
      .sort((a, b) => a.rollNo.localeCompare(b.rollNo));
  }, [scoped.students, activeTest]);

  const [drafts, setDrafts] = useState<Record<string, DraftMarkRow>>({});

  // Hydrate marks draft whenever selected test or saved testResults change
  useEffect(() => {
    if (!activeTest) {
      setDrafts({});
      return;
    }
    const next: Record<string, DraftMarkRow> = {};
    classStudents.forEach((stu) => {
      const existing = scoped.testResults.find(
        (r) => r.testId === activeTest.id && r.studentId === stu.id
      );
      next[stu.id] = {
        obtainedMarks: existing ? String(existing.obtainedMarks) : '',
        remarks: existing?.remarks || '',
      };
    });
    setDrafts(next);
  }, [activeTest, classStudents, scoped.testResults]);

  const handleCreateTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassId || !newSubjectId) {
      toast({ variant: 'error', title: 'Select a class and subject first.' });
      return;
    }
    const total = Math.max(1, Number(newTotalMarks) || 20);
    const res = createTest({
      classId: newClassId,
      subjectId: newSubjectId,
      type: newType,
      title: newTitle,
      date: newDate,
      totalMarks: total,
    });
    if (!res.ok || !res.test) {
      toast({ variant: 'error', title: 'Could not create assessment', description: res.error });
      return;
    }
    setSelectedTestId(res.test.id);
    setNewTitle('');
    setShowCreator(false);
    toast({
      variant: 'success',
      title: 'Assessment created',
      description: `${res.test.title} (${res.test.totalMarks} marks) is ready for score entry.`,
    });
  };

  const handleSaveAllMarks = () => {
    if (!activeTest) return;
    const entries = classStudents
      .filter((stu) => drafts[stu.id]?.obtainedMarks !== '' && drafts[stu.id]?.obtainedMarks !== undefined)
      .map((stu) => ({
        studentId: stu.id,
        obtainedMarks: Math.min(
          activeTest.totalMarks,
          Math.max(0, Number(drafts[stu.id].obtainedMarks) || 0)
        ),
        remarks: drafts[stu.id].remarks,
      }));

    if (entries.length === 0) {
      toast({ variant: 'error', title: 'Enter marks for at least one student before saving.' });
      return;
    }

    const res = saveTestResults(activeTest.id, entries);
    if (!res.ok) {
      toast({ variant: 'error', title: 'Save failed', description: res.error });
      return;
    }
    toast({
      variant: 'success',
      title: `Saved marks for ${entries.length} student(s)`,
      description: 'Percentages, grades, and student/parent scorecards updated immediately.',
    });
  };

  const activeSubject = activeTest
    ? scoped.subjects.find((s) => s.id === activeTest.subjectId)
    : null;
  const activeClass = activeTest
    ? scoped.classes.find((c) => c.id === activeTest.classId)
    : null;

  const stats = useMemo(() => {
    if (!activeTest || classStudents.length === 0) return { avgPct: 0, graded: 0, topScore: 0 };
    let sumPct = 0;
    let graded = 0;
    let top = 0;
    classStudents.forEach((stu) => {
      const raw = drafts[stu.id]?.obtainedMarks;
      if (raw !== '' && raw !== undefined && !Number.isNaN(Number(raw))) {
        const val = Math.min(activeTest.totalMarks, Math.max(0, Number(raw)));
        const pct = (val / activeTest.totalMarks) * 100;
        sumPct += pct;
        graded += 1;
        if (val > top) top = val;
      }
    });
    return {
      avgPct: graded ? Math.round((sumPct / graded) * 10) / 10 : 0,
      graded,
      topScore: top,
    };
  }, [activeTest, classStudents, drafts]);

  const heading =
    mode === 'daily'
      ? 'Daily Class Results'
      : mode === 'weekly'
      ? 'Weekly Tests & Auto-Grading'
      : 'Monthly & Final Exams';

  const subtitle =
    mode === 'daily'
      ? 'Record quick daily quiz, oral check, and classwork marks with short remarks synced to parents.'
      : mode === 'weekly'
      ? 'Create weekly assessments, enter spreadsheet marks, and auto-compute percentage and grade.'
      : 'Manage formal monthly evaluations and term final examinations for your assigned batches.';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            {heading}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreator((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {showCreator ? 'Close Form' : mode === 'daily' ? 'New Daily Quiz' : mode === 'weekly' ? 'New Weekly Test' : 'New Exam'}
        </button>
      </div>

      {showCreator && (
        <form
          onSubmit={handleCreateTest}
          className="rounded-2xl border border-cyan-500/30 bg-white dark:bg-[#0D1322] p-5 sm:p-6 space-y-4 text-xs"
        >
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
            Create {mode === 'daily' ? 'Daily Quiz / Assessment' : mode === 'weekly' ? 'Weekly Test' : 'Monthly / Final Exam'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-500 mb-1">Class / Section</label>
              <select
                value={newClassId}
                onChange={(e) => setNewClassId(e.target.value)}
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
              <label className="block text-slate-500 mb-1">Subject</label>
              <select
                value={newSubjectId}
                onChange={(e) => setNewSubjectId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              >
                {mySubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
            {mode === 'exam' && (
              <div>
                <label className="block text-slate-500 mb-1">Exam Type</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as TestType)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
                >
                  <option value="monthly">Monthly Test</option>
                  <option value="final">Final Term Exam</option>
                </select>
              </div>
            )}
            <div>
              <label className="block text-slate-500 mb-1">Assessment Title</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={
                  mode === 'daily'
                    ? 'e.g. Ch.4 Stoichiometry Quick Quiz'
                    : mode === 'weekly'
                    ? 'e.g. Week 4 Electrostatics Test'
                    : 'e.g. October Monthly Grand Test'
                }
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Date</label>
              <input
                type="date"
                required
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Total Marks</label>
              <input
                type="number"
                min={1}
                max={1000}
                required
                value={newTotalMarks}
                onChange={(e) => setNewTotalMarks(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreator(false)}
              className="px-4 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 h-9 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold"
            >
              Create & Open Marks Sheet
            </button>
          </div>
        </form>
      )}

      {matchingTests.length === 0 ? (
        <EmptyState
          icon={mode === 'weekly' ? <TrendingUp className="w-5 h-5" /> : <ClipboardList className="w-5 h-5" />}
          title={`No ${mode} assessments yet`}
          description="Use the button above to schedule an assessment and begin entering student marks."
        />
      ) : (
        <>
          {/* Assessment Switcher + Quick Stats */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Select Assessment
              </label>
              <select
                value={selectedTestId}
                onChange={(e) => setSelectedTestId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-sm font-medium outline-none"
              >
                {matchingTests.map((t) => {
                  const cls = scoped.classes.find((c) => c.id === t.classId);
                  const sub = scoped.subjects.find((s) => s.id === t.subjectId);
                  return (
                    <option key={t.id} value={t.id}>
                      {t.title} — {cls?.name} ({sub?.name}) · {formatDisplayDate(t.date)}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="lg:col-span-6 grid grid-cols-3 gap-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
                <p className="text-xs text-slate-500">Entries</p>
                <p className="text-xl font-bold font-mono tabular-nums mt-1 text-slate-950 dark:text-white">
                  {stats.graded}/{classStudents.length}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
                <p className="text-xs text-slate-500">Class Avg</p>
                <p className="text-xl font-bold font-mono tabular-nums mt-1 text-cyan-700 dark:text-cyan-400">
                  {stats.graded ? `${stats.avgPct}%` : '—'}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4">
                <p className="text-xs text-slate-500">Highest</p>
                <p className="text-xl font-bold font-mono tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
                  {stats.graded ? `${stats.topScore}/${activeTest?.totalMarks}` : '—'}
                </p>
              </div>
            </div>
          </div>

          {/* Marks Entry Spreadsheet */}
          {activeTest && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                    {activeTest.title} · Max {activeTest.totalMarks} Marks
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {activeClass?.name} ({activeClass?.section}) · {activeSubject?.name} ·{' '}
                    {formatDisplayDate(activeTest.date)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSaveAllMarks}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Marks Sheet
                </button>
              </div>

              {classStudents.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No active students enrolled in this class yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <th className="py-3 px-5">Student</th>
                        <th className="py-3 px-4 w-36">Obtained / {activeTest.totalMarks}</th>
                        <th className="py-3 px-4 text-right w-24">%</th>
                        <th className="py-3 px-4 text-center w-20">Grade</th>
                        <th className="py-3 px-4">Teacher Remark</th>
                        <th className="py-3 px-5 text-right">Parent Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                      {classStudents.map((stu) => {
                        const row = drafts[stu.id] || { obtainedMarks: '', remarks: '' };
                        const hasNum = row.obtainedMarks !== '' && !Number.isNaN(Number(row.obtainedMarks));
                        const val = hasNum
                          ? Math.min(activeTest.totalMarks, Math.max(0, Number(row.obtainedMarks)))
                          : 0;
                        const pct = hasNum
                          ? Math.round((val / activeTest.totalMarks) * 1000) / 10
                          : null;
                        const grade = pct !== null ? calcGrade(pct) : '—';
                        const gradeTone =
                          grade === 'A+' || grade === 'A'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : grade === 'B' || grade === 'C'
                            ? 'text-cyan-600 dark:text-cyan-400'
                            : grade === 'D'
                            ? 'text-amber-600 dark:text-amber-400'
                            : grade === 'F'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-400';

                        const waMsg = hasNum
                          ? buildResultMessage({
                              academyName: scoped.academy?.name || 'Academy',
                              parentName: stu.parentName,
                              studentName: stu.name,
                              rollNo: stu.rollNo,
                              testTitle: activeTest.title,
                              subjectName: activeSubject?.name || 'Subject',
                              obtained: val,
                              total: activeTest.totalMarks,
                              grade,
                              remark: row.remarks,
                            })
                          : '';

                        return (
                          <tr
                            key={stu.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                          >
                            <td className="py-3 px-5">
                              <p className="font-semibold text-slate-900 dark:text-white text-sm">
                                {stu.name}
                              </p>
                              <p className="font-mono text-[11px] text-slate-500">
                                {stu.rollNo} · {stu.parentName}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <input
                                type="number"
                                min={0}
                                max={activeTest.totalMarks}
                                step="0.5"
                                value={row.obtainedMarks}
                                onChange={(e) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [stu.id]: { ...row, obtainedMarks: e.target.value },
                                  }))
                                }
                                placeholder="0"
                                className="w-24 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono text-sm font-semibold tabular-nums outline-none focus:border-cyan-500"
                              />
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                              {pct !== null ? `${pct}%` : '—'}
                            </td>
                            <td className={`py-3 px-4 text-center font-mono font-bold text-sm ${gradeTone}`}>
                              {grade}
                            </td>
                            <td className="py-3 px-4 min-w-[200px]">
                              <input
                                type="text"
                                value={row.remarks}
                                onChange={(e) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [stu.id]: { ...row, remarks: e.target.value },
                                  }))
                                }
                                placeholder="Short parent/student remark…"
                                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none focus:border-cyan-500"
                              />
                            </td>
                            <td className="py-3 px-5 text-right">
                              {hasNum ? (
                                <a
                                  href={buildWhatsAppLink(stu.parentPhone, waMsg)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  Send
                                  <ExternalLink className="w-3 h-3 opacity-80" />
                                </a>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-500" />
                  Grades: A+ (90%+), A (80%+), B (70%+), C (60%+), D (50%+), F (&lt;50%)
                </span>
                <span>Click “Save Marks Sheet” to sync with Student & Admin portals.</span>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
