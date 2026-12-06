import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Download,
  ExternalLink,
  Megaphone,
  Pin,
  Send,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import { formatDisplayDate, formatRelativeTime, getTodayISO } from '../../lib/dateUtils';
import { downloadCertificatePDF } from '../../lib/exporters';
import { QrThumbnail } from '../admin/AdminCertificatesPage';
import { EmptyState } from '../../components/ui/Primitives';

/* ─────────────────── 1. STUDENT CERTIFICATES (WITH QR) ─────────────────── */

export function StudentCertificatesPage() {
  const { currentStudent, scoped } = useAcademy();

  const studentClass = useMemo(
    () => scoped.classes.find((c) => c.id === currentStudent?.classId) || null,
    [scoped.classes, currentStudent]
  );

  const myCertificates = useMemo(() => {
    if (!currentStudent) return [];
    return scoped.certificates
      .filter((c) => c.studentId === currentStudent.id)
      .sort((a, b) => (a.issuedAt < b.issuedAt ? 1 : -1));
  }, [scoped.certificates, currentStudent]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          My Certificates (QR Verified)
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Download or print your verified course completion, academic excellence, and regular attendance certificates.
        </p>
      </div>

      {myCertificates.length === 0 ? (
        <EmptyState
          icon={<Award className="w-5 h-5" />}
          title="No certificates issued yet"
          description="Certificates awarded by your Principal or Academy Admin will appear here with downloadable QR PDFs."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {myCertificates.map((cert) => {
            const verifyPath = `/verify/${encodeURIComponent(cert.qrCode)}`;
            const fullVerifyUrl = `${window.location.origin}${verifyPath}`;
            return (
              <article
                key={cert.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 flex items-start gap-4 justify-between"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <QrThumbnail value={fullVerifyUrl} size={76} />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span className="font-mono">{cert.qrCode}</span>
                    </p>
                    <h2 className="text-base font-bold text-slate-950 dark:text-white mt-0.5">
                      {cert.title}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Issued {formatDisplayDate(cert.issuedAt)} · Signed by{' '}
                      {cert.signatureName || 'Principal'}
                    </p>
                    {cert.remarks && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5">
                        {cert.remarks}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 mt-4">
                      <button
                        type="button"
                        onClick={() => {
                          if (!scoped.academy || !currentStudent) return;
                          void downloadCertificatePDF({
                            academy: scoped.academy,
                            qrCode: cert.qrCode,
                            verifyUrl: fullVerifyUrl,
                            title: cert.title,
                            categoryLabel:
                              cert.category === 'attendance'
                                ? 'Regular Attendance Award'
                                : cert.category === 'completion'
                                ? 'Course Completion Certificate'
                                : 'Merit & Achievement Award',
                            studentName: currentStudent.name,
                            rollNo: currentStudent.rollNo,
                            className: studentClass
                              ? `${studentClass.name} (${studentClass.section})`
                              : cert.className || 'Class',
                            issuedAt: cert.issuedAt,
                            remarks: cert.remarks,
                            signatureName: cert.signatureName || 'Principal',
                            signatureTitle: cert.signatureTitle || 'Academy Head',
                          });
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download / Print PDF
                      </button>

                      <Link
                        to={verifyPath}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                      >
                        Verify online <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ─────────────────── 2. HOMEWORK & SUBMISSIONS ─────────────────── */

export function StudentHomeworkPage() {
  const { currentStudent, scoped, submitHomework } = useAcademy();
  const { toast } = useToast();

  const [activeHwId, setActiveHwId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');

  const myHomework = useMemo(() => {
    if (!currentStudent) return [];
    return scoped.homework
      .filter((h) => h.classId === currentStudent.classId)
      .sort((a, b) => (a.dueDate < b.dueDate ? 1 : -1));
  }, [scoped.homework, currentStudent]);

  const handleSubmit = (e: React.FormEvent, homeworkId: string) => {
    e.preventDefault();
    const res = submitHomework({ homeworkId, note, attachmentName, attachmentUrl });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Submission failed', description: res.error });
      return;
    }
    setActiveHwId(null);
    setNote('');
    setAttachmentName('');
    setAttachmentUrl('');
    toast({ variant: 'success', title: 'Homework submitted to teacher' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Homework & Assignments
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          View upcoming deadlines, submit completed work notes or file links, and check teacher feedback.
        </p>
      </div>

      {myHomework.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-5 h-5" />}
          title="No homework assigned"
          description="Assignments posted by your teachers will appear here with due dates."
        />
      ) : (
        <div className="space-y-4">
          {myHomework.map((hw) => {
            const sub = scoped.subjects.find((s) => s.id === hw.subjectId);
            const mySub = scoped.submissions.find(
              (s) => s.homeworkId === hw.id && s.studentId === currentStudent?.id
            );
            const isOpen = activeHwId === hw.id;
            const statusTone =
              mySub?.status === 'checked'
                ? 'text-emerald-600 dark:text-emerald-400'
                : mySub?.status === 'revision'
                ? 'text-amber-600 dark:text-amber-400'
                : mySub?.status === 'submitted'
                ? 'text-cyan-600 dark:text-cyan-400'
                : 'text-rose-600 dark:text-rose-400';

            return (
              <article
                key={hw.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 sm:p-6 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {sub?.name || 'Subject'} · {hw.teacherName}
                    </p>
                    <h2 className="text-base font-bold text-slate-950 dark:text-white mt-0.5">
                      {hw.title}
                    </h2>
                    <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                      Due Date: <strong className="text-slate-800 dark:text-slate-200">{formatDisplayDate(hw.dueDate)}</strong>
                    </p>
                  </div>

                  <span className={`text-xs font-semibold uppercase shrink-0 ${statusTone}`}>
                    {mySub ? mySub.status : 'pending submission'}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {hw.instructions}
                </p>

                {mySub && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 p-3.5 text-xs space-y-1">
                    <p className="text-slate-700 dark:text-slate-300">
                      <strong>Your submission:</strong> {mySub.note}
                      {mySub.attachmentName ? ` (${mySub.attachmentName})` : ''}
                    </p>
                    {mySub.teacherFeedback && (
                      <p className="text-emerald-700 dark:text-emerald-400 font-medium">
                        Teacher Feedback: “{mySub.teacherFeedback}”
                      </p>
                    )}
                  </div>
                )}

                {mySub?.status !== 'checked' && (
                  <div className="pt-1">
                    {!isOpen ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveHwId(hw.id);
                          setNote(mySub?.note || '');
                          setAttachmentName(mySub?.attachmentName || '');
                          setAttachmentUrl(mySub?.attachmentUrl || '');
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {mySub ? 'Update Submission' : 'Submit Homework'}
                      </button>
                    ) : (
                      <form
                        onSubmit={(e) => handleSubmit(e, hw.id)}
                        className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3 text-xs"
                      >
                        <textarea
                          rows={2}
                          required
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Describe completed questions or paste Google Drive / photo link notes…"
                          className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            value={attachmentName}
                            onChange={(e) => setAttachmentName(e.target.value)}
                            placeholder="File name (e.g. Ex4_2_Solution.pdf)"
                            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
                          />
                          <input
                            type="text"
                            value={attachmentUrl}
                            onChange={(e) => setAttachmentUrl(e.target.value)}
                            placeholder="Attachment URL (optional)"
                            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveHwId(null)}
                            className="px-3.5 h-9 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-4 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                          >
                            Submit Work
                          </button>
                        </div>
                      </form>
                    )}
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

/* ─────────────────── 3. TIMETABLE & UPCOMING TESTS ─────────────────── */

const WEEK_DAYS = [
  { num: 1, label: 'Monday' },
  { num: 2, label: 'Tuesday' },
  { num: 3, label: 'Wednesday' },
  { num: 4, label: 'Thursday' },
  { num: 5, label: 'Friday' },
  { num: 6, label: 'Saturday' },
];

export function StudentTimetablePage() {
  const { currentStudent, scoped } = useAcademy();
  const today = getTodayISO();

  const mySlots = useMemo(() => {
    if (!currentStudent) return [];
    return scoped.timetable
      .filter((t) => t.classId === currentStudent.classId)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [scoped.timetable, currentStudent]);

  const upcomingTests = useMemo(() => {
    if (!currentStudent) return [];
    return scoped.tests
      .filter((t) => t.classId === currentStudent.classId && t.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [scoped.tests, currentStudent, today]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Class Timetable & Upcoming Tests
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Weekly lecture schedule and scheduled weekly/monthly tests for your class.
        </p>
      </div>

      {/* Upcoming Tests Strip */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 sm:p-6 space-y-3">
        <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
          Upcoming Scheduled Tests
        </h2>
        {upcomingTests.length === 0 ? (
          <p className="text-xs text-slate-500">No upcoming tests scheduled from today onward.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {upcomingTests.map((t) => {
              const sub = scoped.subjects.find((s) => s.id === t.subjectId);
              return (
                <div
                  key={t.id}
                  className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 text-xs"
                >
                  <p className="font-semibold text-emerald-700 dark:text-emerald-400 uppercase">
                    {t.type} · {sub?.name}
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5">{t.title}</p>
                  <p className="text-slate-500 mt-1 tabular-nums">
                    {formatDisplayDate(t.date)} · {t.totalMarks} Marks
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {mySlots.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="w-5 h-5" />}
          title="Timetable not published yet"
          description="Your weekly lecture schedule will appear here once configured by the Admin."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {WEEK_DAYS.map((day) => {
            const slots = mySlots.filter((s) => s.dayOfWeek === day.num);
            return (
              <section
                key={day.num}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-slate-950 dark:text-white">{day.label}</h3>
                {slots.length === 0 ? (
                  <p className="text-xs text-slate-500">No lectures scheduled.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                    {slots.map((slot) => {
                      const sub = scoped.subjects.find((s) => s.id === slot.subjectId);
                      const tch = scoped.teachers.find((t) => t.id === slot.teacherId);
                      return (
                        <li key={slot.id} className="py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white truncate">
                              {sub?.name || 'Subject'}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {tch?.name || 'Teacher'} · {slot.room}
                            </p>
                          </div>
                          <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
                            {slot.startTime}–{slot.endTime}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ─────────────────── 4. NOTICES & ANNOUNCEMENTS ─────────────────── */

export function StudentNoticesPage() {
  const { currentStudent, scoped } = useAcademy();

  const myNotices = useMemo(() => {
    if (!currentStudent) return [];
    return scoped.notices
      .filter(
        (n) =>
          n.audience === 'all' ||
          (n.audience === 'class' && n.classId === currentStudent.classId) ||
          (n.audience === 'student' && n.studentId === currentStudent.id)
      )
      .sort(
        (a, b) =>
          Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
          (a.createdAt < b.createdAt ? 1 : -1)
      );
  }, [scoped.notices, currentStudent]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Notices & Academy Announcements
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Official circulars from your academy administration and class subject teachers.
        </p>
      </div>

      {myNotices.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="w-5 h-5" />}
          title="No notices posted"
          description="Holiday alerts, exam datesheets, and class circulars will appear here."
        />
      ) : (
        <div className="space-y-3">
          {myNotices.map((notice) => (
            <article
              key={notice.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-2"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {notice.pinned && <Pin className="w-3.5 h-3.5" />}
                <span>{notice.audience === 'class' ? 'Class Update' : 'Academy Circular'}</span>
              </div>
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                {notice.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {notice.body}
              </p>
              <p className="text-[11px] text-slate-500">
                {notice.authorName} · {formatRelativeTime(notice.createdAt)}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─────────────────── 5. STUDY MATERIAL DOWNLOADS ─────────────────── */

export function StudentMaterialsPage() {
  const { currentStudent, scoped } = useAcademy();
  const [subjectFilter, setSubjectFilter] = useState('all');

  const myMaterials = useMemo(() => {
    if (!currentStudent) return [];
    return scoped.materials
      .filter((m) => m.classId === currentStudent.classId)
      .filter((m) => (subjectFilter === 'all' ? true : m.subjectId === subjectFilter))
      .sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1));
  }, [scoped.materials, currentStudent, subjectFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Study Material & Lecture Notes
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Download teacher-uploaded lecture PDFs, formula sheets, slides, and past papers.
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

      {myMaterials.length === 0 ? (
        <EmptyState
          icon={<Download className="w-5 h-5" />}
          title="No study material available yet"
          description="Notes and past papers shared by your subject teachers will appear here for download."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {myMaterials.map((mat) => {
            const sub = scoped.subjects.find((s) => s.id === mat.subjectId);
            return (
              <article
                key={mat.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {mat.fileType} · {sub?.name}
                  </p>
                  <h2 className="text-sm font-bold text-slate-950 dark:text-white mt-0.5 truncate">
                    {mat.title}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                    {mat.description}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 mt-1.5">
                    {mat.fileName} · {mat.teacherName}
                  </p>
                </div>

                <a
                  href={mat.fileUrl !== '#notes' ? mat.fileUrl : undefined}
                  target={mat.fileUrl !== '#notes' ? '_blank' : undefined}
                  rel="noopener noreferrer"
                  download={mat.fileUrl === '#notes' ? mat.fileName : undefined}
                  onClick={(e) => {
                    if (mat.fileUrl === '#notes') {
                      e.preventDefault();
                      const blob = new Blob(
                        [
                          `${scoped.academy?.name || 'EduLink Academy'}\n` +
                            `Subject: ${sub?.name || ''}\nTitle: ${mat.title}\nTeacher: ${mat.teacherName}\n\n` +
                            `${mat.description}\n`,
                        ],
                        { type: 'text/plain;charset=utf-8' }
                      );
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${mat.fileName.replace(/\.pdf$/i, '')}.txt`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shrink-0 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </a>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
