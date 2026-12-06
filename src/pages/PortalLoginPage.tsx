import React, { useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  LogOut,
  Shield,
  UserPlus,
} from 'lucide-react';
import type { PortalType } from '../types/domain';
import { useAcademy } from '../context/AcademyContext';
import { useToast } from '../context/ToastContext';
import {
  canAccessPortal,
  getPortalForRole,
  getPortalHomePath,
  getPortalLabel,
  getRoleLabel,
} from '../lib/firebaseConfig';
import { EduLinkMark, ErrorBanner, ThemeToggle } from '../components/ui/Primitives';

const PORTAL_STYLE: Record<
  PortalType,
  {
    name: string;
    subtitle: string;
    route: string;
    accent: 'indigo' | 'cyan' | 'emerald';
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    glow: string;
    iconBox: string;
    btn: string;
    ring: string;
    accentText: string;
    defaultEmail: string;
  }
> = {
  admin: {
    name: 'Admin Panel',
    subtitle: 'Sign in with an Owner, Principal, or Accountant account.',
    route: '/admin',
    accent: 'indigo',
    icon: Shield,
    glow: 'from-indigo-600/20 via-violet-500/10 to-transparent',
    iconBox:
      'bg-indigo-500/15 border-indigo-500/30 text-indigo-600 dark:text-indigo-300',
    btn: 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20',
    ring: 'focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20',
    accentText: 'text-indigo-600 dark:text-indigo-400',
    defaultEmail: 'owner@beaconscholars.pk',
  },
  teacher: {
    name: 'Teacher Portal',
    subtitle: 'Dedicated workspace for faculty attendance, leave approvals, and class reports.',
    route: '/teacher',
    accent: 'cyan',
    icon: BookOpenCheck,
    glow: 'from-cyan-500/20 via-teal-500/10 to-transparent',
    iconBox:
      'bg-cyan-500/15 border-cyan-500/30 text-cyan-700 dark:text-cyan-300',
    btn: 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-600/20',
    ring: 'focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20',
    accentText: 'text-cyan-700 dark:text-cyan-400',
    defaultEmail: 'usman@beaconscholars.pk',
  },
  student: {
    name: 'Student Portal',
    subtitle: 'Student and parent access to attendance calendars, notices, and leave requests.',
    route: '/student',
    accent: 'emerald',
    icon: GraduationCap,
    glow: 'from-emerald-500/20 via-green-500/10 to-transparent',
    iconBox:
      'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
    btn: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20',
    ring: 'focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20',
    accentText: 'text-emerald-700 dark:text-emerald-400',
    defaultEmail: 'ahmed.ali@student.beaconscholars.pk',
  },
};

