import React, { useMemo, useState } from 'react';
import {
  Check,
  GraduationCap,
  Search,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import { formatDisplayDate, formatPKR, formatRelativeTime } from '../../lib/dateUtils';
import { EmptyState, ErrorBanner } from '../../components/ui/Primitives';

export function AdminStudentsPage() {
  const {
    scoped,
    adminAddStudent,
    reviewRegistrationRequest,
    toggleStudentStatus,
  } = useAcademy();
  const { toast } = useToast();

  const [classFilter, setClassFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [search, setSearch] = useState('');

  // Add Student Modal
  const [addOpen, setAddOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('demo123');
  const [classId, setClassId] = useState(scoped.classes[0]?.id || '');
  const [rollNo, setRollNo] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [parentName, setParentName] = useState('');
  const [parentRelation, setParentRelation] = useState<'Father' | 'Mother' | 'Guardian'>('Father');
  const [parentPhone, setParentPhone] = useState('+92 ');
  const [monthlyFeePKR, setMonthlyFeePKR] = useState(
    String(scoped.classes[0]?.monthlyFeePKR || 6500)
  );
  const [discountPKR, setDiscountPKR] = useState('0');

  // Per-request approval overrides
  const [approveClassMap, setApproveClassMap] = useState<Record<string, string>>({});
  const [approveRollMap, setApproveRollMap] = useState<Record<string, string>>({});
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});

  const pendingStudentApps = useMemo(
    () =>
      scoped.registrationRequests
        .filter((r) => r.type === 'student' && r.status === 'pending')
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [scoped.registrationRequests]
  );

  const reviewedApps = useMemo(
    () =>
      scoped.registrationRequests
        .filter((r) => r.type === 'student' && r.status !== 'pending')
        .slice(0, 5),
    [scoped.registrationRequests]
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoped.students
      .filter((s) => (classFilter === 'all' ? true : s.classId === classFilter))
      .filter((s) => (statusFilter === 'all' ? true : s.status === statusFilter))
      .filter((s) =>
        q
          ? s.name.toLowerCase().includes(q) ||
            s.rollNo.toLowerCase().includes(q) ||
            s.parentName.toLowerCase().includes(q) ||
            s.parentPhone.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => a.rollNo.localeCompare(b.rollNo));
  }, [scoped.students, classFilter, statusFilter, search]);

  const suggestRollNo = (targetClassId: string) => {
    const cls = scoped.classes.find((c) => c.id === targetClassId);
    if (!cls) return '';
    const prefix =
      cls.name.split(' ')[0].replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() || 'STU';
    const nextNum = scoped.students.filter((s) => s.classId === cls.id).length + 1;
    return `${prefix}-${String(nextNum).padStart(2, '0')}`;
  };

  const openAddModal = () => {
    const defCls = scoped.classes[0];
    const defId = defCls?.id || '';
    setClassId(defId);
    setRollNo(suggestRollNo(defId));
    setMonthlyFeePKR(String(defCls?.monthlyFeePKR || 6500));
    setDiscountPKR('0');
    setName('');
    setEmail('');
    setPassword('demo123');
    setParentName('');
    setParentPhone('+92 ');
    setFormError(null);
    setAddOpen(true);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = adminAddStudent({
      name,
      email,
      password,
      classId,
      rollNo,
      gender,
      parentName,
      parentRelation,
      parentPhone,
      monthlyFeePKR: Number(monthlyFeePKR) || 0,
      discountPKR: Number(discountPKR) || 0,
    });
    if (!res.ok || !res.student) {
      setFormError(res.error || 'Could not admit student.');
      return;
    }
    setAddOpen(false);
    toast({
      variant: 'success',
      title: `Student admitted: ${res.student.name}`,
      description: `Roll #${res.student.rollNo} is now active in attendance registers and can sign in to /student.`,
    });
  };

  const handleApprove = (reqId: string, applicantName: string, defaultClassId?: string) => {
    const chosenClass = approveClassMap[reqId] || defaultClassId || scoped.classes[0]?.id;
    const chosenRoll = approveRollMap[reqId];
    const res = reviewRegistrationRequest(reqId, 'approved', {
      classId: chosenClass,
      rollNo: chosenRoll,
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Approval failed', description: res.error });
      return;
    }
    toast({
      variant: 'success',
      title: `Approved ${applicantName}`,
      description: 'Student profile and /student login account are now active.',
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
    toast({
      variant: 'info',
      title: `Declined application for ${applicantName}`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Students & Admissions
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Add new students directly or approve pending self-registration admission requests.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm shadow-indigo-600/25 transition-colors whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          Add New Student
        </button>
      </div>

      {/* Pending Student Approvals Queue */}
      {pendingStudentApps.length > 0 && (
        <section className="rounded-2xl border border-indigo-500/35 bg-indigo-500/5 dark:bg-indigo-500/8 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Pending Admission Approvals ({pendingStudentApps.length})
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Verify class & roll number, then approve to activate their Student Portal login and add them to attendance registers.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {pendingStudentApps.map((req) => {
              const targetClass = approveClassMap[req.id] || req.classId || scoped.classes[0]?.id || '';
              const defaultRoll = approveRollMap[req.id] ?? suggestRollNo(targetClass);
              return (
                <div
                  key={req.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-950 dark:text-white">
                        {req.name}
                      </p>
                      <span className="font-mono text-xs text-slate-500">{req.email}</span>
                      <span className="text-xs text-amber-600 dark:text-amber-400 font-semibold">
                        · Pending Approval
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      Parent: {req.parentName || 'Guardian'} ({req.parentRelation || 'Father'}) ·{' '}
                      <span className="font-mono">{req.parentPhone || req.phone}</span> · Applied{' '}
                      {formatRelativeTime(req.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={targetClass}
                      aria-label={`Assign class for ${req.name}`}
                      onChange={(e) => {
                        const cid = e.target.value;
                        setApproveClassMap((p) => ({ ...p, [req.id]: cid }));
                        setApproveRollMap((p) => ({ ...p, [req.id]: suggestRollNo(cid) }));
                      }}
                      className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
                    >
                      {scoped.classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.section})
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      value={defaultRoll}
                      aria-label={`Assign roll number for ${req.name}`}
                      onChange={(e) =>
                        setApproveRollMap((p) => ({ ...p, [req.id]: e.target.value }))
                      }
                      placeholder="Roll #"
                      className="w-24 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono outline-none focus:border-indigo-500"
                    />

                    <input
                      type="text"
                      value={rejectNotes[req.id] || ''}
                      onChange={(e) =>
                        setRejectNotes((p) => ({ ...p, [req.id]: e.target.value }))
                      }
                      placeholder="Optional note…"
                      className="w-36 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
                    />

                    <button
                      type="button"
                      onClick={() => handleApprove(req.id, req.name, req.classId)}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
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

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, roll no, phone…"
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] text-xs outline-none focus:border-indigo-500"
            />
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter students by class"
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] text-xs outline-none focus:border-indigo-500"
          >
            <option value="all">All Classes ({scoped.students.length})</option>
            {scoped.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.section})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            aria-label="Filter students by status"
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] text-xs outline-none focus:border-indigo-500"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <span className="text-xs text-slate-500 tabular-nums">
          Showing {filteredStudents.length} student{filteredStudents.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Students Directory Table */}
      {filteredStudents.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="w-5 h-5" />}
          title="No students match this filter"
          description="Try clearing search filters or admit a new student."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-medium">
                  <th className="py-3.5 px-5">Student</th>
                  <th className="py-3.5 px-4">Class</th>
                  <th className="py-3.5 px-4">Parent / WhatsApp</th>
                  <th className="py-3.5 px-4 text-right">Net Fee</th>
                  <th className="py-3.5 px-4">Admitted</th>
                  <th className="py-3.5 px-5 text-right">Status / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredStudents.map((stu) => {
                  const cls = scoped.classes.find((c) => c.id === stu.classId);
                  const netFee = Math.max(0, stu.monthlyFeePKR - stu.discountPKR);
                  return (
                    <tr
                      key={stu.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/25 transition-colors"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-8 h-8 rounded-full border flex items-center justify-center text-[11px] font-semibold shrink-0 ${stu.avatarTone}`}
                          >
                            {stu.avatarInitials}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">
                              {stu.name}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {stu.rollNo} · {stu.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {cls?.name} ({cls?.section})
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="text-slate-800 dark:text-slate-200 font-medium">
                          {stu.parentName}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {stu.parentPhone}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {formatPKR(netFee)}
                        </span>
                        {stu.discountPKR > 0 && (
                          <p className="text-[10px] text-emerald-600 dark:text-emerald-400">
                            -{formatPKR(stu.discountPKR)} disc.
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDisplayDate(stu.admissionDate)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            toggleStudentStatus(stu.id);
                            toast({
                              variant: 'info',
                              title: `${stu.name} set to ${stu.status === 'active' ? 'inactive' : 'active'}`,
                            });
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                            stu.status === 'active'
                              ? 'border-emerald-500/35 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10'
                              : 'border-slate-300 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {stu.status === 'active' ? (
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

      {/* Recently Reviewed Applications */}
      {reviewedApps.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
            Recently Reviewed Admission Requests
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

      {/* Add New Student Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-stu-title"
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 sm:p-7 shadow-2xl">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 id="add-stu-title" className="text-base font-bold text-slate-950 dark:text-white">
                  Admit New Student
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Creates an active student record and Student Portal login immediately.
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Student Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Muhammad Saad"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Class & Section
                  </label>
                  <select
                    value={classId}
                    onChange={(e) => {
                      const cid = e.target.value;
                      setClassId(cid);
                      setRollNo(suggestRollNo(cid));
                      const cls = scoped.classes.find((c) => c.id === cid);
                      if (cls) setMonthlyFeePKR(String(cls.monthlyFeePKR));
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
                  >
                    {scoped.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.section})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Roll No
                  </label>
                  <input
                    type="text"
                    required
                    value={rollNo}
                    onChange={(e) => setRollNo(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Gender
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Monthly Fee (PKR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={monthlyFeePKR}
                    onChange={(e) => setMonthlyFeePKR(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Parent / Guardian Name
                  </label>
                  <input
                    type="text"
                    required
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    placeholder="e.g. Tariq Mehmood"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Discount (PKR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={discountPKR}
                    onChange={(e) => setDiscountPKR(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Parent WhatsApp Phone
                  </label>
                  <input
                    type="tel"
                    required
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    placeholder="+92 300 4123456"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Relation
                  </label>
                  <select
                    value={parentRelation}
                    onChange={(e) =>
                      setParentRelation(e.target.value as 'Father' | 'Mother' | 'Guardian')
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
                  >
                    <option value="Father">Father</option>
                    <option value="Mother">Mother</option>
                    <option value="Guardian">Guardian</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Portal Login Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@beaconscholars.pk"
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
                  Save & Activate Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
