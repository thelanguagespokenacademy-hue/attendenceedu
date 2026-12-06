import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  GraduationCap,
  LockKeyhole,
  MessageCircle,
  Shield,
  Users,
} from 'lucide-react';
import { EduLinkMark, ThemeToggle } from '../components/ui/Primitives';
import { useAcademy } from '../context/AcademyContext';
import { getPortalForRole, getPortalLabel } from '../lib/firebaseConfig';

const PORTALS = [
  {
    key: 'admin' as const,
    route: '/admin',
    title: 'Admin Panel',
    description:
      'Owner control desk: students, teachers, fees, invoices, reminders, certificates and reports.',
    cta: 'Open Admin Panel',
    cardClass: 'portal-card-admin',
    icon: Shield,
    iconBox:
      'bg-indigo-500/12 dark:bg-indigo-500/15 border-indigo-500/30 text-indigo-600 dark:text-indigo-300',
    routeColor: 'text-indigo-600 dark:text-indigo-300',
    ctaColor: 'text-indigo-600 dark:text-indigo-300 group-hover:text-indigo-500 dark:group-hover:text-indigo-200',
    glowBg:
      'from-indigo-500/18 via-violet-500/8 to-transparent dark:from-indigo-500/20 dark:via-violet-500/8 dark:to-transparent',
    borderBase: 'border-slate-200/90 dark:border-indigo-500/20',
    roles: 'Owner · Principal · Accountant',
  },
  {
    key: 'teacher' as const,
    route: '/teacher',
    title: 'Teacher Portal',
    description:
      'Mark attendance, enter results and weekly tests, track class performance.',
    cta: 'Open Teacher Portal',
    cardClass: 'portal-card-teacher',
    icon: BookOpenCheck,
    iconBox:
      'bg-cyan-500/12 dark:bg-cyan-500/15 border-cyan-500/30 text-cyan-700 dark:text-cyan-300',
    routeColor: 'text-cyan-700 dark:text-cyan-300',
    ctaColor: 'text-cyan-700 dark:text-cyan-300 group-hover:text-cyan-600 dark:group-hover:text-cyan-200',
    glowBg:
      'from-cyan-500/18 via-teal-500/8 to-transparent dark:from-cyan-500/20 dark:via-teal-500/8 dark:to-transparent',
    borderBase: 'border-slate-200/90 dark:border-cyan-500/20',
    roles: 'Subject & Class Teachers',
  },
  {
    key: 'student' as const,
    route: '/student',
    title: 'Student Portal',
    description:
      'Track attendance, fees, test reports and download certificates.',
    cta: 'Open Student Portal',
    cardClass: 'portal-card-student',
    icon: GraduationCap,
    iconBox:
      'bg-emerald-500/12 dark:bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
    routeColor: 'text-emerald-700 dark:text-emerald-300',
    ctaColor:
      'text-emerald-700 dark:text-emerald-300 group-hover:text-emerald-600 dark:group-hover:text-emerald-200',
    glowBg:
      'from-emerald-500/18 via-green-500/8 to-transparent dark:from-emerald-500/20 dark:via-green-500/8 dark:to-transparent',
    borderBase: 'border-slate-200/90 dark:border-emerald-500/20',
    roles: 'Students · Parents',
  },
];

