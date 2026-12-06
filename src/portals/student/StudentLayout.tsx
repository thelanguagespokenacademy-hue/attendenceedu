import React, { useMemo } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  ClipboardList,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  Megaphone,
  Receipt,
  Send,
  TrendingUp,
  Trophy,
  UserCircle,
} from 'lucide-react';
import { PortalShell, type PortalNavItem } from '../../layouts/PortalShell';
import { useAcademy } from '../../context/AcademyContext';

export function StudentLayout() {
  const { scoped, currentStudent } = useAcademy();

  const pendingLeaveCount = useMemo(() => {
    if (!currentStudent) return 0;
    return scoped.leaveRequests.filter(
      (l) => l.studentId === currentStudent.id && l.status === 'pending'
    ).length;
  }, [scoped.leaveRequests, currentStudent]);

  const pendingHomeworkCount = useMemo(() => {
    if (!currentStudent) return 0;
    const classHomework = scoped.homework.filter((h) => h.classId === currentStudent.classId);
    return classHomework.filter(
      (h) => !scoped.submissions.some((s) => s.homeworkId === h.id && s.studentId === currentStudent.id)
    ).length;
  }, [scoped.homework, scoped.submissions, currentStudent]);

  const activeNavItems: PortalNavItem[] = [
    { to: '/student', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/student/attendance', label: 'Attendance Calendar', shortLabel: 'Attendance', icon: Calendar },
    { to: '/student/daily-results', label: 'Daily Results', shortLabel: 'Daily', icon: ClipboardList },
    { to: '/student/weekly-tests', label: 'Weekly Test Reports', shortLabel: 'Tests', icon: TrendingUp },
    { to: '/student/invoices', label: 'Fee Invoices (PDF)', shortLabel: 'Invoices', icon: Receipt },
    { to: '/student/payments', label: 'Reminders & Payments', shortLabel: 'Payments', icon: Bell },
    { to: '/student/certificates', label: 'My Certificates', shortLabel: 'Certs', icon: Award },
    {
      to: '/student/homework',
      label: 'Homework',
      shortLabel: 'Homework',
      icon: BookOpen,
      badgeCount: pendingHomeworkCount,
    },
    { to: '/student/timetable', label: 'Timetable & Tests', shortLabel: 'Timetable', icon: CalendarDays },
    {
      to: '/student/leave-requests',
      label: 'Leave Requests',
      shortLabel: 'Leave',
      icon: Send,
      badgeCount: pendingLeaveCount,
    },
    { to: '/student/notices', label: 'Notices', shortLabel: 'Notices', icon: Megaphone },
    { to: '/student/achievements', label: 'Points & Levels', shortLabel: 'XP', icon: FileSpreadsheet },
    { to: '/student/leaderboard', label: 'Class Leaderboard', shortLabel: 'Ranks', icon: Trophy },
    { to: '/student/materials', label: 'Study Materials', shortLabel: 'Notes', icon: Download },
    { to: '/student/profile', label: 'Profile & Password', shortLabel: 'Profile', icon: UserCircle },
  ];

  return (
    <PortalShell
      portal="student"
      portalTitle="Student Portal"
      accent="emerald"
      activeNavItems={activeNavItems}
    />
  );
}
