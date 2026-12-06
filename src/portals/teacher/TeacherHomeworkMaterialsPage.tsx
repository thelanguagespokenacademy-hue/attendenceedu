import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  FolderUp,
  MessageCircle,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import { addDaysISO, formatDisplayDate, formatRelativeTime, getTodayISO } from '../../lib/dateUtils';
import { buildHomeworkMissedMessage, buildWhatsAppLink } from '../../lib/whatsapp';
import type { StudyMaterial } from '../../types/domain';
import { EmptyState } from '../../components/ui/Primitives';

/* ─────────────────── 1. HOMEWORK & ASSIGNMENT CHECKING ─────────────────── */

export function TeacherHomeworkPage() {
  const { currentTeacher, scoped, createHomework, checkHomeworkSubmission } = useAcademy();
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

  const [classId, setClassId] = useState(myClasses[0]?.id || '');
  const [subjectId, setSubjectId] = useState(mySubjects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueDate, setDueDate] = useState(addDaysISO(getTodayISO(), 2));
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');

  const [expandedHwId, setExpandedHwId] = useState<string | null>(null);
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});

  const myHomework = useMemo(
    () =>
      scoped.homework
        .filter((h) => myClassIds.includes(h.classId))
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [scoped.homework, myClassIds]
  );

  const handleAssign = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createHomework({
      classId: classId || myClasses[0]?.id || '',
      subjectId: subjectId || mySubjects[0]?.id || '',
      title,
      instructions,
      dueDate,
      attachmentName,
      attachmentUrl,
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Could not assign homework', description: res.error });
      return;
    }
    setTitle('');
    setInstructions('');
    setAttachmentName('');
    setAttachmentUrl('');
    toast({ variant: 'success', title: 'Homework assigned to class' });
  };

  const handleCheck = (subId: string, status: 'checked' | 'revision', studentName: string) => {
    const res = checkHomeworkSubmission(subId, status, feedbackDrafts[subId]);
    if (!res.ok) {
      toast({ variant: 'error', title: 'Update failed', description: res.error });
      return;
    }
    toast({
      variant: status === 'checked' ? 'success' : 'info',
      title: `${studentName}: marked as ${status === 'checked' ? 'Checked' : 'Needs Revision'}`,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Homework & Assignment Checking
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Assign homework with deadlines, review student submissions, and notify parents on WhatsApp if work is overdue.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleAssign}
          className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 sm:p-6 space-y-4 text-xs"
        >
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
            <Plus className="w-4 h-4 text-cyan-500" />
            Assign New Homework
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-500 mb-1">Class</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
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
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              >
                {mySubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Homework Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Exercise 4.2 Numericals 1–10"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            />
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Due Date</label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            />
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Instructions</label>
            <textarea
              rows={3}
              required
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Write clear problem numbers, notebook format, or submission rules…"
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-500 mb-1">Worksheet Name (optional)</label>
              <input
                type="text"
                value={attachmentName}
                onChange={(e) => setAttachmentName(e.target.value)}
                placeholder="Worksheet_Ch4.pdf"
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Resource URL (optional)</label>
              <input
                type="text"
                value={attachmentUrl}
                onChange={(e) => setAttachmentUrl(e.target.value)}
                placeholder="https://…"
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={myClasses.length === 0}
            className="w-full h-10 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold"
          >
            Publish Homework
          </button>
        </form>

        <div className="lg:col-span-8 space-y-4">
          {myHomework.length === 0 ? (
            <EmptyState
              icon={<BookMarked className="w-5 h-5" />}
              title="No homework assigned yet"
              description="Publish your first class assignment on the left to begin collecting and checking submissions."
            />
          ) : (
            myHomework.map((hw) => {
              const cls = scoped.classes.find((c) => c.id === hw.classId);
              const sub = scoped.subjects.find((s) => s.id === hw.subjectId);
              const classStudents = scoped.students.filter(
                (s) => s.classId === hw.classId && s.status === 'active'
              );
              const hwSubs = scoped.submissions.filter((s) => s.homeworkId === hw.id);
              const checkedCount = hwSubs.filter((s) => s.status === 'checked').length;
              const isExpanded = expandedHwId === hw.id;

              return (
                <article
                  key={hw.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden"
                >
                  <div className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
                          {cls?.name} ({cls?.section}) · {sub?.name}
                        </p>
                        <h3 className="text-base font-bold text-slate-950 dark:text-white mt-0.5">
                          {hw.title}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 tabular-nums">
                          Due {formatDisplayDate(hw.dueDate)} · Posted {formatRelativeTime(hw.createdAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <p className="text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                            {hwSubs.length}/{classStudents.length} submitted
                          </p>
                          <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                            {checkedCount} checked
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setExpandedHwId(isExpanded ? null : hw.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          {isExpanded ? (
                            <>
                              Hide Checking <ChevronUp className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              Check Work <ChevronDown className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {hw.instructions}
                    </p>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 bg-slate-50/60 dark:bg-slate-950/30">
                      {classStudents.map((stu) => {
                        const subRec = hwSubs.find((s) => s.studentId === stu.id);
                        const missedMsg = buildHomeworkMissedMessage({
                          academyName: scoped.academy?.name || 'Academy',
                          parentName: stu.parentName,
                          studentName: stu.name,
                          rollNo: stu.rollNo,
                          homeworkTitle: hw.title,
                          dueDateISO: hw.dueDate,
                        });

                        return (
                          <div
                            key={stu.id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-900 dark:text-white">
                                  {stu.name}
                                </span>
                                <span className="font-mono text-slate-500">{stu.rollNo}</span>
                                <span
                                  className={`font-semibold capitalize ${
                                    subRec?.status === 'checked'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : subRec?.status === 'revision'
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : subRec?.status === 'submitted'
                                      ? 'text-cyan-600 dark:text-cyan-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  · {subRec ? subRec.status : 'not submitted'}
                                </span>
                              </div>
                              {subRec ? (
                                <p className="text-slate-600 dark:text-slate-300 mt-1">
                                  “{subRec.note}”
                                  {subRec.attachmentName ? ` · Attachment: ${subRec.attachmentName}` : ''}
                                </p>
                              ) : (
                                <p className="text-slate-500 mt-1">Awaiting student upload.</p>
                              )}
                            </div>

                            {subRec ? (
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <input
                                  type="text"
                                  value={
                                    feedbackDrafts[subRec.id] ?? subRec.teacherFeedback ?? ''
                                  }
                                  onChange={(e) =>
                                    setFeedbackDrafts((prev) => ({
                                      ...prev,
                                      [subRec.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Checking remark…"
                                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-44 outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleCheck(subRec.id, 'checked', stu.name)}
                                  className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  Checked
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCheck(subRec.id, 'revision', stu.name)}
                                  className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 font-semibold"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Revision
                                </button>
                              </div>
                            ) : (
                              <a
                                href={buildWhatsAppLink(stu.parentPhone, missedMsg)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold whitespace-nowrap self-start sm:self-center"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                Remind Parent
                                <ExternalLink className="w-3 h-3 opacity-80" />
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────── 2. LECTURE NOTES & STUDY MATERIAL ─────────────────── */

export function TeacherMaterialsPage() {
  const { currentTeacher, scoped, addStudyMaterial } = useAcademy();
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

  const [classId, setClassId] = useState(myClasses[0]?.id || '');
  const [subjectId, setSubjectId] = useState(mySubjects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [fileType, setFileType] = useState<StudyMaterial['fileType']>('PDF');
  const [fileName, setFileName] = useState('');
  const [fileUrl, setFileUrl] = useState('');

  const myMaterials = useMemo(
    () =>
      scoped.materials
        .filter((m) => myClassIds.includes(m.classId))
        .sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1)),
    [scoped.materials, myClassIds]
  );

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addStudyMaterial({
      classId: classId || myClasses[0]?.id || '',
      subjectId: subjectId || mySubjects[0]?.id || '',
      title,
      description,
      fileType,
      fileName,
      fileUrl,
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Upload failed', description: res.error });
      return;
    }
    setTitle('');
    setDescription('');
    setFileName('');
    setFileUrl('');
    toast({ variant: 'success', title: 'Study material shared with class' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Lecture Notes & Study Material
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Publish revision notes, past papers, slides, and resource links directly to your assigned classes.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleUpload}
          className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 sm:p-6 space-y-4 text-xs"
        >
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
            <FolderUp className="w-4 h-4 text-cyan-500" />
            Upload Study Material
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-500 mb-1">Class</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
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
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              >
                {mySubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Resource Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Chapter 3 Organic Chemistry Formulas"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-500 mb-1">Material Type</label>
              <select
                value={fileType}
                onChange={(e) => setFileType(e.target.value as StudyMaterial['fileType'])}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              >
                <option value="PDF">PDF Notes</option>
                <option value="Past Paper">Past Paper</option>
                <option value="Slides">Lecture Slides</option>
                <option value="Link">Web Resource</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">File Name</label>
              <input
                type="text"
                required
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="Organic_Notes.pdf"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">File / Drive URL</label>
            <input
              type="text"
              value={fileUrl}
              onChange={(e) => setFileUrl(e.target.value)}
              placeholder="https://drive.google.com/… or /notes/ch3.pdf"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            />
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Short Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summary of topics covered…"
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={myClasses.length === 0}
            className="w-full h-10 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold"
          >
            Share with Students
          </button>
        </form>

        <div className="lg:col-span-8 space-y-3">
          {myMaterials.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-5 h-5" />}
              title="No materials uploaded yet"
              description="Upload PDF notes or past papers on the left so students can download them anytime."
            />
          ) : (
            myMaterials.map((mat) => {
              const cls = scoped.classes.find((c) => c.id === mat.classId);
              const sub = scoped.subjects.find((s) => s.id === mat.subjectId);
              return (
                <article
                  key={mat.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                      {mat.fileType} · {cls?.name} ({cls?.section}) · {sub?.name}
                    </p>
                    <h3 className="text-sm font-bold text-slate-950 dark:text-white mt-0.5 truncate">
                      {mat.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      {mat.description}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 mt-1.5">
                      {mat.fileName} · Uploaded {formatRelativeTime(mat.uploadedAt)}
                    </p>
                  </div>
                  {mat.fileUrl && mat.fileUrl !== '#notes' && (
                    <a
                      href={mat.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 whitespace-nowrap"
                    >
                      Open Link
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
