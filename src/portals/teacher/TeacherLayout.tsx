import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Award,
  BookMarked,
  CalendarCheck2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileText,
  FolderUp,
  LayoutDashboard,
  Megaphone,
  MessageCircle,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { PortalShell, type PortalNavItem } from '../../layouts/PortalShell';
import { useAcademy } from '../../context/AcademyContext';
import { computeSummary } from '../../lib/attendanceStats';
import { addDaysISO, getTodayISO } from '../../lib/dateUtils';

export function TeacherLayout() {
  const { scoped, currentTeacher } = useAcademy();

  const myClassIds = useMemo(() => currentTeacher?.classIds || [], [currentTeacher]);

  const pendingLeavesCount = useMemo(
    () =>
      scoped.leaveRequests.filter(
        (l) => l.status === 'pending' && myClassIds.includes(l.classId)
      ).length,
    [scoped.leaveRequests, myClassIds]
  );

  const needsAttentionCount = useMemo(() => {
    const minPct = scoped.academy?.minAttendancePct || 75;
    const start = addDaysISO(getTodayISO(), -30);
    const myStudents = scoped.students.filter((s) => myClassIds.includes(s.classId) && s.status === 'active');
    return myStudents.filter((s) => {
      const recs = scoped.attendance.filter((r) => r.studentId === s.id && r.date >= start);
      const sum = computeSummary(recs);
      const lowAtt = sum.total >= 5 && sum.ratePct < minPct;
      const results = scoped.testResults.filter((r) => r.studentId === s.id);
      const avgMarks = results.length
        ? results.reduce((acc, r) => acc + r.percentage, 0) / results.length
        : null;
      return lowAtt || (avgMarks !== null && avgMarks < 55);
    }).length;
  }, [scoped.students, scoped.attendance, scoped.testResults, scoped.academy, myClassIds]);

  const activeNavItems: PortalNavItem[] = [
    { to: '/teacher', label: 'My Overview', shortLabel: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/teacher/attendance', label: 'Mark Attendance', shortLabel: 'Attendance', icon: CalendarCheck2 },
    {
      to: '/teacher/leave-requests',
      label: 'Leave Requests',
      shortLabel: 'Leaves',
      icon: ClipboardCheck,
      badgeCount: pendingLeavesCount,
    },
    { to: '/teacher/daily-results', label: 'Daily Class Results', shortLabel: 'Daily', icon: ClipboardList },
    { to: '/teacher/weekly-tests', label: 'Weekly Tests', shortLabel: 'Weekly', icon: TrendingUp },
    { to: '/teacher/exams', label: 'Monthly & Final Exams', shortLabel: 'Exams', icon: FileText },
    { to: '/teacher/homework', label: 'Homework & Checking', shortLabel: 'Homework', icon: BookMarked },
    { to: '/teacher/reports', label: 'Progress & Class PDF', shortLabel: 'Reports', icon: Award },
    {
      to: '/teacher/attention',
      label: 'Needs Attention',
      shortLabel: 'Attention',
      icon: AlertTriangle,
      badgeCount: needsAttentionCount,
    },
    { to: '/teacher/messages', label: 'Parent Messages', shortLabel: 'WhatsApp', icon: MessageCircle },
    { to: '/teacher/materials', label: 'Lecture Notes', shortLabel: 'Notes', icon: FolderUp },
    { to: '/teacher/my-attendance', label: 'My Attendance & Pay', shortLabel: 'My Pay', icon: Clock },
    { to: '/teacher/announcements', label: 'Class Announcements', shortLabel: 'Notices', icon: Megaphone },
    { to: '/teacher/badges', label: 'Badges & Points', shortLabel: 'Badges', icon: Sparkles },
  ];

  return (
    <PortalShell
      portal="teacher"
      portalTitle="Teacher Portal"
      accent="cyan"
      activeNavItems={activeNavItems}
    />
  );
}
