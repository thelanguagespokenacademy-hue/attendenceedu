import React, { useMemo } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck2,
  CreditCard,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  Receipt,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { PortalShell, type PortalNavItem } from '../../layouts/PortalShell';
import { useAcademy } from '../../context/AcademyContext';

export function AdminLayout() {
  const { scoped } = useAcademy();

  const queuedAlertsCount = useMemo(
    () => scoped.absentAlerts.filter((a) => a.status === 'queued').length,
    [scoped.absentAlerts]
  );

  const pendingStudentApprovals = useMemo(
    () =>
      scoped.registrationRequests.filter(
        (r) => r.type === 'student' && r.status === 'pending'
      ).length,
    [scoped.registrationRequests]
  );

  const pendingTeacherApprovals = useMemo(
    () =>
      scoped.registrationRequests.filter(
        (r) => r.type === 'teacher' && r.status === 'pending'
      ).length,
    [scoped.registrationRequests]
  );

  const unpaidInvoicesCount = useMemo(
    () => scoped.invoices.filter((i) => i.status !== 'paid').length,
    [scoped.invoices]
  );

  const pendingContactRequests = useMemo(
    () => scoped.contactRequests.filter((c) => c.status === 'pending').length,
    [scoped.contactRequests]
  );

  const activeNavItems: PortalNavItem[] = [
    { to: '/admin', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard, end: true },
    {
      to: '/admin/students',
      label: 'Students & Admissions',
      shortLabel: 'Students',
      icon: GraduationCap,
      badgeCount: pendingStudentApprovals,
    },
    {
      to: '/admin/teachers',
      label: 'Teachers & Faculty',
      shortLabel: 'Teachers',
      icon: Users,
      badgeCount: pendingTeacherApprovals,
    },
    { to: '/admin/classes', label: 'Classes & Timetable', shortLabel: 'Classes', icon: BookOpen },
    {
      to: '/admin/attendance',
      label: 'Attendance Reports',
      shortLabel: 'Attendance',
      icon: CalendarCheck2,
      badgeCount: queuedAlertsCount,
    },
    { to: '/admin/fee-structure', label: 'Fee Structure', shortLabel: 'Fees', icon: FileSpreadsheet },
    {
      to: '/admin/invoices',
      label: 'Invoices (PDF)',
      shortLabel: 'Invoices',
      icon: Receipt,
      badgeCount: unpaidInvoicesCount,
    },
    { to: '/admin/reminders', label: 'Fee Reminders', shortLabel: 'Reminders', icon: Bell },
    { to: '/admin/payments', label: 'Payments & Defaulters', shortLabel: 'Payments', icon: CreditCard },
    { to: '/admin/results', label: 'Results Overview', shortLabel: 'Results', icon: BarChart3 },
    { to: '/admin/certificates', label: 'Certificates & QR', shortLabel: 'Certs', icon: Award },
    { to: '/admin/expenses', label: 'Salaries & Expenses', shortLabel: 'Expenses', icon: Wallet },
    { to: '/admin/notices', label: 'Announcements', shortLabel: 'Notices', icon: Megaphone },
    { to: '/admin/roles', label: 'Roles & Permissions', shortLabel: 'Roles', icon: ShieldCheck },
    {
      to: '/admin/settings',
      label: 'Academy Settings',
      shortLabel: 'Settings',
      icon: Settings,
      badgeCount: pendingContactRequests,
    },
    { to: '/admin/activity-log', label: 'Activity Log', shortLabel: 'Audit Log', icon: ShieldCheck },
  ];

  return (
    <PortalShell
      portal="admin"
      portalTitle="Admin Panel"
      accent="indigo"
      activeNavItems={activeNavItems}
    />
  );
}
