import React, { useMemo, useState } from 'react';
import {
  Check,
  Search,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import { formatDisplayDate, formatPKR, formatRelativeTime } from '../../lib/dateUtils';
import { EmptyState, ErrorBanner } from '../../components/ui/Primitives';

export function AdminTeachersPage() {
  const {
    scoped,
    adminAddTeacher,
    reviewRegistrationRequest,
    toggleTeacherStatus,
    updateTeacherAssignments,
  } = useAcademy();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Add Teacher Form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('demo123');
  const [phone, setPhone] = useState('+92 ');
  const [employeeCode, setEmployeeCode] = useState('');
  const [qualification, setQualification] = useState('');
  const [monthlySalaryPKR, setMonthlySalaryPKR] = useState('60000');
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);

  // Per-request approval overrides
  const [approveClassesMap, setApproveClassesMap] = useState<Record<string, string[]>>({});
  const [approveSubjectsMap, setApproveSubjectsMap] = useState<Record<string, string[]>>({});
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});

  // Edit existing teacher assignment modal
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [editClassIds, setEditClassIds] = useState<string[]>([]);
  const [editSubjectIds, setEditSubjectIds] = useState<string[]>([]);

  const pendingTeacherApps = useMemo(
    () =>
      scoped.registrationRequests
        .filter((r) => r.type === 'teacher' && r.status === 'pending')
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [scoped.registrationRequests]
  );

  const reviewedApps = useMemo(
    () =>
      scoped.registrationRequests
        .filter((r) => r.type === 'teacher' && r.status !== 'pending')
        .slice(0, 5),
    [scoped.registrationRequests]
  );

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoped.teachers.filter((t) =>
      q
        ? t.name.toLowerCase().includes(q) ||
          t.employeeCode.toLowerCase().includes(q) ||
          t.qualification.toLowerCase().includes(q) ||
          t.email.toLowerCase().includes(q)
        : true
    );
  }, [scoped.teachers, search]);

  const toggleId = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const openAddModal = () => {
    setEmployeeCode(`TCH-${String(scoped.teachers.length + 1).padStart(2, '0')}`);
    setName('');
    setEmail('');
    setPassword('demo123');
    setPhone('+92 ');
    setQualification('');
    setMonthlySalaryPKR('60000');
    setSelectedClassIds(scoped.classes[0] ? [scoped.classes[0].id] : []);
    setSelectedSubjectIds(scoped.subjects[0] ? [scoped.subjects[0].id] : []);
    setFormError(null);
    setAddOpen(true);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = adminAddTeacher({
      name,
      email,
      password,
      phone,
      employeeCode,
      qualification,
      classIds: selectedClassIds,
      subjectIds: selectedSubjectIds,
      monthlySalaryPKR: Number(monthlySalaryPKR) || 55000,
    });
    if (!res.ok || !res.teacher) {
      setFormError(res.error || 'Could not add teacher.');
      return;
    }
    setAddOpen(false);
    toast({
      variant: 'success',
      title: `Teacher added: ${res.teacher.name}`,
      description: `${res.teacher.employeeCode} can now sign in at /teacher and mark attendance for assigned classes.`,
    });
  };

  const handleApprove = (reqId: string, applicantName: string, defaultClassIds?: string[]) => {
    const chosenClasses =
      approveClassesMap[reqId] ??
      (defaultClassIds && defaultClassIds.length > 0
        ? defaultClassIds
        : scoped.classes[0]
        ? [scoped.classes[0].id]
        : []);
    const chosenSubjects =
      approveSubjectsMap[reqId] ??
      (scoped.subjects[0] ? [scoped.subjects[0].id] : []);

    const res = reviewRegistrationRequest(reqId, 'approved', {
      classIds: chosenClasses,
      subjectIds: chosenSubjects,
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Approval failed', description: res.error });
      return;
    }
    toast({
      variant: 'success',
      title: `Approved ${applicantName}`,
      description: 'Teacher account is active and can now sign in to /teacher.',
    });
  };

  const handleReject = (reqId: string, applicantName: string) => {
    const res = reviewRegistrationRequest(reqId, 'rejected', {
      reviewNote: rejectNotes[reqId],
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Action failed', description: res.error });
      return;
    }
    toast({ variant: 'info', title: `Declined application for ${applicantName}` });
  };

  const openEditAssignments = (teacherId: string) => {
    const t = scoped.teachers.find((x) => x.id === teacherId);
    if (!t) return;
    setEditingTeacherId(t.id);
    setEditClassIds(t.classIds);
    setEditSubjectIds(t.subjectIds);
  };

  const handleSaveAssignments = () => {
    if (!editingTeacherId) return;
    const res = updateTeacherAssignments(editingTeacherId, editClassIds, editSubjectIds);
    if (!res.ok) {
      toast({ variant: 'error', title: 'Update failed', description: res.error });
      return;
    }
    setEditingTeacherId(null);
    toast({ variant: 'success', title: 'Class & subject assignments updated' });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Teachers & Faculty Approvals
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Add new faculty directly, assign classes & subjects, or approve pending teacher applications.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm shadow-indigo-600/25 transition-colors whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          Add New Teacher
        </button>
      </div>

      {/* Pending Teacher Approvals */}
      {pendingTeacherApps.length > 0 && (
        <section className="rounded-2xl border border-indigo-500/35 bg-indigo-500/5 dark:bg-indigo-500/8 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              Pending Teacher Applications ({pendingTeacherApps.length})
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Assign classes & subjects before approving. Approved teachers immediately gain access to the Teacher Portal.
            </p>
          </div>

          <div className="space-y-3.5">
            {pendingTeacherApps.map((req) => {
              const currentClasses =
                approveClassesMap[req.id] ??
                (req.requestedClassIds && req.requestedClassIds.length > 0
                  ? req.requestedClassIds
                  : scoped.classes[0]
                  ? [scoped.classes[0].id]
                  : []);
              const currentSubjects =
                approveSubjectsMap[req.id] ??
                (scoped.subjects[0] ? [scoped.subjects[0].id] : []);

              return (
                <div
                  key={req.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-950 dark:text-white">
                          {req.name}
                        </p>
                        <span className="font-mono text-xs text-slate-500">{req.email}</span>
                        <span className="text-xs text-amber-600 dark:text-amber-400 font-semibold">
                          · Pending Approval
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
                        {req.qualification || 'Qualification N/A'} ·{' '}
                        {req.requestedSubjectNames ? `Subjects: ${req.requestedSubjectNames} · ` : ''}
                        <span className="font-mono">{req.phone}</span> · Applied{' '}
                        {formatRelativeTime(req.createdAt)}
                      </p>
                    </div>
                  </div>

                  {/* Assign classes & subjects checkboxes */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 mb-1.5">
                        Assign Classes
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {scoped.classes.map((c) => {
                          const active = currentClasses.includes(c.id);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() =>
                                setApproveClassesMap((p) => ({
                                  ...p,
                                  [req.id]: toggleId(currentClasses, c.id),
                                }))
                              }
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                                active
                                  ? 'bg-indigo-600 text-white border-indigo-500'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {c.name} ({c.section})
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-medium text-slate-500 mb-1.5">
                        Assign Subjects
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {scoped.subjects.map((s) => {
                          const active = currentSubjects.includes(s.id);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() =>
                                setApproveSubjectsMap((p) => ({
                                  ...p,
                                  [req.id]: toggleId(currentSubjects, s.id),
                                }))
                              }
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                                active
                                  ? 'bg-cyan-600 text-white border-cyan-500'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {s.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                    <input
                      type="text"
                      value={rejectNotes[req.id] || ''}
                      onChange={(e) =>
                        setRejectNotes((p) => ({ ...p, [req.id]: e.target.value }))
                      }
                      placeholder="Optional note…"
                      className="flex-1 min-w-[180px] h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleApprove(req.id, req.name, req.requestedClassIds)}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve Teacher
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReject(req.id, req.name)}
                      className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <X className="w-3.5 h-3.5" />
                      Decline
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Search */}
      <div className="flex items-center justify-between gap-3">
        <div className="relative w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search faculty name, code, subject…"
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] text-xs outline-none focus:border-indigo-500"
          />
        </div>
        <span className="text-xs text-slate-500 tabular-nums">
          {filteredTeachers.length} faculty member{filteredTeachers.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Teachers Table */}
      {filteredTeachers.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="No teachers found"
          description="Clear search or add a new faculty member."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-medium">
                  <th className="py-3.5 px-5">Teacher</th>
                  <th className="py-3.5 px-4">Subjects</th>
                  <th className="py-3.5 px-4">Assigned Classes</th>
                  <th className="py-3.5 px-4 text-right">Monthly Salary</th>
                  <th className="py-3.5 px-4">Joined</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredTeachers.map((t) => {
                  const subNames = t.subjectIds
                    .map((id) => scoped.subjects.find((s) => s.id === id)?.name)
                    .filter(Boolean)
                    .join(', ');
                  const clsNames = t.classIds
                    .map((id) => scoped.classes.find((c) => c.id === id)?.name)
                    .filter(Boolean)
                    .join(', ');

                  return (
                    <tr
                      key={t.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/25 transition-colors"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 ${t.accentTone}`}
                          >
                            {t.avatarInitials}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">
                              {t.name}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {t.employeeCode} · {t.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                        {subNames || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                        {clsNames || 'Unassigned'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-slate-900 dark:text-white">
                        {formatPKR(t.monthlySalaryPKR)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDisplayDate(t.joiningDate)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => openEditAssignments(t.id)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Assign
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            toggleTeacherStatus(t.id);
                            toast({
                              variant: 'info',
                              title: `${t.name} set to ${t.status === 'active' ? 'inactive' : 'active'}`,
                            });
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                            t.status === 'active'
                              ? 'border-emerald-500/35 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10'
                              : 'border-slate-300 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {t.status === 'active' ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              Active
                            </>
                          ) : (
                            <>
                              <UserX className="w-3.5 h-3.5" />
                              Inactive
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reviewed Teacher Applications */}
      {reviewedApps.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
            Recently Reviewed Teacher Applications
          </h2>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
            {reviewedApps.map((r) => (
              <li key={r.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong className="text-slate-900 dark:text-white">{r.name}</strong> ({r.email})
                  {r.reviewNote ? ` — ${r.reviewNote}` : ''}
                </span>
                <span
                  className={`font-semibold capitalize ${
                    r.status === 'approved'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {r.status} by {r.reviewedByName}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Add New Teacher Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-tch-title"
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 sm:p-7 shadow-2xl">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 id="add-tch-title" className="text-base font-bold text-slate-950 dark:text-white">
                  Add New Teacher
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Creates an active teacher profile and Teacher Portal login immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="mt-5 space-y-4">
              {formError && <ErrorBanner message={formError} />}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Teacher Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Sir Hamza Khalid"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Code
                  </label>
                  <input
                    type="text"
                    required
                    value={employeeCode}
                    onChange={(e) => setEmployeeCode(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Qualification
                  </label>
                  <input
                    type="text"
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="e.g. MSc Mathematics (PU)"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Monthly Salary (PKR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={monthlySalaryPKR}
                    onChange={(e) => setMonthlySalaryPKR(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Phone / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+92 300 4123456"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Login Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="teacher@beaconscholars.pk"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Initial Password
                  </label>
                  <input
                    type="text"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Assign Classes (for Attendance & Lectures)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {scoped.classes.map((c) => {
                    const active = selectedClassIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedClassIds((p) => toggleId(p, c.id))}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                          active
                            ? 'bg-indigo-600 text-white border-indigo-500'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {c.name} ({c.section})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Assign Subjects
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {scoped.subjects.map((s) => {
                    const active = selectedSubjectIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSubjectIds((p) => toggleId(p, s.id))}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                          active
                            ? 'bg-cyan-600 text-white border-cyan-500'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                >
                  Save & Activate Teacher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Existing Teacher Assignments Modal */}
      {editingTeacherId && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                Update Class & Subject Assignments
              </h2>
              <button
                type="button"
                onClick={() => setEditingTeacherId(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                Assigned Classes
              </p>
              <div className="flex flex-wrap gap-1.5">
                {scoped.classes.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setEditClassIds((p) => toggleId(p, c.id))}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                      editClassIds.includes(c.id)
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {c.name} ({c.section})
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                Assigned Subjects
              </p>
              <div className="flex flex-wrap gap-1.5">
                {scoped.subjects.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setEditSubjectIds((p) => toggleId(p, s.id))}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                      editSubjectIds.includes(s.id)
                        ? 'bg-cyan-600 text-white border-cyan-500'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTeacherId(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAssignments}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
              >
                Save Assignments
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