export function PortalLoginPage({ portal }: { portal: PortalType }) {
  const cfg = PORTAL_STYLE[portal];
  const Icon = cfg.icon;
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const {
    currentUser,
    firebaseUser,
    pendingGoogleApplicant,
    demoUsers,
    allAcademies,
    getClassesForAcademy,
    loginWithGoogle,
    connectGoogleForRegistration,
    loginWithCredentials,
    loginAsDemoUser,
    submitRegistrationRequest,
    logout,
  } = useAcademy();
  const redirectFrom = (location.state as { from?: string } | null)?.from;

  const canSelfRegister = portal === 'teacher' || portal === 'student';
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');

  // Sign-in state
  const [email, setEmail] = useState(cfg.defaultEmail);
  const [password, setPassword] = useState('demo123');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [loadingUserId, setLoadingUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Registration state (new teacher / new student awaiting Admin approval)
  const [regAcademyId, setRegAcademyId] = useState(allAcademies[0]?.id || 'acad_beacon_lhr');
  const regClasses = useMemo(
    () => getClassesForAcademy(regAcademyId),
    [getClassesForAcademy, regAcademyId]
  );
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regClassId, setRegClassId] = useState(regClasses[0]?.id || '');
  const [regGender, setRegGender] = useState<'male' | 'female'>('male');
  const [regParentName, setRegParentName] = useState('');
  const [regParentRelation, setRegParentRelation] = useState<'Father' | 'Mother' | 'Guardian'>('Father');
  const [regQualification, setRegQualification] = useState('');
  const [regSubjects, setRegSubjects] = useState('');
  const [regSuccess, setRegSuccess] = useState<{ name: string; email: string } | null>(null);

  const portalDemoUsers = useMemo(() => {
    if (portal === 'admin') {
      return demoUsers.filter(
        (u) =>
          (u.role === 'owner' || u.role === 'principal' || u.role === 'accountant') &&
          u.academyId === 'acad_beacon_lhr'
      );
    }
    if (portal === 'teacher') {
      return demoUsers.filter(
        (u) => u.role === 'teacher' && u.academyId === 'acad_beacon_lhr'
      );
    }
    // Student portal: show 5 diverse demo students including low-attendance examples
    const featuredIds = ['usr_stu_01', 'usr_stu_02', 'usr_stu_03', 'usr_stu_07', 'usr_stu_11'];
    return demoUsers.filter((u) => featuredIds.includes(u.id));
  }, [demoUsers, portal]);

  const secondaryTenantUser = useMemo(() => {
    if (portal === 'admin') return demoUsers.find((u) => u.id === 'usr_isb_owner');
    if (portal === 'teacher') return demoUsers.find((u) => u.id === 'usr_isb_tch');
    return demoUsers.find((u) => u.id === 'usr_isb_stu_1');
  }, [demoUsers, portal]);

  // If already logged in with a valid role for this portal, jump straight into workspace
  if (currentUser && canAccessPortal(currentUser.role, portal)) {
    return <Navigate to={getPortalHomePath(portal)} replace />;
  }

  const wrongPortalLoggedIn =
    currentUser && !canAccessPortal(currentUser.role, portal)
      ? getPortalForRole(currentUser.role)
      : null;

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    const res = await loginWithGoogle(portal);
    setGoogleLoading(false);

    if (res.needsRegistration && canSelfRegister) {
      setRegName(res.needsRegistration.name);
      setRegEmail(res.needsRegistration.email);
      setAuthMode('register');
      setError(res.error || null);
      return;
    }

    if (!res.ok || !res.user || !res.targetPortal) {
      setError(res.error || 'Google Sign-In failed.');
      return;
    }

    if (res.redirectedFromPortal) {
      toast({
        variant: 'warning',
        title: `Role guard redirected to ${getPortalLabel(res.targetPortal)}`,
        description: `${res.user.name} holds the ${getRoleLabel(res.user.role)} role and cannot enter ${cfg.name}.`,
      });
    } else {
      toast({
        variant: 'success',
        title: `Welcome, ${res.user.name}`,
        description: `Connected via Google Auth to Firebase Firestore.`,
      });
    }
    const targetPath =
      redirectFrom && redirectFrom.startsWith(`/${res.targetPortal}`)
        ? redirectFrom
        : getPortalHomePath(res.targetPortal);
    navigate(targetPath, { replace: true });
  };

  const handleConnectGoogleApply = async () => {
    setError(null);
    setGoogleLoading(true);
    const res = await connectGoogleForRegistration();
    setGoogleLoading(false);
    if (!res.ok) {
      setError(res.error || 'Could not connect Google account.');
      return;
    }
    if (res.name) setRegName(res.name);
    if (res.email) setRegEmail(res.email);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid academy email address.');
      return;
    }
    if (password.length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }

    setSubmitting(true);
    const res = await loginWithCredentials(email, password, portal);
    setSubmitting(false);

    if (!res.ok || !res.user || !res.targetPortal) {
      setError(res.error || 'Unable to sign in.');
      return;
    }

    if (res.redirectedFromPortal) {
      toast({
        variant: 'warning',
        title: `Role guard redirected to ${getPortalLabel(res.targetPortal)}`,
        description: `${res.user.name} holds the ${getRoleLabel(res.user.role)} role and cannot enter ${cfg.name}.`,
      });
    } else {
      toast({
        variant: 'success',
        title: `Welcome, ${res.user.name}`,
        description: `Signed in to ${cfg.name}.`,
      });
    }
    const targetPath =
      redirectFrom && redirectFrom.startsWith(`/${res.targetPortal}`)
        ? redirectFrom
        : getPortalHomePath(res.targetPortal);
    navigate(targetPath, { replace: true });
  };

  const handleDemoClick = async (userId: string) => {
    setError(null);
    setLoadingUserId(userId);
    const res = await loginAsDemoUser(userId);
    setLoadingUserId(null);

    if (!res.ok || !res.user || !res.targetPortal) {
      setError(res.error || 'Demo sign-in failed.');
      return;
    }
    const acad = allAcademies.find((a) => a.id === res.user!.academyId);
    toast({
      variant: 'success',
      title: `Signed in as ${res.user.name}`,
      description: `${getRoleLabel(res.user.role)} · ${acad?.name || ''}`,
    });
    const targetPath =
      redirectFrom && redirectFrom.startsWith(`/${res.targetPortal}`)
        ? redirectFrom
        : getPortalHomePath(res.targetPortal);
    navigate(targetPath, { replace: true });
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!regName.trim() || !regEmail.trim().includes('@')) {
      setError('Please enter your full name and valid email.');
      return;
    }
    if (!firebaseUser && regPassword.length < 4) {
      setError('Please create a password (4+ chars) or connect your Google account first.');
      return;
    }
    if (!regPhone.trim()) {
      setError('Please enter a valid WhatsApp / phone number.');
      return;
    }
    if (portal === 'student' && (!regParentName.trim() || !regClassId)) {
      setError('Please select a class and enter parent/guardian name.');
      return;
    }

    setSubmitting(true);
    const res = await submitRegistrationRequest({
      academyId: regAcademyId,
      type: portal === 'teacher' ? 'teacher' : 'student',
      name: regName,
      email: regEmail,
      phone: regPhone,
      password: regPassword,
      classId: portal === 'student' ? regClassId : undefined,
      gender: portal === 'student' ? regGender : undefined,
      parentName: portal === 'student' ? regParentName : undefined,
      parentRelation: portal === 'student' ? regParentRelation : undefined,
      parentPhone: portal === 'student' ? regPhone : undefined,
      qualification: portal === 'teacher' ? regQualification : undefined,
      requestedSubjectNames: portal === 'teacher' ? regSubjects : undefined,
      requestedClassIds: portal === 'teacher' && regClassId ? [regClassId] : undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Could not submit application.');
      return;
    }

    setRegSuccess({ name: regName.trim(), email: regEmail.trim().toLowerCase() });
    toast({
      variant: 'success',
      title: 'Application submitted for Admin approval',
      description: `An Academy Admin can now approve ${regName.trim()} from the Admin Panel.`,
    });
    setRegName('');
    setRegEmail('');
    setRegPhone('');
    setRegPassword('');
    setRegParentName('');
    setRegQualification('');
    setRegSubjects('');
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-slate-50 dark:bg-[#060913] text-slate-900 dark:text-slate-100">
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed -top-40 left-1/2 -translate-x-1/2 w-[780px] h-[360px] rounded-full bg-gradient-to-b ${cfg.glow} blur-3xl`}
      />

      {/* Minimal standalone portal login header (zero cross-portal links) */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All Portals</span>
        </Link>

        <div className="flex items-center gap-2 font-mono text-xs text-slate-500 dark:text-slate-400">
          <EduLinkMark accent={cfg.accent} size="sm" />
          <span className="font-sans font-semibold text-sm text-slate-900 dark:text-white">
            EduLink
          </span>
          <span aria-hidden="true">/</span>
          <span className={cfg.accentText}>{portal}</span>
        </div>

        <ThemeToggle />
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-5 sm:px-8 py-10">
        <div className="w-full max-w-5xl space-y-6">
          {wrongPortalLoggedIn && currentUser && (
            <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-amber-800 dark:text-amber-200">
                  Signed in as {currentUser.name} ({getRoleLabel(currentUser.role)})
                </p>
                <p className="text-xs text-amber-700/90 dark:text-amber-300/80 mt-0.5">
                  Role guard restricts this session to {getPortalLabel(wrongPortalLoggedIn)}. Sign out to switch portals.
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <Link
                  to={getPortalHomePath(wrongPortalLoggedIn)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white transition-colors whitespace-nowrap"
                >
                  Open {getPortalLabel(wrongPortalLoggedIn)}
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-amber-500/40 text-amber-800 dark:text-amber-200 hover:bg-amber-500/15 transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Credential Form */}
            <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-7 sm:p-9 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center ${cfg.iconBox}`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={1.8} />
                  </div>
                  {canSelfRegister ? (
                    <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('signin');
                          setError(null);
                          setRegSuccess(null);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          authMode === 'signin'
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('register');
                          setError(null);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          authMode === 'register'
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Apply / Register
                      </button>
                    </div>
                  ) : (
                    <span className={`font-mono text-xs font-medium ${cfg.accentText}`}>
                      {cfg.route}/login
                    </span>
                  )}
                </div>

                {authMode === 'signin' || !canSelfRegister ? (
                  <>
                    <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                      {cfg.name} Sign In
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {cfg.subtitle}
                    </p>

                    <div className="mt-6 space-y-3">
                      {error && <ErrorBanner message={error} />}
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={googleLoading || submitting}
                        className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
                      >
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                          />
                        </svg>
                        <span>
                          {googleLoading ? 'Connecting Firebase…' : 'Continue with Google (Firebase Cloud)'}
                        </span>
                      </button>

                      <div className="relative flex items-center py-1">
                        <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                        <span className="shrink mx-3 text-[11px] uppercase tracking-wider text-slate-400">
                          or local sandbox credentials
                        </span>
                        <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                      </div>
                    </div>

                    <form onSubmit={handleSubmit} className="mt-3 space-y-4" noValidate>

                      <div>
                        <label
                          htmlFor="portal-email"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                        >
                          Academy Email
                        </label>
                        <input
                          id="portal-email"
                          type="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={cfg.defaultEmail}
                          className={`w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none transition-colors ${cfg.ring}`}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="portal-password"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                        >
                          Password
                        </label>
                        <div className="relative">
                          <input
                            id="portal-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter password"
                            className={`w-full h-11 pl-3.5 pr-11 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none transition-colors ${cfg.ring}`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className={`w-full h-11 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all disabled:opacity-60 ${cfg.btn}`}
                      >
                        {submitting ? (
                          <span>Verifying role & academy…</span>
                        ) : (
                          <>
                            <span>Continue to {cfg.name}</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </form>
                  </>
                ) : (
                  <>
                    <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                      {portal === 'teacher' ? 'New Teacher Application' : 'New Student Admission Request'}
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Submit your details to join an academy. Your account activates as soon as the Academy Admin approves it.
                    </p>

                    {regSuccess ? (
                      <div className="mt-6 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5 space-y-3">
                        <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-sm">
                          <CheckCircle2 className="w-5 h-5 shrink-0" />
                          <span>Application Sent for Admin Approval</span>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          <strong>{regSuccess.name}</strong> (<span className="font-mono">{regSuccess.email}</span>) has been queued in the Admin Panel. Once approved, sign in here using your chosen password.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setEmail(regSuccess.email);
                            setPassword('');
                            setRegSuccess(null);
                            setAuthMode('signin');
                          }}
                          className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline underline-offset-4"
                        >
                          Back to Sign In →
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-3.5" noValidate>
                        {error && <ErrorBanner message={error} />}

                        {firebaseUser ? (
                          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                            <span className="text-emerald-800 dark:text-emerald-300 truncate">
                              Google verified: <strong className="font-mono">{pendingGoogleApplicant?.email || firebaseUser.email}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={logout}
                              className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:underline shrink-0"
                            >
                              Switch
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={handleConnectGoogleApply}
                            disabled={googleLoading}
                            className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-2 transition-colors"
                          >
                            <span>
                              {googleLoading ? 'Connecting Google…' : 'Verify with Google Account (saves directly to Firestore)'}
                            </span>
                          </button>
                        )}

                        <div>
                          <label htmlFor="reg-acad" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                            Select Academy
                          </label>
                          <select
                            id="reg-acad"
                            value={regAcademyId}
                            onChange={(e) => {
                              const nextAcad = e.target.value;
                              setRegAcademyId(nextAcad);
                              const nextCls = getClassesForAcademy(nextAcad);
                              setRegClassId(nextCls[0]?.id || '');
                            }}
                            className={`w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none ${cfg.ring}`}
                          >
                            {allAcademies.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.name} ({a.city})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                              Full Name
                            </label>
                            <input
                              id="reg-name"
                              type="text"
                              value={regName}
                              onChange={(e) => setRegName(e.target.value)}
                              placeholder={portal === 'teacher' ? 'Sir / Ms. Full Name' : 'Student Full Name'}
                              className={`w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none ${cfg.ring}`}
                            />
                          </div>
                          <div>
                            <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                              {portal === 'student' ? 'Parent WhatsApp Phone' : 'Mobile / WhatsApp'}
                            </label>
                            <input
                              id="reg-phone"
                              type="tel"
                              value={regPhone}
                              onChange={(e) => setRegPhone(e.target.value)}
                              placeholder="+92 300 XXXXXXX"
                              className={`w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono outline-none ${cfg.ring}`}
                            />
                          </div>
                        </div>

                        {portal === 'student' ? (
                          <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label htmlFor="reg-class" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                  Desired Class
                                </label>
                                <select
                                  id="reg-class"
                                  value={regClassId}
                                  onChange={(e) => setRegClassId(e.target.value)}
                                  className={`w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none ${cfg.ring}`}
                                >
                                  {regClasses.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.name} ({c.section})
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label htmlFor="reg-gender" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                  Gender
                                </label>
                                <select
                                  id="reg-gender"
                                  value={regGender}
                                  onChange={(e) => setRegGender(e.target.value as 'male' | 'female')}
                                  className={`w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none ${cfg.ring}`}
                                >
                                  <option value="male">Male</option>
                                  <option value="female">Female</option>
                                </select>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label htmlFor="reg-parent" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                  Parent / Guardian Name
                                </label>
                                <input
                                  id="reg-parent"
                                  type="text"
                                  value={regParentName}
                                  onChange={(e) => setRegParentName(e.target.value)}
                                  placeholder="Father / Guardian name"
                                  className={`w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none ${cfg.ring}`}
                                />
                              </div>
                              <div>
                                <label htmlFor="reg-rel" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                  Relation
                                </label>
                                <select
                                  id="reg-rel"
                                  value={regParentRelation}
                                  onChange={(e) =>
                                    setRegParentRelation(e.target.value as 'Father' | 'Mother' | 'Guardian')
                                  }
                                  className={`w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none ${cfg.ring}`}
                                >
                                  <option value="Father">Father</option>
                                  <option value="Mother">Mother</option>
                                  <option value="Guardian">Guardian</option>
                                </select>
                              </div>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label htmlFor="reg-qual" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                  Qualification
                                </label>
                                <input
                                  id="reg-qual"
                                  type="text"
                                  value={regQualification}
                                  onChange={(e) => setRegQualification(e.target.value)}
                                  placeholder="e.g. M.Phil Physics (PU)"
                                  className={`w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none ${cfg.ring}`}
                                />
                              </div>
                              <div>
                                <label htmlFor="reg-subj" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                  Subjects Taught
                                </label>
                                <input
                                  id="reg-subj"
                                  type="text"
                                  value={regSubjects}
                                  onChange={(e) => setRegSubjects(e.target.value)}
                                  placeholder="e.g. Physics, Maths"
                                  className={`w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none ${cfg.ring}`}
                                />
                              </div>
                            </div>
                          </>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                              Login Email
                            </label>
                            <input
                              id="reg-email"
                              type="email"
                              value={regEmail}
                              onChange={(e) => setRegEmail(e.target.value)}
                              placeholder="name@beaconscholars.pk"
                              className={`w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none ${cfg.ring}`}
                            />
                          </div>
                          <div>
                            <label htmlFor="reg-pass" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                              Create Password
                            </label>
                            <input
                              id="reg-pass"
                              type="password"
                              value={regPassword}
                              onChange={(e) => setRegPassword(e.target.value)}
                              placeholder="Min 4 characters"
                              className={`w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none ${cfg.ring}`}
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={submitting}
                          className={`w-full h-11 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all disabled:opacity-60 ${cfg.btn}`}
                        >
                          <UserPlus className="w-4 h-4" />
                          <span>{submitting ? 'Submitting…' : 'Submit for Admin Approval'}</span>
                        </button>
                      </form>
                    )}
                  </>
                )}
              </div>

              <p className="mt-7 pt-5 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Tip: Signing in with a different role’s email (e.g. a teacher email here) demonstrates automatic role-guard redirection. Demo password: <span className="font-mono text-slate-700 dark:text-slate-300">demo123</span>.
              </p>
            </section>

            {/* One-Click Demo Accounts */}
            <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B101D]/90 p-7 sm:p-9 flex flex-col justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Instant Demo Accounts
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Beacon Scholars Academy, Lahore · <span className="font-mono">acad_beacon_lhr</span>
                </p>

                <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800/80 border-y border-slate-100 dark:border-slate-800/80">
                  {portalDemoUsers.map((user) => {
                    const isLowAttDemo = user.id === 'usr_stu_03' || user.id === 'usr_stu_07';
                    const isLoading = loadingUserId === user.id;
                    return (
                      <button
                        key={user.id}
                        type="button"
                        disabled={Boolean(loadingUserId)}
                        onClick={() => handleDemoClick(user.id)}
                        className="w-full py-3.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/50 transition-colors group disabled:opacity-60"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-9 h-9 rounded-full border flex items-center justify-center text-xs font-semibold shrink-0 ${cfg.iconBox}`}
                          >
                            {user.avatarInitials}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {user.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {getRoleLabel(user.role)}
                              {user.title ? ` · ${user.title}` : ''}
                              {isLowAttDemo ? ' · Low attendance' : ''}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${cfg.accentText}`}
                        >
                          {isLoading ? 'Entering…' : 'Enter'}
                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Isolated 2nd Academy switcher to prove multi-tenant academyId scoping */}
              {secondaryTenantUser && (
                <div className="mt-6 pt-5 border-t border-slate-200/80 dark:border-slate-800/80">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2.5">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Test multi-tenant isolation (separate academy)</span>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(loadingUserId)}
                    onClick={() => handleDemoClick(secondaryTenantUser.id)}
                    className="w-full py-3 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 flex items-center justify-between gap-3 text-left transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {secondaryTenantUser.name} · Crescent Science Academy (Islamabad)
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        academyId: acad_crescent_isb (zero Lahore data visible)
                      </p>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
