import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, RotateCcw, X } from 'lucide-react';
import type { PortalType } from '../types/domain';
import { useAcademy } from '../context/AcademyContext';
import { useToast } from '../context/ToastContext';
import { getRoleLabel } from '../lib/firebaseConfig';
import { EduLinkMark, ThemeToggle } from '../components/ui/Primitives';

export interface PortalNavItem {
  to: string;
  label: string;
  shortLabel?: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  end?: boolean;
  badgeCount?: number;
  upcomingPhase?: string; // e.g. 'P2', 'P3', 'P4'
}

interface PortalShellProps {
  portal: PortalType;
  portalTitle: string;
  accent: 'indigo' | 'cyan' | 'emerald';
  activeNavItems: PortalNavItem[];
  roadmapNavItems?: PortalNavItem[];
}

const ACCENT_MAP = {
  indigo: {
    activeLink:
      'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25 font-semibold',
    activeIcon: 'text-indigo-600 dark:text-indigo-400',
    mobileActive: 'text-indigo-600 dark:text-indigo-400',
    avatar:
      'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    portalLabel: 'text-indigo-600 dark:text-indigo-400',
    countText: 'text-indigo-600 dark:text-indigo-300',
  },
  cyan: {
    activeLink:
      'bg-cyan-500/12 text-cyan-800 dark:text-cyan-300 border-cyan-500/25 font-semibold',
    activeIcon: 'text-cyan-700 dark:text-cyan-400',
    mobileActive: 'text-cyan-700 dark:text-cyan-400',
    avatar: 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border-cyan-500/30',
    portalLabel: 'text-cyan-700 dark:text-cyan-400',
    countText: 'text-cyan-700 dark:text-cyan-300',
  },
  emerald: {
    activeLink:
      'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/25 font-semibold',
    activeIcon: 'text-emerald-700 dark:text-emerald-400',
    mobileActive: 'text-emerald-700 dark:text-emerald-400',
    avatar:
      'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
    portalLabel: 'text-emerald-700 dark:text-emerald-400',
    countText: 'text-emerald-700 dark:text-emerald-300',
  },
};

export function PortalShell({
  portal,
  portalTitle,
  accent,
  activeNavItems,
  roadmapNavItems = [],
}: PortalShellProps) {
  const { currentUser, scoped, logout, resetDemoData } = useAcademy();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const styles = ACCENT_MAP[accent];

  const allItems = [...activeNavItems, ...roadmapNavItems];
  const currentItem =
    allItems.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) || activeNavItems[0];

  const handleSignOut = () => {
    logout();
    toast({
      variant: 'info',
      title: 'Signed out',
      description: `Session ended for ${portalTitle}.`,
    });
    navigate(`/${portal}/login`, { replace: true });
  };

  const handleResetDemo = () => {
    resetDemoData();
    toast({
      variant: 'success',
      title: 'Demo dataset restored',
      description: 'Fresh 30-day attendance, leave requests, and alert logs loaded.',
    });
  };

  const renderSidebarContent = (onItemClick?: () => void) => (
    <div className="flex flex-col h-full">
      {/* Brand + Academy Identity */}
      <div className="px-4 h-16 flex items-center justify-between border-b border-slate-200 dark:border-slate-800/90 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <EduLinkMark accent={accent} size="sm" />
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight text-slate-950 dark:text-white truncate">
              EduLink
            </p>
            <p className={`text-[11px] font-medium truncate ${styles.portalLabel}`}>
              {portalTitle}
            </p>
          </div>
        </div>
        {onItemClick && (
          <button
            type="button"
            onClick={onItemClick}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Tenant Context (Quiet typographic block, no pills) */}
      {scoped.academy && (
        <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800/70 shrink-0">
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
            {scoped.academy.name}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
            {scoped.academy.city} · Session {scoped.academy.session}
          </p>
        </div>
      )}

      {/* Navigation */}
      <nav aria-label={`${portalTitle} navigation`} className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          <p className="px-2.5 mb-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Workspace
          </p>
          <ul className="space-y-1">
            {activeNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onItemClick}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-[13px] border transition-colors ${
                        isActive
                          ? styles.activeLink
                          : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive
                                ? styles.activeIcon
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                            strokeWidth={1.85}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                          <span
                            className={`font-mono text-[11px] font-semibold tabular-nums ${styles.countText}`}
                          >
                            {item.badgeCount}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>

        {roadmapNavItems.length > 0 && (
          <div>
            <p className="px-2.5 mb-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">
              Upcoming
            </p>
            <ul className="space-y-0.5">
              {roadmapNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={onItemClick}
                      className={({ isActive }) =>
                        `flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-[12.5px] border transition-colors ${
                          isActive
                            ? styles.activeLink
                            : 'border-transparent text-slate-500 dark:text-slate-500 hover:bg-slate-100/70 dark:hover:bg-slate-800/40 hover:text-slate-700 dark:hover:text-slate-300'
                        }`
                      }
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-3.5 h-3.5 shrink-0 opacity-75" strokeWidth={1.75} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.upcomingPhase && (
                        <span className="font-mono text-[10px] text-slate-400 dark:text-slate-600 shrink-0">
                          {item.upcomingPhase}
                        </span>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </nav>

      {/* Account Footer */}
      {currentUser && (
        <div className="p-3 border-t border-slate-200 dark:border-slate-800/90 space-y-2 shrink-0">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <span
              className={`w-8 h-8 rounded-full border flex items-center justify-center text-xs font-semibold shrink-0 ${styles.avatar}`}
            >
              {currentUser.avatarInitials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentUser.name}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {getRoleLabel(currentUser.role)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSignOut}
              className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
            {portal === 'admin' && (
              <button
                type="button"
                onClick={handleResetDemo}
                title="Restore demo seed data"
                aria-label="Restore demo seed data"
                className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0B101D] z-30">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#0B101D] border-r border-slate-200 dark:border-slate-800 h-full shadow-2xl">
            {renderSidebarContent(() => setDrawerOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Clean Contextual Top Bar */}
        <header className="sticky top-0 z-20 h-12 sm:h-16 border-b border-slate-200 dark:border-slate-800/90 bg-white/85 dark:bg-[#070B14]/85 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap">
                {portalTitle}
              </span>
              <span
                className="hidden sm:inline text-slate-300 dark:text-slate-700"
                aria-hidden="true"
              >
                /
              </span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {currentItem?.label || 'Overview'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {scoped.academy && (
              <span className="hidden md:inline font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {scoped.academy.id}
              </span>
            )}
            <ThemeToggle />
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 min-w-0">
          <Outlet />
        </main>

        {/* Mobile Bottom Tab Navigation (active Phase 1 screens) */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-12 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B101D]/95 backdrop-blur-md flex items-center overflow-x-auto no-scrollbar px-1"
        >
          {activeNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex-1 min-w-[76px] h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors whitespace-nowrap px-1 ${
                    isActive
                      ? styles.mobileActive
                      : 'text-slate-500 dark:text-slate-400'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.9} />
                <span className="truncate max-w-[74px]">{item.shortLabel || item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
