import React from 'react';
import { AlertCircle, ArrowRight, Lock, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import type { AttendanceStatus, PortalType } from '../../types/domain';
import { STATUS_META } from '../../lib/attendanceStats';

export function EduLinkMark({
  accent = 'indigo',
  size = 'md',
}: {
  accent?: 'indigo' | 'cyan' | 'emerald';
  size?: 'sm' | 'md';
}) {
  const boxStyle =
    accent === 'cyan'
      ? 'from-cyan-500 to-teal-600 shadow-cyan-500/25'
      : accent === 'emerald'
      ? 'from-emerald-500 to-green-600 shadow-emerald-500/25'
      : 'from-indigo-500 to-violet-600 shadow-indigo-500/25';

  const dims = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-9 h-9 rounded-xl';

  return (
    <span
      className={`${dims} inline-flex items-center justify-center bg-gradient-to-br ${boxStyle} shadow-md shrink-0 text-white`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
        <path
          d="M4.5 9.2L12 5.5L19.5 9.2L12 12.9L4.5 9.2Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M7.2 11.4V15.4C7.2 16.9 9.35 18.2 12 18.2C14.65 18.2 16.8 16.9 16.8 15.4V11.4"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      className={`inline-flex items-center justify-center gap-2 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-xs font-medium whitespace-nowrap shrink-0 ${className}`}
    >
      {theme === 'dark' ? (
        <>
          <Sun className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">Light</span>
        </>
      ) : (
        <>
          <Moon className="w-3.5 h-3.5 text-indigo-600" />
          <span className="hidden sm:inline">Dark</span>
        </>
      )}
    </button>
  );
}

/**
 * Unboxed semantic status label (Zero-pill discipline + explicit text for color-blind accessibility)
 */
export function StatusText({ status }: { status: AttendanceStatus | 'unmarked' }) {
  if (status === 'unmarked') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 dark:text-slate-500">
        <span className="w-1.5 h-1.5 rounded-full bg-slate-400/70" aria-hidden="true" />
        Unmarked
      </span>
    );
  }
  const meta = STATUS_META[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${meta.textClass}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40">
      <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400 flex items-center justify-center mb-3.5">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-sm leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/8 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
    >
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
      <span className="flex-1 text-xs leading-relaxed">{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-xs font-semibold underline underline-offset-2 whitespace-nowrap"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden">
      <div className="h-11 border-b border-slate-200 dark:border-slate-800 px-4 flex items-center gap-4">
        <div className="h-3 w-20 rounded skeleton-shimmer" />
        <div className="h-3 w-36 rounded skeleton-shimmer" />
        <div className="h-3 w-24 rounded skeleton-shimmer ml-auto" />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-14 border-b last:border-b-0 border-slate-100 dark:border-slate-800/70 px-4 flex items-center gap-4"
        >
          <div className="w-8 h-8 rounded-full skeleton-shimmer shrink-0" />
          <div className="space-y-1.5 flex-1">
            <div className="h-3.5 w-40 rounded skeleton-shimmer" />
            <div className="h-2.5 w-24 rounded skeleton-shimmer" />
          </div>
          <div className="h-7 w-28 rounded-lg skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}

export function PhaseComingSoon({
  portal,
  title,
  phaseLabel,
  description,
  plannedItems,
  primaryPath,
  primaryLabel,
}: {
  portal: PortalType;
  title: string;
  phaseLabel: string;
  description: string;
  plannedItems: string[];
  primaryPath: string;
  primaryLabel: string;
}) {
  const accentBtn =
    portal === 'teacher'
      ? 'bg-cyan-600 hover:bg-cyan-500 text-white'
      : portal === 'student'
      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
      : 'bg-indigo-600 hover:bg-indigo-500 text-white';

  const accentText =
    portal === 'teacher'
      ? 'text-cyan-600 dark:text-cyan-400'
      : portal === 'student'
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-indigo-600 dark:text-indigo-400';

  return (
    <div className="max-w-2xl mx-auto py-10 px-2">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-8 sm:p-10">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-3">
          <Lock className={`w-3.5 h-3.5 ${accentText}`} />
          <span className={`font-medium ${accentText}`}>{phaseLabel}</span>
          <span aria-hidden="true">·</span>
          <span>Phase 1 Shell</span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          {title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
          {description}
        </p>

        <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
            Planned in {phaseLabel}
          </p>
          <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            {plannedItems.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-600 mt-2 shrink-0"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            to={primaryPath}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${accentBtn}`}
          >
            {primaryLabel}
            <ArrowRight className="w-4 h-4" />
          </Link>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Active now in Phase 1
          </span>
        </div>
      </div>
    </div>
  );
}