export function LandingPage() {
  const { currentUser } = useAcademy();
  const activePortal = currentUser ? getPortalForRole(currentUser.role) : null;

  return (
    <div className="relative min-h-screen flex flex-col bg-slate-50 dark:bg-[#060913] text-slate-900 dark:text-slate-100 overflow-x-hidden">
      {/* Subtle architectural dark-mode ambient backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-44 left-1/2 -translate-x-1/2 w-[960px] h-[420px] rounded-full bg-gradient-to-r from-indigo-600/15 via-cyan-500/12 to-emerald-500/15 blur-3xl opacity-70 dark:opacity-100" />
        <div
          className="absolute inset-0 opacity-[0.03] dark:opacity-[0.045]"
          style={{
            backgroundImage:
              'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
            backgroundSize: '64px 64px',
          }}
        />
      </div>

      {/* Strict 3-zone top bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 h-16 sm:h-20 flex items-center justify-between gap-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          <EduLinkMark accent="indigo" size="sm" />
          <span>EduLink</span>
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400">
          <Link
            to="/admin"
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Admin
          </Link>
          <Link
            to="/teacher"
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Teacher
          </Link>
          <Link
            to="/student"
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Student
          </Link>
          <Link
            to="/verify/BSA-2026-ATT-002"
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Verify
          </Link>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <ThemeToggle />
        </div>
      </header>

      {/* Hero + Three Portals */}
      <main className="relative z-10 flex-1 flex flex-col justify-center w-full max-w-6xl mx-auto px-5 sm:px-8 py-12 sm:py-16 lg:py-20">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 mb-4">
            <span>EduLink Academy Suite</span>
            <span className="mx-2 text-slate-300 dark:text-slate-700" aria-hidden="true">
              ·
            </span>
            <span>Pakistan (PKR)</span>
            <span className="mx-2 text-slate-300 dark:text-slate-700" aria-hidden="true">
              ·
            </span>
            <span>Phase 1 Live</span>
          </p>

          <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.08] text-slate-950 dark:text-white [text-wrap:balance]">
            3 Portals. One Shared Backend.
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed [text-wrap:balance]">
            Select a portal to launch its dedicated login, role guard, and workspace.
          </p>

          {currentUser && activePortal && (
            <div className="mt-6 inline-flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
              <span>
                Active session: <strong className="font-semibold text-slate-900 dark:text-white">{currentUser.name}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <Link
                to={`/${activePortal}`}
                className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline underline-offset-4 whitespace-nowrap"
              >
                Resume {getPortalLabel(activePortal)} →
              </Link>
            </div>
          )}
        </div>

        {/* 3 Glowing Portal Cards */}
        <section
          aria-label="Academy portals"
          className="mt-12 sm:mt-14 grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-7"
        >
          {PORTALS.map((portal) => {
            const Icon = portal.icon;
            return (
              <Link
                key={portal.key}
                to={portal.route}
                className={`group relative flex flex-col rounded-2xl border ${portal.borderBase} bg-white/90 dark:bg-[#0D1322]/90 backdrop-blur-sm p-7 sm:p-8 overflow-hidden ${portal.cardClass}`}
              >
                {/* Top corner subtle glow gradient */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full bg-gradient-to-br ${portal.glowBg} blur-2xl opacity-75 group-hover:opacity-100 transition-opacity`}
                />

                {/* Icon Tile + Monospaced Route */}
                <div className="relative flex items-center justify-between gap-4">
                  <div
                    className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${portal.iconBox}`}
                  >
                    <Icon className="w-6 h-6" strokeWidth={1.8} />
                  </div>
                  <span
                    className={`font-mono text-xs font-medium tracking-tight ${portal.routeColor}`}
                  >
                    {portal.route}
                  </span>
                </div>

                {/* Title & Description */}
                <div className="relative mt-7 flex-1">
                  <h2 className="text-xl font-semibold tracking-tight text-slate-950 dark:text-white">
                    {portal.title}
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {portal.description}
                  </p>
                </div>

                {/* Divider & Footer CTA */}
                <div className="relative mt-8 pt-5 border-t border-slate-100 dark:border-slate-800/80 flex flex-col gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-500">
                    {portal.roles}
                  </span>
                  <div
                    className={`inline-flex items-center gap-2 text-sm font-semibold ${portal.ctaColor} transition-colors`}
                  >
                    <span>{portal.cta}</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                </div>
              </Link>
            );
          })}
        </section>

        {/* Quiet 3-column architectural foundation strip */}
        <section className="mt-16 pt-10 border-t border-slate-200/80 dark:border-slate-800/70 grid grid-cols-1 sm:grid-cols-3 gap-8">
          <div className="flex items-start gap-3.5">
            <LockKeyhole className="w-5 h-5 text-indigo-500 dark:text-indigo-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Multi-Tenant & Role Guarded
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Every record is scoped by <span className="font-mono">academyId</span> with Firestore security rules and automatic wrong-role redirection.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <Users className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Live Attendance Sync
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Marks saved in the Teacher Portal immediately reflect in Student calendars and Admin daily/monthly PDF reports.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <MessageCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                WhatsApp-First Parent Alerts
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Auto-queued absent notifications with one-tap <span className="font-mono">wa.me</span> templates in English, Roman Urdu, and Urdu script.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 border-t border-slate-200/70 dark:border-slate-800/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-500">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
          <span>Demo Tenant: Beacon Scholars Academy, Lahore</span>
          <span aria-hidden="true">·</span>
          <span className="font-urdu text-[13px] text-slate-600 dark:text-slate-400" dir="rtl">
            بیکن سکالرز اکیڈمی
          </span>
        </div>
        <div className="flex items-center gap-4 tabular-nums">
          <span>20 Students · 3 Teachers · 30-Day Seed</span>
        </div>
      </footer>
    </div>
  );
}
