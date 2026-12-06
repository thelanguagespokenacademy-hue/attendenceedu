import React, { useState } from 'react';
import {
  Check,
  Download,
  Megaphone,
  Pin,
  Plus,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import { formatRelativeTime } from '../../lib/dateUtils';
import { getRoleLabel } from '../../lib/firebaseConfig';
import type { AppUser, NoticeItem } from '../../types/domain';
import { EmptyState } from '../../components/ui/Primitives';

/* ─────────────────── 1. ANNOUNCEMENTS & NOTICES (/admin/notices) ─────────────────── */

export function AdminNoticesPage() {
  const { scoped, createNotice, deleteNotice } = useAcademy();
  const { toast } = useToast();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<NoticeItem['audience']>('all');
  const [classId, setClassId] = useState(scoped.classes[0]?.id || '');
  const [studentId, setStudentId] = useState(scoped.students[0]?.id || '');
  const [pinned, setPinned] = useState(false);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createNotice({
      title,
      body,
      audience,
      classId: audience === 'class' ? classId : undefined,
      studentId: audience === 'student' ? studentId : undefined,
      pinned,
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Publish failed', description: res.error });
      return;
    }
    toast({ variant: 'success', title: 'Announcement published across portals' });
    setTitle('');
    setBody('');
    setPinned(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Announcements & Notices
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Broadcast exam schedules, holiday circulars, or class notices to everyone, teachers, a batch, or an individual student.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handlePublish}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4 text-xs"
        >
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-indigo-500" />
            Publish New Notice
          </h2>

          <div>
            <label className="block text-slate-500 mb-1">Notice Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Monthly Assessment Schedule — May"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            />
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Target Audience</label>
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value as NoticeItem['audience'])}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            >
              <option value="all">Everyone (Teachers + Students/Parents)</option>
              <option value="teachers">Teachers & Faculty Only</option>
              <option value="class">Specific Class / Section</option>
              <option value="student">Specific Student / Parent</option>
            </select>
          </div>

          {audience === 'class' && (
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            >
              {scoped.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.section})
                </option>
              ))}
            </select>
          )}

          {audience === 'student' && (
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            >
              {scoped.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.rollNo})
                </option>
              ))}
            </select>
          )}

          <div>
            <label className="block text-slate-500 mb-1">Circular Details</label>
            <textarea
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write instructions, timings, or parent circular text…"
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="rounded border-slate-300"
            />
            Pin this notice at the top of portals
          </label>

          <button
            type="submit"
            className="w-full h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Broadcast Notice
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          {scoped.notices.length === 0 ? (
            <EmptyState
              icon={<Megaphone className="w-5 h-5" />}
              title="No notices published yet"
              description="Create your first circular on the left to notify students, parents, or teachers."
            />
          ) : (
            scoped.notices.map((not) => {
              const cls = not.classId ? scoped.classes.find((c) => c.id === not.classId) : null;
              const stu = not.studentId ? scoped.students.find((s) => s.id === not.studentId) : null;
              return (
                <article
                  key={not.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        {not.pinned && <Pin className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                        <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                          {not.title}
                        </h3>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Audience:{' '}
                        <strong className="text-indigo-600 dark:text-indigo-400 capitalize">
                          {not.audience === 'class'
                            ? `${cls?.name || 'Class'}`
                            : not.audience === 'student'
                            ? `${stu?.name || 'Student'}`
                            : not.audience}
                        </strong>{' '}
                        · By {not.authorName} · {formatRelativeTime(not.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        deleteNotice(not.id);
                        toast({ variant: 'info', title: 'Notice removed' });
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                      aria-label="Delete notice"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {not.body}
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

/* ─────────────────── 2. ROLES & PERMISSIONS (/admin/roles) ─────────────────── */

export function AdminRolesPage() {
  const { currentUser, scoped, addOrGrantStaffRole, toggleUserActive, updateUserRole } = useAcademy();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+92 300 ');
  const [role, setRole] = useState<'principal' | 'accountant'>('accountant');
  const [password, setPassword] = useState('demo123');

  const staffUsers = scoped.users.filter((u) =>
    ['owner', 'principal', 'accountant'].includes(u.role)
  );

  const handleGrant = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addOrGrantStaffRole({ name, email, role, phone, password });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Cannot grant role', description: res.error });
      return;
    }
    toast({
      variant: 'success',
      title: `Staff role granted (${role})`,
      description: `${name} can now sign into the Admin Panel.`,
    });
    setName('');
    setEmail('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Roles & Permissions (RBAC)
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Manage Owner, Principal, and Fee Accountant access scoped strictly to <strong>{scoped.academy?.name}</strong> and enforced in Firestore security rules.
        </p>
      </div>

      {/* RBAC Matrix */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-500" />
            Permission Enforcement Matrix
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-3 px-5">Capability</th>
                <th className="py-3 px-4 text-center">Owner</th>
                <th className="py-3 px-4 text-center">Principal</th>
                <th className="py-3 px-4 text-center">Accountant</th>
                <th className="py-3 px-4 text-center">Teacher</th>
                <th className="py-3 px-4 text-center">Student</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {[
                ['Students, Admissions & Approvals', true, true, true, false, false],
                ['Teachers, Classes & Timetable', true, true, false, false, false],
                ['Attendance Marking & Leave Approval', true, true, true, true, false],
                ['Fee Invoices, Payments & Reminders', true, true, true, false, false],
                ['Grant Staff Roles & Settings', true, true, false, false, false],
                ['Reassign Owner/Staff Roles', true, false, false, false, false],
              ].map(([cap, ow, pr, ac, tc, st]) => (
                <tr key={String(cap)}>
                  <td className="py-3 px-5 font-medium text-slate-900 dark:text-slate-100">{cap}</td>
                  {[ow, pr, ac, tc, st].map((v, idx) => (
                    <td key={idx} className="py-3 px-4 text-center">
                      {v ? (
                        <Check className="w-4 h-4 text-emerald-500 inline" />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              Admin Staff Accounts ({staffUsers.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
            {staffUsers.map((u) => (
              <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {u.name}{' '}
                    <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                      · {getRoleLabel(u.role)}
                    </span>
                  </p>
                  <p className="text-[11px] font-mono text-slate-500">
                    {u.email} · {u.active ? 'Active' : 'Suspended'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {currentUser?.role === 'owner' && u.id !== currentUser.id && (
                    <select
                      value={u.role}
                      onChange={(e) => {
                        const res = updateUserRole(u.id, e.target.value as AppUser['role']);
                        if (!res.ok) toast({ variant: 'error', title: res.error || 'Error' });
                        else toast({ variant: 'success', title: `Updated ${u.name} role` });
                      }}
                      className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60"
                    >
                      <option value="principal">Principal</option>
                      <option value="accountant">Accountant</option>
                    </select>
                  )}
                  {u.id !== currentUser?.id && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = toggleUserActive(u.id);
                        if (!res.ok) toast({ variant: 'error', title: res.error || 'Error' });
                        else toast({ variant: 'info', title: `Updated ${u.name} status` });
                      }}
                      className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {u.active ? 'Suspend' : 'Activate'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleGrant}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-3.5 text-xs"
        >
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-indigo-500" />
            Invite Principal or Accountant
          </h2>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Staff Full Name"
            className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Google Email (e.g. accounts@academy.pk)"
            className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'principal' | 'accountant')}
              className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            >
              <option value="accountant">Fee Accountant</option>
              <option value="principal">Campus Principal</option>
            </select>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+92 300 0000000"
              className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
            />
          </div>
          <input
            type="text"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Sandbox Password (optional for Google)"
            className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
          />
          <button
            type="submit"
            className="w-full h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
          >
            Grant Admin Access
          </button>
        </form>
      </div>
    </div>
  );
}

/* ─────────────────── 3. ACADEMY SETTINGS & BACKUP (/admin/settings) ─────────────────── */

export function AdminSettingsPage() {
  const { scoped, updateAcademySettings, reviewContactUpdateRequest } = useAcademy();
  const { toast } = useToast();

  const acad = scoped.academy;
  const [name, setName] = useState(acad?.name || '');
  const [urduName, setUrduName] = useState(acad?.urduName || '');
  const [city, setCity] = useState(acad?.city || '');
  const [address, setAddress] = useState(acad?.address || '');
  const [phone, setPhone] = useState(acad?.phone || '');
  const [whatsapp, setWhatsapp] = useState(acad?.whatsapp || '');
  const [session, setSession] = useState(acad?.session || '2026–2027');
  const [minAttendancePct, setMinAttendancePct] = useState(acad?.minAttendancePct || 75);
  const [logoInitials, setLogoInitials] = useState(acad?.logoInitials || 'BS');

  const pendingContacts = scoped.contactRequests.filter((c) => c.status === 'pending');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateAcademySettings({
      name,
      urduName,
      city,
      address,
      phone,
      whatsapp,
      session,
      minAttendancePct,
      logoInitials: logoInitials.toUpperCase().slice(0, 4),
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Update failed', description: res.error });
      return;
    }
    toast({ variant: 'success', title: 'Academy settings updated' });
  };

  const handleDownloadBackup = () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        academy: scoped.academy,
        classes: scoped.classes,
        subjects: scoped.subjects,
        teachers: scoped.teachers,
        students: scoped.students,
        invoices: scoped.invoices,
        payments: scoped.payments,
        certificates: scoped.certificates,
        tests: scoped.tests,
        testResults: scoped.testResults,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `EduLink_Backup_${scoped.academy?.id || 'academy'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({ variant: 'success', title: 'Full JSON academy backup downloaded' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Academy Settings, Backups & Contact Requests
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Configure academy branding, WhatsApp helpline, attendance thresholds, and export full tenant backups.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadBackup}
          className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
        >
          <Download className="w-4 h-4 text-indigo-500" />
          Export Full JSON Backup
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4 text-xs"
        >
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
            <Settings className="w-4 h-4 text-indigo-500" />
            Branding & Academic Session
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-slate-500 mb-1">Academy Name (English)</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Urdu Title (اردو نام)</label>
              <input
                type="text"
                dir="rtl"
                value={urduName}
                onChange={(e) => setUrduName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-urdu text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">City</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Logo Initials (2-4 chars)</label>
              <input
                type="text"
                maxLength={4}
                value={logoInitials}
                onChange={(e) => setLogoInitials(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono uppercase outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-500 mb-1">Campus Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Office Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Official WhatsApp</label>
              <input
                type="text"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Academic Session</label>
              <input
                type="text"
                value={session}
                onChange={(e) => setSession(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Min Attendance Policy (%)</label>
              <input
                type="number"
                min={50}
                max={95}
                value={minAttendancePct}
                onChange={(e) => setMinAttendancePct(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="h-10 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
          >
            Save Academy Settings
          </button>
        </form>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
            Parent Contact Update Requests ({pendingContacts.length} pending)
          </h2>
          {scoped.contactRequests.length === 0 ? (
            <p className="text-xs text-slate-500">
              No parent WhatsApp phone change requests submitted by students yet.
            </p>
          ) : (
            <div className="space-y-3">
              {scoped.contactRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {req.studentName} ({req.rollNo})
                    </span>
                    <span
                      className={`capitalize font-semibold ${
                        req.status === 'approved'
                          ? 'text-emerald-500'
                          : req.status === 'rejected'
                          ? 'text-rose-500'
                          : 'text-amber-500'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-slate-500">
                    {req.currentPhone} → <strong className="text-slate-800 dark:text-slate-200">{req.requestedPhone}</strong>
                  </p>
                  <p className="text-slate-600 dark:text-slate-400">{req.reason}</p>
                  {req.status === 'pending' && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          reviewContactUpdateRequest(req.id, 'approved');
                          toast({ variant: 'success', title: 'Parent contact updated' });
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          reviewContactUpdateRequest(req.id, 'rejected');
                          toast({ variant: 'info', title: 'Request declined' });
                        }}
                        className="px-3 py-1 rounded-lg border border-rose-500/40 text-rose-500 font-semibold inline-flex items-center gap-1"
                      >
                        <X className="w-3 h-3" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
