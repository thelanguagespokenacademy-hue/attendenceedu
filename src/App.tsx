import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AcademyProvider } from './context/AcademyContext';
import { RoleGuard } from './components/RoleGuard';
import { LandingPage } from './pages/LandingPage';
import { PortalLoginPage } from './pages/PortalLoginPage';
import { VerifyCertificatePage } from './pages/VerifyCertificatePage';
import { AdminLayout } from './portals/admin/AdminLayout';
import { AdminDashboard } from './portals/admin/AdminDashboard';
import { AdminAttendancePage } from './portals/admin/AdminAttendancePage';
import { AdminActivityLogPage } from './portals/admin/AdminActivityLogPage';
import { AdminStudentsPage } from './portals/admin/AdminStudentsPage';
import { AdminTeachersPage } from './portals/admin/AdminTeachersPage';
import { AdminClassesPage } from './portals/admin/AdminClassesPage';
import {
  AdminFeeStructurePage,
  AdminInvoicesPage,
  AdminPaymentsPage,
  AdminRemindersPage,
} from './portals/admin/AdminFeePages';
import { AdminCertificatesPage } from './portals/admin/AdminCertificatesPage';
import { AdminExpensesPage } from './portals/admin/AdminExpensesPage';
import { AdminResultsPage } from './portals/admin/AdminResultsPage';
import {
  AdminNoticesPage,
  AdminRolesPage,
  AdminSettingsPage,
} from './portals/admin/AdminOperationsPages';
import { TeacherLayout } from './portals/teacher/TeacherLayout';
import { TeacherDashboard } from './portals/teacher/TeacherDashboard';
import { TeacherAttendancePage } from './portals/teacher/TeacherAttendancePage';
import {
  TeacherAttentionPage,
  TeacherLeaveRequestsPage,
  TeacherSelfAttendancePage,
} from './portals/teacher/TeacherSecondaryPages';
import { TeacherResultsTestsPage } from './portals/teacher/TeacherTestsResultsPage';
import {
  TeacherHomeworkPage,
  TeacherMaterialsPage,
} from './portals/teacher/TeacherHomeworkMaterialsPage';
import {
  TeacherBadgesPage,
  TeacherMessagesPage,
  TeacherNoticesPage,
  TeacherReportsPage,
} from './portals/teacher/TeacherEngagementPages';
import { StudentLayout } from './portals/student/StudentLayout';
import { StudentDashboard } from './portals/student/StudentDashboard';
import { StudentAttendancePage } from './portals/student/StudentAttendancePage';
import { StudentLeavePage } from './portals/student/StudentLeavePage';
import {
  StudentDailyResultsPage,
  StudentWeeklyTestsPage,
} from './portals/student/StudentResultsPage';
import {
  StudentInvoicesPage,
  StudentPaymentsPage,
} from './portals/student/StudentFeesPage';
import {
  StudentCertificatesPage,
  StudentHomeworkPage,
  StudentMaterialsPage,
  StudentNoticesPage,
  StudentTimetablePage,
} from './portals/student/StudentLearningPages';
import {
  StudentAchievementsPage,
  StudentLeaderboardPage,
  StudentProfilePage,
} from './portals/student/StudentGamificationProfilePages';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AcademyProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Landing & Certificate Verification */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/verify" element={<VerifyCertificatePage />} />
              <Route path="/verify/:code" element={<VerifyCertificatePage />} />

              {/* Dedicated Standalone Portal Logins */}
              <Route path="/admin/login" element={<PortalLoginPage portal="admin" />} />
              <Route path="/teacher/login" element={<PortalLoginPage portal="teacher" />} />
              <Route path="/student/login" element={<PortalLoginPage portal="student" />} />

              {/* ══════════ ADMIN PANEL (/admin) — 15 Features ══════════ */}
              <Route
                path="/admin"
                element={
                  <RoleGuard allowedPortal="admin">
                    <AdminLayout />
                  </RoleGuard>
                }
              >
                <Route index element={<AdminDashboard />} />
                <Route path="students" element={<AdminStudentsPage />} />
                <Route path="teachers" element={<AdminTeachersPage />} />
                <Route path="classes" element={<AdminClassesPage />} />
                <Route path="attendance" element={<AdminAttendancePage />} />
                <Route path="fee-structure" element={<AdminFeeStructurePage />} />
                <Route path="invoices" element={<AdminInvoicesPage />} />
                <Route path="reminders" element={<AdminRemindersPage />} />
                <Route path="payments" element={<AdminPaymentsPage />} />
                <Route path="results" element={<AdminResultsPage />} />
                <Route path="certificates" element={<AdminCertificatesPage />} />
                <Route path="expenses" element={<AdminExpensesPage />} />
                <Route path="notices" element={<AdminNoticesPage />} />
                <Route path="roles" element={<AdminRolesPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
                <Route path="activity-log" element={<AdminActivityLogPage />} />
              </Route>

              {/* ══════════ TEACHER PORTAL (/teacher) — 15 Features ══════════ */}
              <Route
                path="/teacher"
                element={
                  <RoleGuard allowedPortal="teacher">
                    <TeacherLayout />
                  </RoleGuard>
                }
              >
                <Route index element={<TeacherDashboard />} />
                <Route path="attendance" element={<TeacherAttendancePage />} />
                <Route path="leave-requests" element={<TeacherLeaveRequestsPage />} />
                <Route path="daily-results" element={<TeacherResultsTestsPage mode="daily" />} />
                <Route path="weekly-tests" element={<TeacherResultsTestsPage mode="weekly" />} />
                <Route path="exams" element={<TeacherResultsTestsPage mode="exam" />} />
                <Route path="homework" element={<TeacherHomeworkPage />} />
                <Route path="reports" element={<TeacherReportsPage />} />
                <Route path="attention" element={<TeacherAttentionPage />} />
                <Route path="messages" element={<TeacherMessagesPage />} />
                <Route path="materials" element={<TeacherMaterialsPage />} />
                <Route path="my-attendance" element={<TeacherSelfAttendancePage />} />
                <Route path="announcements" element={<TeacherNoticesPage />} />
                <Route path="badges" element={<TeacherBadgesPage />} />
              </Route>

              {/* ══════════ STUDENT PORTAL (/student) — 15 Features ══════════ */}
              <Route
                path="/student"
                element={
                  <RoleGuard allowedPortal="student">
                    <StudentLayout />
                  </RoleGuard>
                }
              >
                <Route index element={<StudentDashboard />} />
                <Route path="attendance" element={<StudentAttendancePage />} />
                <Route path="daily-results" element={<StudentDailyResultsPage />} />
                <Route path="weekly-tests" element={<StudentWeeklyTestsPage />} />
                <Route path="invoices" element={<StudentInvoicesPage />} />
                <Route path="payments" element={<StudentPaymentsPage />} />
                <Route path="certificates" element={<StudentCertificatesPage />} />
                <Route path="homework" element={<StudentHomeworkPage />} />
                <Route path="timetable" element={<StudentTimetablePage />} />
                <Route path="leave-requests" element={<StudentLeavePage />} />
                <Route path="notices" element={<StudentNoticesPage />} />
                <Route path="achievements" element={<StudentAchievementsPage />} />
                <Route path="leaderboard" element={<StudentLeaderboardPage />} />
                <Route path="materials" element={<StudentMaterialsPage />} />
                <Route path="profile" element={<StudentProfilePage />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AcademyProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
