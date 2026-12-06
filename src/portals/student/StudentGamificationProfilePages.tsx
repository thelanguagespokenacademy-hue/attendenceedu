import React, { useMemo, useState } from 'react';
import { Award, KeyRound, PhoneCall, Sparkles, Trophy, UserCircle } from 'lucide-react';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import { formatRelativeTime } from '../../lib/dateUtils';
import { EmptyState } from '../../components/ui/Primitives';

/* ─────────────────── 1. POINTS, LEVELS & ACHIEVEMENTS ─────────────────── */

export function StudentAchievementsPage() {
  const { currentStudent, scoped } = useAcademy();

  const myPoints = useMemo(() => {
    if (!currentStudent) return [];
    return scoped.pointsLedger
      .filter((p) => p.studentId === currentStudent.id)
      .sort((a, b) => (a.awardedAt < b.awardedAt ? 1 : -1));
  }, [scoped.pointsLedger, currentStudent]);

  const totalXp = useMemo(
    () => myPoints.reduce((sum, entry) => sum + entry.points, 0),
    [myPoints]
  );

  const level = Math.floor(totalXp / 100) + 1;
  const xpIntoLevel = totalXp % 100;
  const earnedBadges = useMemo(
    () => Array.from(new Set(myPoints.map((p) => p.badgeTitle).filter(Boolean) as string[])),
    [myPoints]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Points, Levels & Achievements
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Earn XP points for attendance consistency, timely homework, and high test scores.
        </p>
      </div>

      {/* Level Progress Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <Sparkles className="w-7 h-7" />
            </div>
            <div>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Scholar Rank · Level {level}
              </p>
              <h2 className="text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                {totalXp} XP
              </h2>
            </div>
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            {100 - xpIntoLevel} XP needed to reach Level {level + 1}
          </p>
        </div>

        <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all"
            style={{ width: `${Math.max(4, xpIntoLevel)}%` }}
          />
        </div>
      </div>

      {/* Badges & Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-3">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            Earned Badges ({earnedBadges.length})
          </h2>
          {earnedBadges.length === 0 ? (
            <p className="text-xs text-slate-500">
              No badges earned yet. Complete homework and attend classes regularly to unlock your first badge.
            </p>
          ) : (
            <div className="space-y-2">
              {earnedBadges.map((b) => (
                <div
                  key={b}
                  className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs font-semibold text-amber-700 dark:text-amber-300"
                >
                  {b}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              XP Points History
            </h2>
          </div>
          {myPoints.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">No XP awards recorded yet.</div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {myPoints.map((entry) => (
                <li key={entry.id} className="px-6 py-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {entry.badgeTitle || entry.reason}
                    </p>
                    <p className="text-slate-500 mt-0.5">
                      {entry.reason} · By {entry.awardedByName} · {formatRelativeTime(entry.awardedAt)}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                    +{entry.points} XP
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/* ─────────────────── 2. CLASS LEADERBOARD ─────────────────── */

export function StudentLeaderboardPage() {
  const { currentStudent, scoped } = useAcademy();

  const studentClass = useMemo(
    () => scoped.classes.find((c) => c.id === currentStudent?.classId) || null,
    [scoped.classes, currentStudent]
  );

  const rankings = useMemo(() => {
    if (!currentStudent) return [];
    const map = new Map<
      string,
      { studentId: string; name: string; rollNo: string; xp: number; badges: number }
    >();

    // Seed with known active classmates if available (local sandbox)
    scoped.students
      .filter((s) => s.classId === currentStudent.classId && s.status === 'active')
      .forEach((s) => {
        map.set(s.id, {
          studentId: s.id,
          name: s.name,
          rollNo: s.rollNo,
          xp: 0,
          badges: 0,
        });
      });

    // Aggregate points ledger entries for the class (works even when Firestore rules restrict students PII)
    scoped.pointsLedger
      .filter((p) => p.classId === currentStudent.classId)
      .forEach((p) => {
        const existing = map.get(p.studentId) || {
          studentId: p.studentId,
          name: p.studentName || 'Classmate',
          rollNo: p.rollNo || '—',
          xp: 0,
          badges: 0,
        };
        existing.xp += p.points;
        if (p.badgeTitle) existing.badges += 1;
        map.set(p.studentId, existing);
      });

    return Array.from(map.values()).sort((a, b) => b.xp - a.xp || a.rollNo.localeCompare(b.rollNo));
  }, [currentStudent, scoped.students, scoped.pointsLedger]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Class Leaderboard
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Friendly XP standings for {studentClass ? `${studentClass.name} (${studentClass.section})` : 'your class'}.
        </p>
      </div>

      {rankings.length === 0 ? (
        <EmptyState
          icon={<Trophy className="w-5 h-5" />}
          title="Leaderboard warming up"
          description="As teachers award XP points and badges to your class, top performers appear here."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5 w-16">Rank</th>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4 text-right">Level</th>
                  <th className="py-3.5 px-4 text-right">Badges</th>
                  <th className="py-3.5 px-5 text-right">Total XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {rankings.map((row, idx) => {
                  const isMe = row.studentId === currentStudent?.id;
                  const level = Math.floor(row.xp / 100) + 1;
                  return (
                    <tr
                      key={row.studentId}
                      className={
                        isMe
                          ? 'bg-emerald-500/8 font-semibold'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors'
                      }
                    >
                      <td className="py-3.5 px-5 font-mono text-sm font-bold text-slate-900 dark:text-white">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-sm font-semibold text-slate-950 dark:text-white">
                          {row.name} {isMe ? '(You)' : ''}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">{row.rollNo}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        Lv. {level}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                        {row.badges}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {row.xp} XP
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

/* ─────────────────── 3. PROFILE, PASSWORD & CONTACT UPDATE ─────────────────── */

export function StudentProfilePage() {
  const {
    currentUser,
    currentStudent,
    authProvider,
    scoped,
    updateOwnPassword,
    submitContactUpdateRequest,
  } = useAcademy();
  const { toast } = useToast();

  const studentClass = useMemo(
    () => scoped.classes.find((c) => c.id === currentStudent?.classId) || null,
    [scoped.classes, currentStudent]
  );

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [requestedPhone, setRequestedPhone] = useState(currentStudent?.parentPhone || '');
  const [requestedParentName, setRequestedParentName] = useState(currentStudent?.parentName || '');
  const [reason, setReason] = useState('');

  const myContactRequests = useMemo(() => {
    if (!currentStudent) return [];
    return scoped.contactRequests
      .filter((c) => c.studentId === currentStudent.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [scoped.contactRequests, currentStudent]);

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({ variant: 'error', title: 'Passwords do not match.' });
      return;
    }
    const res = updateOwnPassword(currentPassword, newPassword);
    if (!res.ok) {
      toast({ variant: 'error', title: 'Update failed', description: res.error });
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    toast({ variant: 'success', title: 'Portal password updated' });
  };

  const handleContactRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const res = submitContactUpdateRequest({
      requestedPhone,
      requestedParentName,
      reason,
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Submission failed', description: res.error });
      return;
    }
    setReason('');
    toast({
      variant: 'success',
      title: 'Contact update request sent to Admin',
      description: 'Your parent WhatsApp number updates as soon as Admin approves it.',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Student Profile & Security
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Review enrollment details, update your portal password, or submit a Parent WhatsApp contact change request.
        </p>
      </div>

      {/* Enrollment Identity Card */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-xs">
        <div>
          <p className="text-slate-500">Student Name</p>
          <p className="text-sm font-bold text-slate-950 dark:text-white mt-0.5 inline-flex items-center gap-1.5">
            <UserCircle className="w-4 h-4 text-emerald-500" />
            {currentStudent?.name}
          </p>
          <p className="font-mono text-slate-500 mt-0.5">Roll #{currentStudent?.rollNo}</p>
        </div>
        <div>
          <p className="text-slate-500">Class & Section</p>
          <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
            {studentClass ? `${studentClass.name} (${studentClass.section})` : '—'}
          </p>
          <p className="text-slate-500 mt-0.5">{studentClass?.timing || ''}</p>
        </div>
        <div>
          <p className="text-slate-500">Portal Email</p>
          <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
            {currentUser?.email}
          </p>
          <p className="text-slate-500 mt-0.5">
            {authProvider === 'firebase' ? 'Secured via Google Auth' : 'Demo Sandbox Account'}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Registered Parent WhatsApp</p>
          <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
            {currentStudent?.parentName} ({currentStudent?.parentRelation})
          </p>
          <p className="font-mono text-emerald-700 dark:text-emerald-400 mt-0.5">
            {currentStudent?.parentPhone}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Password Form */}
        <form
          onSubmit={handlePasswordChange}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4 text-xs"
        >
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-emerald-500" />
            Change Portal Password
          </h2>

          {authProvider === 'firebase' ? (
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              You are signed in using <strong>Google Sign-In</strong>. Password changes and 2-step verification are managed safely inside your Google Account Security settings.
            </p>
          ) : (
            <>
              <div>
                <label className="block text-slate-500 mb-1">Current Password</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Confirm New Password</label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                Update Password
              </button>
            </>
          )}
        </form>

        {/* Parent Contact Update Request */}
        <div className="lg:col-span-7 space-y-4">
          <form
            onSubmit={handleContactRequest}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4 text-xs"
          >
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-emerald-500" />
              Request Parent WhatsApp Number Update
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">New Parent WhatsApp Number</label>
                <input
                  type="tel"
                  required
                  value={requestedPhone}
                  onChange={(e) => setRequestedPhone(e.target.value)}
                  placeholder="+92 300 1234567"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Parent / Guardian Name</label>
                <input
                  type="text"
                  value={requestedParentName}
                  onChange={(e) => setRequestedParentName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Reason for Change</label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Father switched to a new Jazz/Zong WhatsApp number"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-5 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
            >
              Submit Update Request
            </button>
          </form>

          {myContactRequests.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {myContactRequests.map((req) => (
                <div key={req.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Requested: {req.requestedPhone}
                    </p>
                    <p className="text-slate-500 mt-0.5">
                      {req.reason} · {formatRelativeTime(req.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`font-semibold capitalize ${
                      req.status === 'approved'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : req.status === 'rejected'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
