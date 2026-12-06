import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import type {
  AbsentAlert,
  Academy,
  AcademyClass,
  ActivityLog,
  AlertLanguage,
  AppUser,
  AttendanceRecord,
  AttendanceStatus,
  CertificateCategory,
  CertificateItem,
  ContactUpdateRequest,
  DatabaseState,
  ExpenseRecord,
  FeeReminderRecord,
  FeeStructureRule,
  HomeworkItem,
  HomeworkSubmission,
  InvoiceItem,
  LeaveRequest,
  NoticeItem,
  PaymentMethod,
  PaymentRecord,
  PortalType,
  RegistrationRequest,
  SalarySlipRecord,
  Student,
  StudentPointEntry,
  StudyMaterial,
  Subject,
  Teacher,
  TeacherAttendanceRecord,
  TestItem,
  TestResultItem,
  TestType,
  TimetableSlot,
} from '../types/domain';
import { createSeedDatabase, SEED_VERSION } from '../lib/seedData';
import { getDateRangeISO, getTodayISO, isSundayISO } from '../lib/dateUtils';
import {
  auth,
  getPortalForRole,
  googleProvider,
  isAdminRole,
  isFirebaseConfigured,
} from '../lib/firebaseConfig';
import {
  fetchPublicCloudAcademiesAndClasses,
  fsAdminAddStudent,
  fsAdminAddTeacher,
  fsAwardStudentPoints,
  fsBatchGenerateInvoices,
  fsCreateTest,
  fsDeleteNotice,
  fsDeleteTimetableSlot,
  fsGrantStaffRole,
  fsIssueCertificate,
  fsMarkAbsentAlertSent,
  fsRecordPayment,
  fsReviewContactUpdateRequest,
  fsReviewLeaveRequest,
  fsReviewRegistrationRequest,
  fsSaveAdHocAlert,
  fsSaveAttendanceBatch,
  fsSaveClass,
  fsSaveExpense,
  fsSaveFeeReminders,
  fsSaveFeeStructure,
  fsSaveHomework,
  fsSaveHomeworkSubmission,
  fsSaveNotice,
  fsSaveSalarySlip,
  fsSaveStudyMaterial,
  fsSaveSubject,
  fsSaveTeacherAttendance,
  fsSaveTestResultsBatch,
  fsSaveTimetableSlot,
  fsSeedSampleAcademy,
  fsSubmitContactUpdateRequest,
  fsSubmitLeaveRequest,
  fsSubmitRegistrationRequest,
  fsToggleStudentStatus,
  fsToggleTeacherStatus,
  fsUpdateAcademySettings,
  fsUpdateStudentFeeOverride,
  fsUpdateTeacherAssignments,
  fsUpdateUserRoleOrStatus,
  fsWriteActivityLog,
  resolveOrBootstrapGoogleUser,
  subscribeTenantData,
} from '../lib/firestoreSync';
import { buildAbsentMessage } from '../lib/whatsapp';

const DB_STORAGE_KEY = 'edulink_db_v1';
const SESSION_STORAGE_KEY = 'edulink_session_user_id';

function loadInitialDb(): DatabaseState {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && parsed.version === SEED_VERSION && Array.isArray(parsed.academies)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to fresh seed if corrupted
  }
  const fresh = createSeedDatabase();
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore quota errors
  }
  return fresh;
}

function loadSessionUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export interface SaveAttendanceEntry {
  studentId: string;
  status: AttendanceStatus;
  remark?: string;
}

export interface SaveAttendanceResult {
  ok: boolean;
  error?: string;
  savedCount: number;
  queuedAlerts: AbsentAlert[];
}

export interface LoginResult {
  ok: boolean;
  error?: string;
  user?: AppUser;
  redirectedFromPortal?: PortalType;
  targetPortal?: PortalType;
  needsRegistration?: { email: string; name: string; uid: string };
}

export interface RegisterRequestInput {
  academyId: string;
  type: 'student' | 'teacher';
  name: string;
  email: string;
  phone: string;
  password: string;
  classId?: string;
  gender?: 'male' | 'female';
  parentName?: string;
  parentRelation?: 'Father' | 'Mother' | 'Guardian';
  parentPhone?: string;
  qualification?: string;
  requestedSubjectNames?: string;
  requestedClassIds?: string[];
}

export interface AdminAddStudentInput {
  name: string;
  email: string;
  password: string;
  classId: string;
  rollNo: string;
  gender: 'male' | 'female';
  parentName: string;
  parentRelation: 'Father' | 'Mother' | 'Guardian';
  parentPhone: string;
  monthlyFeePKR: number;
  discountPKR: number;
}

export interface AdminAddTeacherInput {
  name: string;
  email: string;
  password: string;
  phone: string;
  employeeCode: string;
  qualification: string;
  subjectIds: string[];
  classIds: string[];
  monthlySalaryPKR: number;
}

export interface ReviewRegistrationOverrides {
  classId?: string;
  rollNo?: string;
  monthlyFeePKR?: number;
  discountPKR?: number;
  employeeCode?: string;
  subjectIds?: string[];
  classIds?: string[];
  monthlySalaryPKR?: number;
  reviewNote?: string;
}

interface ScopedTenantData {
  academy: Academy | null;
  users: AppUser[];
  classes: AcademyClass[];
  subjects: Subject[];
  timetable: TimetableSlot[];
  teachers: Teacher[];
  students: Student[];
  attendance: AttendanceRecord[];
  teacherAttendance: TeacherAttendanceRecord[];
  leaveRequests: LeaveRequest[];
  absentAlerts: AbsentAlert[];
  registrationRequests: RegistrationRequest[];
  activityLogs: ActivityLog[];
  tests: TestItem[];
  testResults: TestResultItem[];
  feeStructures: FeeStructureRule[];
  invoices: InvoiceItem[];
  payments: PaymentRecord[];
  feeReminders: FeeReminderRecord[];
  expenses: ExpenseRecord[];
  salarySlips: SalarySlipRecord[];
  certificates: CertificateItem[];
  homework: HomeworkItem[];
  submissions: HomeworkSubmission[];
  materials: StudyMaterial[];
  notices: NoticeItem[];
  pointsLedger: StudentPointEntry[];
  contactRequests: ContactUpdateRequest[];
}

const EMPTY_SCOPED: ScopedTenantData = {
  academy: null,
  users: [],
  classes: [],
  subjects: [],
  timetable: [],
  teachers: [],
  students: [],
  attendance: [],
  teacherAttendance: [],
  leaveRequests: [],
  absentAlerts: [],
  registrationRequests: [],
  activityLogs: [],
  tests: [],
  testResults: [],
  feeStructures: [],
  invoices: [],
  payments: [],
  feeReminders: [],
  expenses: [],
  salarySlips: [],
  certificates: [],
  homework: [],
  submissions: [],
  materials: [],
  notices: [],
  pointsLedger: [],
  contactRequests: [],
};

interface AcademyContextValue {
  isHydrating: boolean;
  authReady: boolean;
  isFirebaseConfigured: boolean;
  authProvider: 'firebase' | 'demo' | null;
  firebaseUser: FirebaseUser | null;
  pendingGoogleApplicant: { email: string; name: string; uid: string } | null;
  currentUser: AppUser | null;
  currentTeacher: Teacher | null;
  currentStudent: Student | null;
  demoUsers: AppUser[];
  allAcademies: Academy[];
  getClassesForAcademy: (academyId: string) => AcademyClass[];
  scoped: ScopedTenantData;
  // Auth
  loginWithGoogle: (intendedPortal: PortalType) => Promise<LoginResult>;
  connectGoogleForRegistration: () => Promise<{ ok: boolean; email?: string; name?: string; uid?: string; error?: string }>;
  loginWithCredentials: (
    email: string,
    password: string,
    intendedPortal: PortalType
  ) => Promise<LoginResult>;
  loginAsDemoUser: (userId: string) => Promise<LoginResult>;
  logout: () => void;
  submitRegistrationRequest: (
    input: RegisterRequestInput
  ) => Promise<{ ok: boolean; error?: string; request?: RegistrationRequest }>;
  seedCloudAcademyData: () => Promise<{ ok: boolean; error?: string }>;
  // Admin People Management & Approvals
  adminAddStudent: (input: AdminAddStudentInput) => { ok: boolean; error?: string; student?: Student };
  adminAddTeacher: (input: AdminAddTeacherInput) => { ok: boolean; error?: string; teacher?: Teacher };
  reviewRegistrationRequest: (
    requestId: string,
    decision: 'approved' | 'rejected',
    overrides?: ReviewRegistrationOverrides
  ) => { ok: boolean; error?: string };
  toggleStudentStatus: (studentId: string) => { ok: boolean; error?: string };
  toggleTeacherStatus: (teacherId: string) => { ok: boolean; error?: string };
  updateTeacherAssignments: (
    teacherId: string,
    classIds: string[],
    subjectIds: string[]
  ) => { ok: boolean; error?: string };
  // Attendance module actions (multi-tenant + role validated)
  saveClassAttendance: (
    classId: string,
    dateISO: string,
    entries: SaveAttendanceEntry[]
  ) => SaveAttendanceResult;
  updateSingleAttendance: (
    studentId: string,
    classId: string,
    dateISO: string,
    status: AttendanceStatus,
    remark?: string
  ) => { ok: boolean; error?: string };
  markAbsentAlertSent: (alertId: string, language?: AlertLanguage) => void;
  recordAdHocAbsentAlert: (
    studentId: string,
    dateISO: string,
    language: AlertLanguage,
    messagePreview: string
  ) => void;
  saveTeacherAttendance: (
    teacherId: string,
    dateISO: string,
    status: AttendanceStatus,
    checkInTime?: string,
    checkOutTime?: string,
    remark?: string
  ) => { ok: boolean; error?: string };
  // Leave requests (integrated with Attendance)
  submitLeaveRequest: (
    fromDate: string,
    toDate: string,
    reason: string,
    parentContact: string
  ) => { ok: boolean; error?: string };
  reviewLeaveRequest: (
    requestId: string,
    decision: 'approved' | 'rejected',
    reviewNote?: string
  ) => { ok: boolean; error?: string };
  // Public certificate verification lookup (non-PII verification summary)
  verifyCertificateCode: (code: string) => {
    certificate: CertificateItem;
    studentName: string;
    rollNo: string;
    className: string;
    academyName: string;
  } | null;
  // Phase 2-4: Classes & Timetable
  upsertClass: (input: {
    id?: string;
    name: string;
    section: string;
    room: string;
    shift: string;
    timing: string;
    inchargeTeacherId: string;
    subjectIds: string[];
    monthlyFeePKR: number;
  }) => { ok: boolean; error?: string };
  addSubject: (name: string, code: string) => { ok: boolean; error?: string; subject?: Subject };
  upsertTimetableSlot: (input: {
    id?: string;
    classId: string;
    subjectId: string;
    teacherId: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    room: string;
  }) => { ok: boolean; error?: string };
  deleteTimetableSlot: (slotId: string) => { ok: boolean; error?: string };
  // Phase 2-4: Fees, Invoices, Payments, Reminders, Payroll & Expenses
  saveFeeStructure: (rule: Omit<FeeStructureRule, 'id' | 'academyId'> & { id?: string }) => {
    ok: boolean;
    error?: string;
  };
  updateStudentFeeOverride: (
    studentId: string,
    monthlyFeePKR: number,
    discountPKR: number
  ) => { ok: boolean; error?: string };
  generateMonthlyInvoices: (params: {
    month: string;
    dueDate: string;
    classId?: string;
    includeAdmissionForNew?: boolean;
  }) => { ok: boolean; error?: string; count: number };
  recordFeePayment: (params: {
    invoiceId: string;
    amountPKR: number;
    method: PaymentMethod;
    referenceNo?: string;
    note?: string;
  }) => { ok: boolean; error?: string; receiptNo?: string };
  logFeeReminders: (
    items: Array<{
      invoiceId: string;
      studentId: string;
      parentPhone: string;
      timing: 'before_due' | 'overdue';
      language: AlertLanguage;
      messagePreview: string;
    }>
  ) => { ok: boolean; count: number };
  recordExpense: (input: {
    category: ExpenseRecord['category'];
    title: string;
    amountPKR: number;
    date: string;
    paidTo: string;
    method: PaymentMethod;
  }) => { ok: boolean; error?: string };
  saveSalarySlip: (input: {
    teacherId: string;
    month: string;
    bonusPKR: number;
    deductionPKR: number;
    status: 'paid' | 'pending';
    method: PaymentMethod;
    note?: string;
  }) => { ok: boolean; error?: string };
  // Phase 2-4: Certificates, Tests, Results, Homework, Materials, Notices, Badges
  issueCertificate: (input: {
    studentId: string;
    category: CertificateCategory;
    title: string;
    remarks?: string;
    signatureName: string;
    signatureTitle: string;
  }) => { ok: boolean; error?: string; certificate?: CertificateItem };
  createTest: (input: {
    classId: string;
    subjectId: string;
    type: TestType;
    title: string;
    date: string;
    totalMarks: number;
  }) => { ok: boolean; error?: string; test?: TestItem };
  saveTestResults: (
    testId: string,
    entries: Array<{ studentId: string; obtainedMarks: number; remarks?: string }>
  ) => { ok: boolean; error?: string };
  createHomework: (input: {
    classId: string;
    subjectId: string;
    title: string;
    instructions: string;
    dueDate: string;
    attachmentName?: string;
    attachmentUrl?: string;
  }) => { ok: boolean; error?: string };
  submitHomework: (input: {
    homeworkId: string;
    note: string;
    attachmentName?: string;
    attachmentUrl?: string;
  }) => { ok: boolean; error?: string };
  checkHomeworkSubmission: (
    submissionId: string,
    status: 'checked' | 'revision',
    feedback?: string
  ) => { ok: boolean; error?: string };
  addStudyMaterial: (input: {
    classId: string;
    subjectId: string;
    title: string;
    description: string;
    fileType: StudyMaterial['fileType'];
    fileName: string;
    fileUrl: string;
  }) => { ok: boolean; error?: string };
  createNotice: (input: {
    title: string;
    body: string;
    audience: NoticeItem['audience'];
    classId?: string;
    studentId?: string;
    pinned?: boolean;
  }) => { ok: boolean; error?: string };
  deleteNotice: (noticeId: string) => { ok: boolean; error?: string };
  awardStudentPoints: (input: {
    studentId: string;
    points: number;
    badgeTitle?: string;
    reason: string;
  }) => { ok: boolean; error?: string };
  // Phase 4: Roles, Settings, Backup, Contact Updates, Password
  addOrGrantStaffRole: (input: {
    name: string;
    email: string;
    role: 'principal' | 'accountant';
    phone: string;
    title?: string;
    password?: string;
  }) => { ok: boolean; error?: string };
  toggleUserActive: (userId: string) => { ok: boolean; error?: string };
  updateUserRole: (userId: string, role: AppUser['role']) => { ok: boolean; error?: string };
  updateAcademySettings: (updates: Partial<Academy>) => { ok: boolean; error?: string };
  submitContactUpdateRequest: (input: {
    requestedPhone: string;
    requestedParentName?: string;
    reason: string;
  }) => { ok: boolean; error?: string };
  reviewContactUpdateRequest: (
    requestId: string,
    decision: 'approved' | 'rejected'
  ) => { ok: boolean; error?: string };
  updateOwnPassword: (currentPassword: string, newPassword: string) => { ok: boolean; error?: string };
  // Utility
  resetDemoData: () => void;
}

const AcademyContext = createContext<AcademyContextValue | null>(null);

export function AcademyProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<DatabaseState>(() => loadInitialDb());
  const [sessionUserId, setSessionUserId] = useState<string | null>(() => loadSessionUserId());
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isHydrating, setIsHydrating] = useState<boolean>(true);

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseAppUser, setFirebaseAppUser] = useState<AppUser | null>(null);
  const [pendingGoogleApplicant, setPendingGoogleApplicant] = useState<{
    email: string;
    name: string;
    uid: string;
  } | null>(null);
  const [cloudScoped, setCloudScoped] = useState<ScopedTenantData>(EMPTY_SCOPED);
  const [cloudDirectory, setCloudDirectory] = useState<{
    academies: Academy[];
    classes: AcademyClass[];
  }>({ academies: [], classes: [] });

  // Track Firebase Auth session
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      setIsHydrating(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setFirebaseAppUser(null);
        setPendingGoogleApplicant(null);
        setCloudScoped(EMPTY_SCOPED);
        setAuthReady(true);
        setIsHydrating(false);
        return;
      }

      try {
        const res = await resolveOrBootstrapGoogleUser(fbUser);
        if (res.status === 'found' && res.user.active) {
          setFirebaseAppUser(res.user);
          setPendingGoogleApplicant(null);
        } else if (res.status === 'unregistered') {
          setFirebaseAppUser(null);
          setPendingGoogleApplicant({
            email: res.email,
            name: res.name,
            uid: res.uid,
          });
          const dir = await fetchPublicCloudAcademiesAndClasses();
          setCloudDirectory(dir);
        } else {
          setFirebaseAppUser(null);
          setPendingGoogleApplicant(null);
        }
      } catch (err) {
        console.error('Auth resolution error:', err);
      } finally {
        setAuthReady(true);
        setIsHydrating(false);
      }
    });

    return () => unsub();
  }, []);

  // Attach Firestore real-time listeners only when auth is ready and user is authenticated in Firestore
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseAppUser) {
      return;
    }
    const unsub = subscribeTenantData(firebaseAppUser, {
      onAcademy: (academy) => setCloudScoped((p) => ({ ...p, academy })),
      onUsers: (users) => setCloudScoped((p) => ({ ...p, users })),
      onClasses: (classes) => setCloudScoped((p) => ({ ...p, classes })),
      onSubjects: (subjects) => setCloudScoped((p) => ({ ...p, subjects })),
      onTimetable: (timetable) => setCloudScoped((p) => ({ ...p, timetable })),
      onTeachers: (teachers) => setCloudScoped((p) => ({ ...p, teachers })),
      onStudents: (students) => setCloudScoped((p) => ({ ...p, students })),
      onAttendance: (attendance) => setCloudScoped((p) => ({ ...p, attendance })),
      onTeacherAttendance: (teacherAttendance) => setCloudScoped((p) => ({ ...p, teacherAttendance })),
      onLeaveRequests: (leaveRequests) => setCloudScoped((p) => ({ ...p, leaveRequests })),
      onAbsentAlerts: (absentAlerts) => setCloudScoped((p) => ({ ...p, absentAlerts })),
      onRegistrationRequests: (registrationRequests) =>
        setCloudScoped((p) => ({ ...p, registrationRequests })),
      onActivityLogs: (activityLogs) => setCloudScoped((p) => ({ ...p, activityLogs })),
      onTests: (tests) => setCloudScoped((p) => ({ ...p, tests })),
      onTestResults: (testResults) => setCloudScoped((p) => ({ ...p, testResults })),
      onFeeStructures: (feeStructures) => setCloudScoped((p) => ({ ...p, feeStructures })),
      onInvoices: (invoices) => setCloudScoped((p) => ({ ...p, invoices })),
      onPayments: (payments) => setCloudScoped((p) => ({ ...p, payments })),
      onFeeReminders: (feeReminders) => setCloudScoped((p) => ({ ...p, feeReminders })),
      onExpenses: (expenses) => setCloudScoped((p) => ({ ...p, expenses })),
      onSalarySlips: (salarySlips) => setCloudScoped((p) => ({ ...p, salarySlips })),
      onCertificates: (certificates) => setCloudScoped((p) => ({ ...p, certificates })),
      onHomework: (homework) => setCloudScoped((p) => ({ ...p, homework })),
      onSubmissions: (submissions) => setCloudScoped((p) => ({ ...p, submissions })),
      onMaterials: (materials) => setCloudScoped((p) => ({ ...p, materials })),
      onNotices: (notices) => setCloudScoped((p) => ({ ...p, notices })),
      onPointsLedger: (pointsLedger) => setCloudScoped((p) => ({ ...p, pointsLedger })),
      onContactRequests: (contactRequests) => setCloudScoped((p) => ({ ...p, contactRequests })),
    });
    return () => unsub();
  }, [authReady, firebaseUser, firebaseAppUser]);

  // Persist local demo database updates
  const commitDb = useCallback((updater: (prev: DatabaseState) => DatabaseState) => {
    setDb((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Live cross-tab sync for local sandbox
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === DB_STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as DatabaseState;
          if (parsed && parsed.version === SEED_VERSION) {
            setDb(parsed);
          }
        } catch {
          // Ignore malformed event
        }
      }
      if (e.key === SESSION_STORAGE_KEY) {
        setSessionUserId(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const demoCurrentUser = useMemo(() => {
    if (!sessionUserId) return null;
    return db.users.find((u) => u.id === sessionUserId && u.active) || null;
  }, [db.users, sessionUserId]);

  const authProvider: 'firebase' | 'demo' | null = firebaseAppUser
    ? 'firebase'
    : demoCurrentUser
    ? 'demo'
    : null;

  const currentUser = firebaseAppUser || demoCurrentUser;

  const allAcademies = useMemo(() => {
    if (cloudDirectory.academies.length > 0) return cloudDirectory.academies;
    return db.academies;
  }, [cloudDirectory.academies, db.academies]);

  const getClassesForAcademy = useCallback(
    (academyId: string) => {
      const cloudMatches = cloudDirectory.classes.filter((c) => c.academyId === academyId);
      if (cloudMatches.length > 0) return cloudMatches;
      return db.classes.filter((c) => c.academyId === academyId);
    },
    [cloudDirectory.classes, db.classes]
  );

  // Strict multi-tenant isolation
  const scoped = useMemo<ScopedTenantData>(() => {
    if (authProvider === 'firebase') {
      return cloudScoped;
    }

    const aid = demoCurrentUser?.academyId;
    if (!aid) {
      return EMPTY_SCOPED;
    }

    return {
      academy: db.academies.find((a) => a.id === aid) || null,
      users: db.users.filter((u) => u.academyId === aid),
      classes: db.classes.filter((c) => c.academyId === aid),
      subjects: db.subjects.filter((s) => s.academyId === aid),
      timetable: db.timetable.filter((t) => t.academyId === aid),
      teachers: db.teachers.filter((t) => t.academyId === aid),
      students: db.students.filter((s) => s.academyId === aid),
      attendance: db.attendance.filter((r) => r.academyId === aid),
      teacherAttendance: db.teacherAttendance.filter((r) => r.academyId === aid),
      leaveRequests: db.leaveRequests.filter((l) => l.academyId === aid),
      absentAlerts: db.absentAlerts.filter((a) => a.academyId === aid),
      registrationRequests: (db.registrationRequests || []).filter((r) => r.academyId === aid),
      activityLogs: db.activityLogs.filter((l) => l.academyId === aid),
      tests: db.tests.filter((t) => t.academyId === aid),
      testResults: (db.testResults || []).filter((r) => r.academyId === aid),
      feeStructures: (db.feeStructures || []).filter((f) => f.academyId === aid),
      invoices: db.invoices.filter((i) => i.academyId === aid),
      payments: (db.payments || []).filter((p) => p.academyId === aid),
      feeReminders: (db.feeReminders || []).filter((r) => r.academyId === aid),
      expenses: (db.expenses || []).filter((e) => e.academyId === aid),
      salarySlips: (db.salarySlips || []).filter((s) => s.academyId === aid),
      certificates: db.certificates.filter((c) => c.academyId === aid),
      homework: (db.homework || []).filter((h) => h.academyId === aid),
      submissions: (db.submissions || []).filter((s) => s.academyId === aid),
      materials: (db.materials || []).filter((m) => m.academyId === aid),
      notices: (db.notices || []).filter((n) => n.academyId === aid),
      pointsLedger: (db.pointsLedger || []).filter((p) => p.academyId === aid),
      contactRequests: (db.contactRequests || []).filter((c) => c.academyId === aid),
    };
  }, [authProvider, cloudScoped, db, demoCurrentUser?.academyId]);

  const currentTeacher = useMemo(() => {
    if (!currentUser || currentUser.role !== 'teacher') return null;
    return scoped.teachers.find((t) => t.id === currentUser.linkedEntityId) || null;
  }, [currentUser, scoped.teachers]);

  const currentStudent = useMemo(() => {
    if (!currentUser || currentUser.role !== 'student') return null;
    return scoped.students.find((s) => s.id === currentUser.linkedEntityId) || null;
  }, [currentUser, scoped.students]);

  const persistSession = useCallback((userId: string | null) => {
    setSessionUserId(userId);
    try {
      if (userId) localStorage.setItem(SESSION_STORAGE_KEY, userId);
      else localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const loginWithGoogle = useCallback(
    async (intendedPortal: PortalType): Promise<LoginResult> => {
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        const res = await resolveOrBootstrapGoogleUser(cred.user);

        if (res.status === 'pending' || res.status === 'rejected') {
          return { ok: false, error: res.message };
        }

        if (res.status === 'unregistered') {
          setPendingGoogleApplicant({
            email: res.email,
            name: res.name,
            uid: res.uid,
          });
          const dir = await fetchPublicCloudAcademiesAndClasses();
          setCloudDirectory(dir);
          return {
            ok: false,
            error:
              intendedPortal === 'admin'
                ? 'This Google account is not authorized as an Academy Admin yet. Sign in with the owner Google account or ask the Admin to add your email.'
                : 'No active academy profile found for this Google account yet. Switch to "Apply / Register" to submit your details for Admin approval.',
            needsRegistration: {
              email: res.email,
              name: res.name,
              uid: res.uid,
            },
          };
        }

        if (!res.user.active) {
          return {
            ok: false,
            error: 'This account is currently inactive. Please contact your Academy Admin.',
          };
        }

        persistSession(null);
        setFirebaseAppUser(res.user);
        setPendingGoogleApplicant(null);

        const actualPortal = getPortalForRole(res.user.role);
        void fsWriteActivityLog({
          id: `log_${Date.now()}`,
          academyId: res.user.academyId,
          actorUserId: res.user.id,
          actorName: res.user.name,
          actorRole: res.user.role,
          action: `Signed in via Google Auth to ${actualPortal} portal`,
          module: 'auth',
          targetLabel: res.user.email,
          timestamp: new Date().toISOString(),
        }).catch(() => {});

        return {
          ok: true,
          user: res.user,
          targetPortal: actualPortal,
          redirectedFromPortal: actualPortal !== intendedPortal ? intendedPortal : undefined,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Google Sign-In failed.';
        if (message.includes('popup-closed-by-user')) {
          return { ok: false, error: 'Google Sign-In popup was closed before completing.' };
        }
        return { ok: false, error: message };
      }
    },
    [persistSession]
  );

  const connectGoogleForRegistration = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const email = (cred.user.email || '').trim().toLowerCase();
      const name = cred.user.displayName?.trim() || email.split('@')[0] || '';
      setPendingGoogleApplicant({ email, name, uid: cred.user.uid });
      const dir = await fetchPublicCloudAcademiesAndClasses();
      setCloudDirectory(dir);
      return { ok: true, email, name, uid: cred.user.uid };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Could not verify Google account.',
      };
    }
  }, []);

  const loginWithCredentials = useCallback(
    async (
      email: string,
      password: string,
      intendedPortal: PortalType
    ): Promise<LoginResult> => {
      await new Promise((r) => window.setTimeout(r, 260));
      const cleanEmail = email.trim().toLowerCase();
      const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);

      if (!user) {
        const reg = (db.registrationRequests || []).find(
          (r) => r.email.toLowerCase() === cleanEmail
        );
        if (reg?.status === 'pending') {
          return {
            ok: false,
            error:
              'Your application is pending Admin approval. Once an Admin approves it, you can sign in immediately.',
          };
        }
        if (reg?.status === 'rejected') {
          return {
            ok: false,
            error: `Your application was declined${reg.reviewNote ? `: ${reg.reviewNote}` : '.'}`,
          };
        }
        return {
          ok: false,
          error: 'Invalid email or password. Use Google Sign-In or a demo account (password: demo123).',
        };
      }

      if (!user.active) {
        return {
          ok: false,
          error: 'This account is currently inactive. Please contact your Academy Admin.',
        };
      }

      if (user.passwordHash !== password) {
        return {
          ok: false,
          error: 'Invalid email or password. Use Google Sign-In or a demo account (password: demo123).',
        };
      }

      persistSession(user.id);
      const actualPortal = getPortalForRole(user.role);

      commitDb((prev) => ({
        ...prev,
        activityLogs: [
          {
            id: `log_${Date.now()}`,
            academyId: user.academyId,
            actorUserId: user.id,
            actorName: user.name,
            actorRole: user.role,
            action: `Signed in to ${actualPortal} portal`,
            module: 'auth',
            targetLabel: user.email,
            timestamp: new Date().toISOString(),
          },
          ...prev.activityLogs.slice(0, 149),
        ],
      }));

      return {
        ok: true,
        user,
        targetPortal: actualPortal,
        redirectedFromPortal: actualPortal !== intendedPortal ? intendedPortal : undefined,
      };
    },
    [db.users, db.registrationRequests, persistSession, commitDb]
  );

  const loginAsDemoUser = useCallback(
    async (userId: string): Promise<LoginResult> => {
      await new Promise((r) => window.setTimeout(r, 200));
      const user = db.users.find((u) => u.id === userId && u.active);
      if (!user) return { ok: false, error: 'Demo user not found.' };
      if (firebaseUser) {
        await signOut(auth);
      }
      setFirebaseAppUser(null);
      persistSession(user.id);
      const actualPortal = getPortalForRole(user.role);
      commitDb((prev) => ({
        ...prev,
        activityLogs: [
          {
            id: `log_${Date.now()}`,
            academyId: user.academyId,
            actorUserId: user.id,
            actorName: user.name,
            actorRole: user.role,
            action: `Signed in to ${actualPortal} portal`,
            module: 'auth',
            targetLabel: user.email,
            timestamp: new Date().toISOString(),
          },
          ...prev.activityLogs.slice(0, 149),
        ],
      }));
      return {
        ok: true,
        user,
        targetPortal: actualPortal,
      };
    },
    [db.users, firebaseUser, persistSession, commitDb]
  );

  const logout = useCallback(() => {
    persistSession(null);
    setFirebaseAppUser(null);
    setPendingGoogleApplicant(null);
    setCloudScoped(EMPTY_SCOPED);
    if (auth.currentUser) {
      void signOut(auth);
    }
  }, [persistSession]);

  const seedCloudAcademyData = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (!firebaseUser || !firebaseAppUser || !isAdminRole(firebaseAppUser.role)) {
      return { ok: false, error: 'Sign in as an Admin via Google first.' };
    }
    try {
      await fsSeedSampleAcademy(
        firebaseAppUser.academyId,
        firebaseUser.uid,
        firebaseAppUser.name
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Seed failed.' };
    }
  }, [firebaseUser, firebaseAppUser]);

  const saveClassAttendance = useCallback(
    (
      classId: string,
      dateISO: string,
      entries: SaveAttendanceEntry[]
    ): SaveAttendanceResult => {
      if (!currentUser || !scoped.academy) {
        return { ok: false, error: 'Authentication required.', savedCount: 0, queuedAlerts: [] };
      }

      const isAdmin = isAdminRole(currentUser.role);
      const isTeacher = currentUser.role === 'teacher';
      if (!isAdmin && !isTeacher) {
        return { ok: false, error: 'Permission denied.', savedCount: 0, queuedAlerts: [] };
      }

      const today = getTodayISO();
      if (isTeacher && dateISO !== today) {
        return {
          ok: false,
          error: 'Teachers can only mark or edit attendance on the same day. Contact Admin for past corrections.',
          savedCount: 0,
          queuedAlerts: [],
        };
      }

      const cls = scoped.classes.find((c) => c.id === classId);
      if (!cls) {
        return { ok: false, error: 'Class not found in your academy.', savedCount: 0, queuedAlerts: [] };
      }

      if (isTeacher && currentTeacher && !currentTeacher.classIds.includes(classId)) {
        return { ok: false, error: 'You are not assigned to this class.', savedCount: 0, queuedAlerts: [] };
      }

      const nowIso = new Date().toISOString();
      const aid = currentUser.academyId;
      const academy = scoped.academy;
      const counts = { present: 0, absent: 0, late: 0, leave: 0 };
      entries.forEach((e) => {
        counts[e.status] += 1;
      });

      const logEntry: ActivityLog = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        academyId: aid,
        actorUserId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: `Saved attendance for ${dateISO} (${counts.present} Present, ${counts.late} Late, ${counts.leave} Leave, ${counts.absent} Absent)`,
        module: 'attendance',
        targetLabel: `${cls.name} — ${cls.section}`,
        timestamp: nowIso,
      };

      const builtRecords: AttendanceRecord[] = entries.map((entry) => {
        const recId = `${aid}_${dateISO}_${entry.studentId}`;
        const existing = scoped.attendance.find((r) => r.id === recId);
        return {
          id: recId,
          academyId: aid,
          date: dateISO,
          classId,
          studentId: entry.studentId,
          status: entry.status,
          remark: entry.remark?.trim() || undefined,
          markedByUserId: existing?.markedByUserId || currentUser.id,
          markedByName: currentUser.name,
          markedAt: existing?.markedAt || nowIso,
          updatedAt: nowIso,
          overriddenByAdmin: isAdmin && Boolean(existing),
        };
      });

      const immediateAlerts: AbsentAlert[] = entries
        .filter((e) => e.status === 'absent')
        .map((e) => {
          const alertId = `alt_${dateISO}_${e.studentId}`;
          const existing = scoped.absentAlerts.find((a) => a.id === alertId);
          if (existing) return existing;
          const stu = scoped.students.find((s) => s.id === e.studentId)!;
          return {
            id: alertId,
            academyId: aid,
            date: dateISO,
            studentId: stu.id,
            classId,
            parentName: stu.parentName,
            parentPhone: stu.parentPhone,
            channel: 'whatsapp' as const,
            language: 'english' as const,
            messagePreview: buildAbsentMessage(
              {
                academyName: academy.name,
                academyUrduName: academy.urduName,
                parentName: stu.parentName,
                studentName: stu.name,
                rollNo: stu.rollNo,
                className: `${cls.name} (${cls.section})`,
                dateISO,
                remark: e.remark?.trim() || undefined,
              },
              'english'
            ),
            status: 'queued' as const,
            createdAt: nowIso,
          };
        });

      if (authProvider === 'firebase') {
        const newAlertsToWrite = immediateAlerts.filter(
          (a) => !scoped.absentAlerts.some((ex) => ex.id === a.id)
        );
        void fsSaveAttendanceBatch(builtRecords, newAlertsToWrite, logEntry);
        return { ok: true, savedCount: entries.length, queuedAlerts: immediateAlerts };
      }

      commitDb((prev) => {
        const recordMap = new Map<string, AttendanceRecord>();
        prev.attendance.forEach((r) => recordMap.set(r.id, r));
        builtRecords.forEach((r) => recordMap.set(r.id, r));

        const alertMap = new Map<string, AbsentAlert>();
        prev.absentAlerts.forEach((a) => alertMap.set(a.id, a));

        entries.forEach((entry) => {
          const alertId = `alt_${dateISO}_${entry.studentId}`;
          if (entry.status === 'absent') {
            const matchAlert = immediateAlerts.find((a) => a.id === alertId);
            if (matchAlert && !alertMap.has(alertId)) {
              alertMap.set(alertId, matchAlert);
            }
          } else {
            const existingAlert = alertMap.get(alertId);
            if (existingAlert && existingAlert.status === 'queued') {
              alertMap.delete(alertId);
            }
          }
        });

        return {
          ...prev,
          attendance: Array.from(recordMap.values()),
          absentAlerts: Array.from(alertMap.values()).sort((a, b) =>
            a.createdAt < b.createdAt ? 1 : -1
          ),
          activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
        };
      });

      return { ok: true, savedCount: entries.length, queuedAlerts: immediateAlerts };
    },
    [
      authProvider,
      currentUser,
      currentTeacher,
      scoped.academy,
      scoped.classes,
      scoped.attendance,
      scoped.absentAlerts,
      scoped.students,
      commitDb,
    ]
  );

  const updateSingleAttendance = useCallback(
    (
      studentId: string,
      classId: string,
      dateISO: string,
      status: AttendanceStatus,
      remark?: string
    ): { ok: boolean; error?: string } => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Only Admin roles can override individual attendance records.' };
      }
      const stu = scoped.students.find((s) => s.id === studentId);
      const cls = scoped.classes.find((c) => c.id === classId);
      if (!stu || !cls || !scoped.academy) {
        return { ok: false, error: 'Student or class not found in this academy.' };
      }

      const aid = currentUser.academyId;
      const nowIso = new Date().toISOString();
      const recId = `${aid}_${dateISO}_${studentId}`;
      const existingRec = scoped.attendance.find((r) => r.id === recId);

      const updatedRecord: AttendanceRecord = {
        id: recId,
        academyId: aid,
        date: dateISO,
        classId,
        studentId,
        status,
        remark: remark?.trim() || undefined,
        markedByUserId: currentUser.id,
        markedByName: currentUser.name,
        markedAt: existingRec?.markedAt || nowIso,
        updatedAt: nowIso,
        overriddenByAdmin: true,
      };

      const logEntry: ActivityLog = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        academyId: aid,
        actorUserId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: `Updated ${stu.name} (${stu.rollNo}) to ${status.toUpperCase()} for ${dateISO}`,
        module: 'attendance',
        targetLabel: `${cls.name} — ${cls.section}`,
        timestamp: nowIso,
      };

      const alertId = `alt_${dateISO}_${studentId}`;
      const shouldCreateAlert =
        status === 'absent' && !scoped.absentAlerts.some((a) => a.id === alertId);
      const newAlert: AbsentAlert | null = shouldCreateAlert
        ? {
            id: alertId,
            academyId: aid,
            date: dateISO,
            studentId,
            classId,
            parentName: stu.parentName,
            parentPhone: stu.parentPhone,
            channel: 'whatsapp',
            language: 'english',
            messagePreview: buildAbsentMessage(
              {
                academyName: scoped.academy.name,
                academyUrduName: scoped.academy.urduName,
                parentName: stu.parentName,
                studentName: stu.name,
                rollNo: stu.rollNo,
                className: `${cls.name} (${cls.section})`,
                dateISO,
                remark: remark?.trim() || undefined,
              },
              'english'
            ),
            status: 'queued',
            createdAt: nowIso,
          }
        : null;

      if (authProvider === 'firebase') {
        void fsSaveAttendanceBatch([updatedRecord], newAlert ? [newAlert] : [], logEntry);
        return { ok: true };
      }

      commitDb((prev) => {
        const exists = prev.attendance.some((r) => r.id === recId);
        const nextAttendance = exists
          ? prev.attendance.map((r) => (r.id === recId ? updatedRecord : r))
          : [...prev.attendance, updatedRecord];

        let nextAlerts = prev.absentAlerts;
        if (newAlert) {
          nextAlerts = [newAlert, ...prev.absentAlerts];
        } else if (status !== 'absent') {
          nextAlerts = prev.absentAlerts.filter(
            (a) => !(a.id === alertId && a.status === 'queued')
          );
        }

        return {
          ...prev,
          attendance: nextAttendance,
          absentAlerts: nextAlerts,
          activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
        };
      });

      return { ok: true };
    },
    [authProvider, currentUser, scoped.students, scoped.classes, scoped.academy, scoped.attendance, scoped.absentAlerts, commitDb]
  );

  const markAbsentAlertSent = useCallback(
    (alertId: string, language?: AlertLanguage) => {
      if (!currentUser) return;
      const target = scoped.absentAlerts.find((a) => a.id === alertId);
      if (!target) return;
      const stu = scoped.students.find((s) => s.id === target.studentId);
      const nowIso = new Date().toISOString();
      const logEntry: ActivityLog = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        academyId: currentUser.academyId,
        actorUserId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: `Sent WhatsApp absent alert to parent of ${stu?.name || target.studentId}`,
        module: 'alert',
        targetLabel: target.parentPhone,
        timestamp: nowIso,
      };

      if (authProvider === 'firebase') {
        void fsMarkAbsentAlertSent(
          alertId,
          language || target.language,
          currentUser.name,
          nowIso,
          logEntry
        );
        return;
      }

      commitDb((prev) => ({
        ...prev,
        absentAlerts: prev.absentAlerts.map((a) =>
          a.id === alertId
            ? {
                ...a,
                status: 'sent',
                language: language || a.language,
                sentByName: currentUser.name,
                sentAt: nowIso,
              }
            : a
        ),
        activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
      }));
    },
    [authProvider, currentUser, scoped.absentAlerts, scoped.students, commitDb]
  );

  const recordAdHocAbsentAlert = useCallback(
    (
      studentId: string,
      dateISO: string,
      language: AlertLanguage,
      messagePreview: string
    ) => {
      if (!currentUser) return;
      const stu = scoped.students.find((s) => s.id === studentId);
      if (!stu) return;
      const nowIso = new Date().toISOString();
      const alertObj: AbsentAlert = {
        id: `alt_${dateISO}_${studentId}_${Date.now()}`,
        academyId: currentUser.academyId,
        date: dateISO,
        studentId: stu.id,
        classId: stu.classId,
        parentName: stu.parentName,
        parentPhone: stu.parentPhone,
        channel: 'whatsapp',
        language,
        messagePreview,
        status: 'sent',
        sentByName: currentUser.name,
        createdAt: nowIso,
        sentAt: nowIso,
      };
      const logEntry: ActivityLog = {
        id: `log_${Date.now()}`,
        academyId: currentUser.academyId,
        actorUserId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: `Sent WhatsApp attendance notice to parent of ${stu.name} (${stu.rollNo})`,
        module: 'alert',
        targetLabel: stu.parentPhone,
        timestamp: nowIso,
      };

      if (authProvider === 'firebase') {
        void fsSaveAdHocAlert(alertObj, logEntry);
        return;
      }

      commitDb((prev) => ({
        ...prev,
        absentAlerts: [alertObj, ...prev.absentAlerts],
        activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
      }));
    },
    [authProvider, currentUser, scoped.students, commitDb]
  );

  const saveTeacherAttendance = useCallback(
    (
      teacherId: string,
      dateISO: string,
      status: AttendanceStatus,
      checkInTime?: string,
      checkOutTime?: string,
      remark?: string
    ): { ok: boolean; error?: string } => {
      if (!currentUser) return { ok: false, error: 'Authentication required.' };
      const isAdmin = isAdminRole(currentUser.role);
      const isSelf = currentUser.role === 'teacher' && currentUser.linkedEntityId === teacherId;

      if (!isAdmin && !isSelf) {
        return { ok: false, error: 'You can only update your own attendance.' };
      }
      if (isSelf && !isAdmin && dateISO !== getTodayISO()) {
        return { ok: false, error: 'Self check-in is only available for today.' };
      }

      const teacher = scoped.teachers.find((t) => t.id === teacherId);
      if (!teacher) return { ok: false, error: 'Teacher not found.' };

      const aid = currentUser.academyId;
      const recId = `${aid}_${dateISO}_${teacherId}`;
      const nowIso = new Date().toISOString();
      const existing = scoped.teacherAttendance.find((r) => r.id === recId);

      const nextRec: TeacherAttendanceRecord = {
        id: recId,
        academyId: aid,
        date: dateISO,
        teacherId,
        status,
        checkInTime: checkInTime ?? existing?.checkInTime,
        checkOutTime: checkOutTime ?? existing?.checkOutTime,
        remark: remark?.trim() || existing?.remark,
        markedByName: currentUser.name,
        updatedAt: nowIso,
      };

      const logEntry: ActivityLog = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        academyId: aid,
        actorUserId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: isSelf
          ? `Updated own attendance (${status}${checkOutTime ? `, check-out ${checkOutTime}` : checkInTime ? `, check-in ${checkInTime}` : ''})`
          : `Marked ${teacher.name} as ${status.toUpperCase()} for ${dateISO}`,
        module: 'attendance',
        targetLabel: teacher.name,
        timestamp: nowIso,
      };

      if (authProvider === 'firebase') {
        void fsSaveTeacherAttendance(nextRec, logEntry);
        return { ok: true };
      }

      commitDb((prev) => {
        const nextList = prev.teacherAttendance.some((r) => r.id === recId)
          ? prev.teacherAttendance.map((r) => (r.id === recId ? nextRec : r))
          : [...prev.teacherAttendance, nextRec];
        return {
          ...prev,
          teacherAttendance: nextList,
          activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
        };
      });

      return { ok: true };
    },
    [authProvider, currentUser, scoped.teachers, scoped.teacherAttendance, commitDb]
  );

  const submitLeaveRequest = useCallback(
    (
      fromDate: string,
      toDate: string,
      reason: string,
      parentContact: string
    ): { ok: boolean; error?: string } => {
      if (!currentUser || !currentStudent) {
        return { ok: false, error: 'Only students can submit leave requests.' };
      }
      if (!fromDate || !toDate || fromDate > toDate) {
        return { ok: false, error: 'Please select a valid date range.' };
      }
      if (reason.trim().length < 8) {
        return { ok: false, error: 'Please write a brief reason (at least 8 characters).' };
      }
      const nowIso = new Date().toISOString();
      const req: LeaveRequest = {
        id: `lv_${Date.now()}`,
        academyId: currentUser.academyId,
        studentId: currentStudent.id,
        classId: currentStudent.classId,
        fromDate,
        toDate,
        reason: reason.trim(),
        parentContact: parentContact.trim() || currentStudent.parentPhone,
        status: 'pending',
        createdAt: nowIso,
      };
      const logEntry: ActivityLog = {
        id: `log_${Date.now()}`,
        academyId: currentUser.academyId,
        actorUserId: currentUser.id,
        actorName: currentStudent.name,
        actorRole: 'student',
        action: `Submitted leave request (${fromDate === toDate ? fromDate : `${fromDate} to ${toDate}`})`,
        module: 'leave',
        targetLabel: currentStudent.rollNo,
        timestamp: nowIso,
      };

      if (authProvider === 'firebase') {
        void fsSubmitLeaveRequest(req, logEntry);
        return { ok: true };
      }

      commitDb((prev) => ({
        ...prev,
        leaveRequests: [req, ...prev.leaveRequests],
        activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
      }));

      return { ok: true };
    },
    [authProvider, currentUser, currentStudent, commitDb]
  );

  const reviewLeaveRequest = useCallback(
    (
      requestId: string,
      decision: 'approved' | 'rejected',
      reviewNote?: string
    ): { ok: boolean; error?: string } => {
      if (!currentUser || (currentUser.role !== 'teacher' && !isAdminRole(currentUser.role))) {
        return { ok: false, error: 'Only teachers or admins can review leave requests.' };
      }

      const target = scoped.leaveRequests.find((l) => l.id === requestId);
      if (!target) return { ok: false, error: 'Leave request not found.' };

      const stu = scoped.students.find((s) => s.id === target.studentId);
      const nowIso = new Date().toISOString();
      const aid = currentUser.academyId;

      const syncedRecords: AttendanceRecord[] = [];
      if (decision === 'approved') {
        const days = getDateRangeISO(target.fromDate, target.toDate);
        days.forEach((d) => {
          if (isSundayISO(d) && d !== getTodayISO()) return;
          syncedRecords.push({
            id: `${aid}_${d}_${target.studentId}`,
            academyId: aid,
            date: d,
            classId: target.classId,
            studentId: target.studentId,
            status: 'leave',
            remark: `Approved leave: ${target.reason.slice(0, 56)}`,
            markedByUserId: currentUser.id,
            markedByName: currentUser.name,
            markedAt: nowIso,
            updatedAt: nowIso,
          });
        });
      }

      const logEntry: ActivityLog = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        academyId: aid,
        actorUserId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: `${decision === 'approved' ? 'Approved' : 'Rejected'} leave request for ${stu?.name || target.studentId} (${target.fromDate})`,
        module: 'leave',
        targetLabel: stu?.rollNo || target.classId,
        timestamp: nowIso,
      };

      if (authProvider === 'firebase') {
        void fsReviewLeaveRequest(
          requestId,
          decision,
          currentUser.name,
          nowIso,
          reviewNote,
          syncedRecords,
          logEntry
        );
        return { ok: true };
      }

      commitDb((prev) => {
        const nextLeaves = prev.leaveRequests.map((l) =>
          l.id === requestId
            ? {
                ...l,
                status: decision,
                reviewedByName: currentUser.name,
                reviewedAt: nowIso,
                reviewNote: reviewNote?.trim() || undefined,
              }
            : l
        );

        let nextAttendance = prev.attendance;
        if (syncedRecords.length > 0) {
          const map = new Map<string, AttendanceRecord>();
          prev.attendance.forEach((r) => map.set(r.id, r));
          syncedRecords.forEach((r) => map.set(r.id, r));
          nextAttendance = Array.from(map.values());
        }

        return {
          ...prev,
          leaveRequests: nextLeaves,
          attendance: nextAttendance,
          activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
        };
      });

      return { ok: true };
    },
    [authProvider, currentUser, scoped.leaveRequests, scoped.students, commitDb]
  );

  const submitRegistrationRequest = useCallback(
    async (
      input: RegisterRequestInput
    ): Promise<{ ok: boolean; error?: string; request?: RegistrationRequest }> => {
      const cleanEmail = input.email.trim().toLowerCase();
      if (!input.name.trim() || !cleanEmail.includes('@')) {
        return { ok: false, error: 'Please fill your full name and valid email.' };
      }

      const nowIso = new Date().toISOString();
      const newReq: RegistrationRequest = {
        id: `reg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        academyId: input.academyId,
        applicantUid: firebaseUser?.uid || 'public_applicant',
        type: input.type,
        status: 'pending',
        name: input.name.trim(),
        email: cleanEmail,
        phone: input.phone.trim(),
        passwordHash: input.password || 'google_auth',
        classId: input.classId,
        gender: input.gender,
        parentName: input.parentName?.trim(),
        parentRelation: input.parentRelation,
        parentPhone: input.parentPhone?.trim() || input.phone.trim(),
        qualification: input.qualification?.trim(),
        requestedSubjectNames: input.requestedSubjectNames?.trim(),
        requestedClassIds: input.requestedClassIds,
        createdAt: nowIso,
      };

      // If signed in with Firebase Auth, write directly to Firestore
      if (firebaseUser) {
        try {
          await fsSubmitRegistrationRequest(newReq);
          return { ok: true, request: newReq };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Could not submit application to Firestore.',
          };
        }
      }

      // Local demo fallback
      if (input.password.length < 4) {
        return { ok: false, error: 'Please create a password (4+ chars) or verify with Google.' };
      }
      if (!input.academyId || !db.academies.some((a) => a.id === input.academyId)) {
        return { ok: false, error: 'Please select a valid academy.' };
      }
      if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: 'An active account with this email already exists.' };
      }
      if (
        (db.registrationRequests || []).some(
          (r) => r.email.toLowerCase() === cleanEmail && r.status === 'pending'
        )
      ) {
        return {
          ok: false,
          error: 'An application with this email is already pending Admin approval.',
        };
      }

      commitDb((prev) => ({
        ...prev,
        registrationRequests: [newReq, ...(prev.registrationRequests || [])],
        activityLogs: [
          {
            id: `log_${Date.now()}`,
            academyId: input.academyId,
            actorUserId: 'public_applicant',
            actorName: newReq.name,
            actorRole: input.type,
            action: `Submitted new ${input.type} registration awaiting Admin approval`,
            module: input.type === 'student' ? 'admissions' : 'faculty',
            targetLabel: newReq.email,
            timestamp: nowIso,
          },
          ...prev.activityLogs.slice(0, 149),
        ],
      }));

      return { ok: true, request: newReq };
    },
    [firebaseUser, db.academies, db.users, db.registrationRequests, commitDb]
  );

  const adminAddStudent = useCallback(
    (
      input: AdminAddStudentInput
    ): { ok: boolean; error?: string; student?: Student } => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Only Admin roles can add new students.' };
      }
      const cleanEmail = input.email.trim().toLowerCase();
      if (!input.name.trim() || !cleanEmail.includes('@') || !input.rollNo.trim()) {
        return { ok: false, error: 'Name, email, and roll number are required.' };
      }
      if (!input.parentName.trim() || !input.parentPhone.trim()) {
        return { ok: false, error: 'Parent name and WhatsApp phone number are required.' };
      }
      if (authProvider !== 'firebase' && db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: 'This email is already registered.' };
      }
      if (authProvider === 'firebase' && scoped.students.some((s) => s.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: 'A student with this email already exists in this academy.' };
      }

      const aid = currentUser.academyId;
      const cls = scoped.classes.find((c) => c.id === input.classId);
      if (!cls) return { ok: false, error: 'Selected class not found in this academy.' };

      const idSuffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const studentId = `stu_${idSuffix}`;
      const userId = `usr_${studentId}`;
      const initials =
        input.name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() || '')
          .join('') || 'ST';
      const tones = [
        'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
        'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
        'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        'bg-violet-500/15 text-violet-300 border-violet-500/30',
      ];
      const newStudent: Student = {
        id: studentId,
        academyId: aid,
        userId,
        rollNo: input.rollNo.trim(),
        name: input.name.trim(),
        email: cleanEmail,
        classId: cls.id,
        gender: input.gender,
        parentName: input.parentName.trim(),
        parentRelation: input.parentRelation,
        parentPhone: input.parentPhone.trim(),
        admissionDate: getTodayISO(),
        monthlyFeePKR: Math.max(0, Number(input.monthlyFeePKR) || cls.monthlyFeePKR),
        discountPKR: Math.max(0, Number(input.discountPKR) || 0),
        status: 'active',
        avatarInitials: initials,
        avatarTone: tones[scoped.students.length % tones.length],
      };

      const nowIso = new Date().toISOString();
      const logEntry: ActivityLog = {
        id: `log_${Date.now()}`,
        academyId: aid,
        actorUserId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: `Admitted new student ${newStudent.name} (${newStudent.rollNo}) to ${cls.name}`,
        module: 'admissions',
        targetLabel: newStudent.rollNo,
        timestamp: nowIso,
      };

      if (authProvider === 'firebase') {
        void fsAdminAddStudent(newStudent, currentUser.id, logEntry);
        return { ok: true, student: newStudent };
      }

      const newUser: AppUser = {
        id: userId,
        academyId: aid,
        name: newStudent.name,
        email: cleanEmail,
        passwordHash: input.password.trim() || 'demo123',
        role: 'student',
        phone: newStudent.parentPhone,
        avatarInitials: initials,
        title: `Roll #${newStudent.rollNo}`,
        linkedEntityId: studentId,
        active: true,
      };

      commitDb((prev) => ({
        ...prev,
        students: [newStudent, ...prev.students],
        users: [...prev.users, newUser],
        activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
      }));

      return { ok: true, student: newStudent };
    },
    [authProvider, currentUser, db.users, scoped.classes, scoped.students, commitDb]
  );

  const adminAddTeacher = useCallback(
    (
      input: AdminAddTeacherInput
    ): { ok: boolean; error?: string; teacher?: Teacher } => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Only Admin roles can add teachers.' };
      }
      const cleanEmail = input.email.trim().toLowerCase();
      if (!input.name.trim() || !cleanEmail.includes('@') || !input.employeeCode.trim()) {
        return { ok: false, error: 'Teacher name, email, and employee code are required.' };
      }
      if (authProvider !== 'firebase' && db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: 'This email is already registered.' };
      }
      if (authProvider === 'firebase' && scoped.teachers.some((t) => t.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: 'A teacher with this email already exists in this academy.' };
      }

      const aid = currentUser.academyId;
      const idSuffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const teacherId = `tch_${idSuffix}`;
      const userId = `usr_${teacherId}`;
      const cleanedName = input.name.trim().replace(/^(Prof\.|Dr\.|Ms\.|Sir|Mr\.)\s+/i, '');
      const initials =
        cleanedName
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() || '')
          .join('') || 'TC';

      const newTeacher: Teacher = {
        id: teacherId,
        academyId: aid,
        userId,
        employeeCode: input.employeeCode.trim(),
        name: input.name.trim(),
        email: cleanEmail,
        phone: input.phone.trim() || '+92 300 0000000',
        qualification: input.qualification.trim() || 'Subject Specialist',
        subjectIds: input.subjectIds,
        classIds: input.classIds,
        monthlySalaryPKR: Math.max(0, Number(input.monthlySalaryPKR) || 55000),
        joiningDate: getTodayISO(),
        status: 'active',
        avatarInitials: initials,
        accentTone: 'bg-cyan-500/15 text-cyan-300',
      };

      const nowIso = new Date().toISOString();
      const logEntry: ActivityLog = {
        id: `log_${Date.now()}`,
        academyId: aid,
        actorUserId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: `Added new teacher ${newTeacher.name} (${newTeacher.employeeCode}) assigned to ${newTeacher.classIds.length} class(es)`,
        module: 'faculty',
        targetLabel: newTeacher.employeeCode,
        timestamp: nowIso,
      };

      if (authProvider === 'firebase') {
        void fsAdminAddTeacher(newTeacher, currentUser.id, logEntry);
        return { ok: true, teacher: newTeacher };
      }

      const newUser: AppUser = {
        id: userId,
        academyId: aid,
        name: newTeacher.name,
        email: cleanEmail,
        passwordHash: input.password.trim() || 'demo123',
        role: 'teacher',
        phone: newTeacher.phone,
        avatarInitials: initials,
        title: newTeacher.qualification,
        linkedEntityId: teacherId,
        active: true,
      };

      commitDb((prev) => ({
        ...prev,
        teachers: [newTeacher, ...prev.teachers],
        users: [...prev.users, newUser],
        activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
      }));

      return { ok: true, teacher: newTeacher };
    },
    [authProvider, currentUser, db.users, scoped.teachers, commitDb]
  );

  const reviewRegistrationRequest = useCallback(
    (
      requestId: string,
      decision: 'approved' | 'rejected',
      overrides?: ReviewRegistrationOverrides
    ): { ok: boolean; error?: string } => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Only Admin roles can approve or reject applications.' };
      }

      const req = scoped.registrationRequests.find((r) => r.id === requestId);
      if (!req) return { ok: false, error: 'Application not found.' };
      if (req.status !== 'pending') {
        return { ok: false, error: 'This application has already been reviewed.' };
      }

      const aid = currentUser.academyId;
      const nowIso = new Date().toISOString();

      if (decision === 'rejected') {
        const logEntry: ActivityLog = {
          id: `log_${Date.now()}`,
          academyId: aid,
          actorUserId: currentUser.id,
          actorName: currentUser.name,
          actorRole: currentUser.role,
          action: `Declined ${req.type} application for ${req.name}`,
          module: req.type === 'student' ? 'admissions' : 'faculty',
          targetLabel: req.email,
          timestamp: nowIso,
        };

        if (authProvider === 'firebase') {
          void fsReviewRegistrationRequest({
            request: req,
            decision: 'rejected',
            reviewedByName: currentUser.name,
            reviewedAt: nowIso,
            reviewNote: overrides?.reviewNote,
            grantedByUid: currentUser.id,
            log: logEntry,
          });
          return { ok: true };
        }

        commitDb((prev) => ({
          ...prev,
          registrationRequests: (prev.registrationRequests || []).map((r) =>
            r.id === requestId
              ? {
                  ...r,
                  status: 'rejected',
                  reviewedByName: currentUser.name,
                  reviewedAt: nowIso,
                  reviewNote: overrides?.reviewNote?.trim() || undefined,
                }
              : r
          ),
          activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
        }));
        return { ok: true };
      }

      if (authProvider !== 'firebase' && db.users.some((u) => u.email.toLowerCase() === req.email.toLowerCase())) {
        return { ok: false, error: 'An account with this email already exists.' };
      }

      if (req.type === 'student') {
        const targetClassId = overrides?.classId || req.classId || scoped.classes[0]?.id;
        const cls = scoped.classes.find((c) => c.id === targetClassId);
        if (!cls) return { ok: false, error: 'Please select a valid class for this student.' };

        const classPrefix = cls.name.split(' ')[0].replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() || 'STU';
        const nextNum = scoped.students.filter((s) => s.classId === cls.id).length + 1;
        const rollNo =
          overrides?.rollNo?.trim() || `${classPrefix}-${String(nextNum).padStart(2, '0')}`;

        const idSuffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
        const studentId = `stu_${idSuffix}`;
        const userId = req.applicantUid && req.applicantUid !== 'public_applicant'
          ? req.applicantUid
          : `usr_${studentId}`;
        const initials =
          req.name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((p) => p[0]?.toUpperCase() || '')
            .join('') || 'ST';

        const newStudent: Student = {
          id: studentId,
          academyId: aid,
          userId,
          rollNo,
          name: req.name,
          email: req.email,
          classId: cls.id,
          gender: req.gender || 'male',
          parentName: req.parentName || 'Parent / Guardian',
          parentRelation: req.parentRelation || 'Father',
          parentPhone: req.parentPhone || req.phone,
          admissionDate: getTodayISO(),
          monthlyFeePKR: overrides?.monthlyFeePKR ?? cls.monthlyFeePKR,
          discountPKR: overrides?.discountPKR ?? 0,
          status: 'active',
          avatarInitials: initials,
          avatarTone: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        };

        const note = overrides?.reviewNote?.trim() || `Admitted to ${cls.name} (${rollNo})`;
        const logEntry: ActivityLog = {
          id: `log_${Date.now()}`,
          academyId: aid,
          actorUserId: currentUser.id,
          actorName: currentUser.name,
          actorRole: currentUser.role,
          action: `Approved student admission for ${req.name} (${rollNo}) in ${cls.name}`,
          module: 'admissions',
          targetLabel: rollNo,
          timestamp: nowIso,
        };

        if (authProvider === 'firebase') {
          void fsReviewRegistrationRequest({
            request: req,
            decision: 'approved',
            reviewedByName: currentUser.name,
            reviewedAt: nowIso,
            reviewNote: note,
            grantedByUid: currentUser.id,
            createdStudent: newStudent,
            log: logEntry,
          });
          return { ok: true };
        }

        const newUser: AppUser = {
          id: userId,
          academyId: aid,
          name: req.name,
          email: req.email,
          passwordHash: req.passwordHash || 'demo123',
          role: 'student',
          phone: newStudent.parentPhone,
          avatarInitials: initials,
          title: `Roll #${rollNo}`,
          linkedEntityId: studentId,
          active: true,
        };

        commitDb((prev) => ({
          ...prev,
          students: [newStudent, ...prev.students],
          users: [...prev.users, newUser],
          registrationRequests: (prev.registrationRequests || []).map((r) =>
            r.id === requestId
              ? {
                  ...r,
                  status: 'approved',
                  reviewedByName: currentUser.name,
                  reviewedAt: nowIso,
                  reviewNote: note,
                }
              : r
          ),
          activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
        }));

        return { ok: true };
      }

      // Teacher approval
      const assignedClassIds =
        overrides?.classIds && overrides.classIds.length > 0
          ? overrides.classIds
          : req.requestedClassIds && req.requestedClassIds.length > 0
          ? req.requestedClassIds
          : scoped.classes[0]
          ? [scoped.classes[0].id]
          : [];
      const assignedSubjectIds =
        overrides?.subjectIds && overrides.subjectIds.length > 0
          ? overrides.subjectIds
          : scoped.subjects[0]
          ? [scoped.subjects[0].id]
          : [];
      const empCode =
        overrides?.employeeCode?.trim() ||
        `TCH-${String(scoped.teachers.length + 1).padStart(2, '0')}`;

      const idSuffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const teacherId = `tch_${idSuffix}`;
      const userId = req.applicantUid && req.applicantUid !== 'public_applicant'
        ? req.applicantUid
        : `usr_${teacherId}`;
      const cleanedName = req.name.trim().replace(/^(Prof\.|Dr\.|Ms\.|Sir|Mr\.)\s+/i, '');
      const initials =
        cleanedName
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() || '')
          .join('') || 'TC';

      const newTeacher: Teacher = {
        id: teacherId,
        academyId: aid,
        userId,
        employeeCode: empCode,
        name: req.name,
        email: req.email,
        phone: req.phone,
        qualification: req.qualification || 'Subject Specialist',
        subjectIds: assignedSubjectIds,
        classIds: assignedClassIds,
        monthlySalaryPKR: overrides?.monthlySalaryPKR ?? 55000,
        joiningDate: getTodayISO(),
        status: 'active',
        avatarInitials: initials,
        accentTone: 'bg-cyan-500/15 text-cyan-300',
      };

      const note = overrides?.reviewNote?.trim() || `Approved as ${empCode} (${assignedClassIds.length} class(es))`;
      const logEntry: ActivityLog = {
        id: `log_${Date.now()}`,
        academyId: aid,
        actorUserId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: `Approved teacher application for ${req.name} (${empCode})`,
        module: 'faculty',
        targetLabel: empCode,
        timestamp: nowIso,
      };

      if (authProvider === 'firebase') {
        void fsReviewRegistrationRequest({
          request: req,
          decision: 'approved',
          reviewedByName: currentUser.name,
          reviewedAt: nowIso,
          reviewNote: note,
          grantedByUid: currentUser.id,
          createdTeacher: newTeacher,
          log: logEntry,
        });
        return { ok: true };
      }

      const newUser: AppUser = {
        id: userId,
        academyId: aid,
        name: req.name,
        email: req.email,
        passwordHash: req.passwordHash || 'demo123',
        role: 'teacher',
        phone: req.phone,
        avatarInitials: initials,
        title: newTeacher.qualification,
        linkedEntityId: teacherId,
        active: true,
      };

      commitDb((prev) => ({
        ...prev,
        teachers: [newTeacher, ...prev.teachers],
        users: [...prev.users, newUser],
        registrationRequests: (prev.registrationRequests || []).map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: 'approved',
                reviewedByName: currentUser.name,
                reviewedAt: nowIso,
                reviewNote: note,
              }
            : r
        ),
        activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
      }));

      return { ok: true };
    },
    [
      authProvider,
      currentUser,
      scoped.registrationRequests,
      scoped.classes,
      scoped.students,
      scoped.subjects,
      scoped.teachers,
      db.users,
      commitDb,
    ]
  );

  const toggleStudentStatus = useCallback(
    (studentId: string): { ok: boolean; error?: string } => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Only Admin roles can update student status.' };
      }
      const stu = scoped.students.find((s) => s.id === studentId);
      if (!stu) return { ok: false, error: 'Student not found.' };
      const nextStatus: 'active' | 'inactive' = stu.status === 'active' ? 'inactive' : 'active';
      const nowIso = new Date().toISOString();
      const logEntry: ActivityLog = {
        id: `log_${Date.now()}`,
        academyId: currentUser.academyId,
        actorUserId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: `Marked student ${stu.name} (${stu.rollNo}) as ${nextStatus}`,
        module: 'admissions',
        targetLabel: stu.rollNo,
        timestamp: nowIso,
      };

      if (authProvider === 'firebase') {
        void fsToggleStudentStatus(studentId, nextStatus, logEntry);
        return { ok: true };
      }

      commitDb((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === studentId ? { ...s, status: nextStatus } : s
        ),
        users: prev.users.map((u) =>
          u.id === stu.userId ? { ...u, active: nextStatus === 'active' } : u
        ),
        activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, scoped.students, commitDb]
  );

  const toggleTeacherStatus = useCallback(
    (teacherId: string): { ok: boolean; error?: string } => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Only Admin roles can update teacher status.' };
      }
      const tch = scoped.teachers.find((t) => t.id === teacherId);
      if (!tch) return { ok: false, error: 'Teacher not found.' };
      const nextStatus: 'active' | 'inactive' = tch.status === 'active' ? 'inactive' : 'active';
      const nowIso = new Date().toISOString();
      const logEntry: ActivityLog = {
        id: `log_${Date.now()}`,
        academyId: currentUser.academyId,
        actorUserId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: `Marked teacher ${tch.name} (${tch.employeeCode}) as ${nextStatus}`,
        module: 'faculty',
        targetLabel: tch.employeeCode,
        timestamp: nowIso,
      };

      if (authProvider === 'firebase') {
        void fsToggleTeacherStatus(teacherId, nextStatus, logEntry);
        return { ok: true };
      }

      commitDb((prev) => ({
        ...prev,
        teachers: prev.teachers.map((t) =>
          t.id === teacherId ? { ...t, status: nextStatus } : t
        ),
        users: prev.users.map((u) =>
          u.id === tch.userId ? { ...u, active: nextStatus === 'active' } : u
        ),
        activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, scoped.teachers, commitDb]
  );

  const updateTeacherAssignments = useCallback(
    (
      teacherId: string,
      classIds: string[],
      subjectIds: string[]
    ): { ok: boolean; error?: string } => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Only Admin roles can update assignments.' };
      }
      const tch = scoped.teachers.find((t) => t.id === teacherId);
      if (!tch) return { ok: false, error: 'Teacher not found.' };
      const nowIso = new Date().toISOString();
      const logEntry: ActivityLog = {
        id: `log_${Date.now()}`,
        academyId: currentUser.academyId,
        actorUserId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: `Updated class/subject assignments for ${tch.name} (${classIds.length} classes, ${subjectIds.length} subjects)`,
        module: 'faculty',
        targetLabel: tch.employeeCode,
        timestamp: nowIso,
      };

      if (authProvider === 'firebase') {
        void fsUpdateTeacherAssignments(teacherId, classIds, subjectIds, logEntry);
        return { ok: true };
      }

      commitDb((prev) => ({
        ...prev,
        teachers: prev.teachers.map((t) =>
          t.id === teacherId ? { ...t, classIds, subjectIds } : t
        ),
        activityLogs: [logEntry, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, scoped.teachers, commitDb]
  );

  const verifyCertificateCode = useCallback(
    (code: string) => {
      const normalized = code.trim().toUpperCase();
      const cert =
        scoped.certificates.find((c) => c.qrCode.toUpperCase() === normalized) ||
        db.certificates.find((c) => c.qrCode.toUpperCase() === normalized);
      if (!cert) return null;
      const stu = scoped.students.find((s) => s.id === cert.studentId) || db.students.find((s) => s.id === cert.studentId);
      const cls = scoped.classes.find((c) => c.id === stu?.classId) || db.classes.find((c) => c.id === stu?.classId);
      const acad = (scoped.academy?.id === cert.academyId ? scoped.academy : null) || db.academies.find((a) => a.id === cert.academyId);
      return {
        certificate: cert,
        studentName: stu?.name || cert.studentName || 'Verified Student',
        rollNo: stu?.rollNo || cert.rollNo || '—',
        className: cls ? `${cls.name} (${cls.section})` : cert.className || '—',
        academyName: acad?.name || cert.academyName || 'EduLink Academy',
      };
    },
    [scoped.certificates, scoped.students, scoped.classes, scoped.academy, db.certificates, db.students, db.classes, db.academies]
  );

  /* ─────────────────── Phase 2–4 Actions ─────────────────── */

  const makeLog = useCallback(
    (
      action: string,
      module: ActivityLog['module'],
      targetLabel: string
    ): ActivityLog => ({
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      academyId: currentUser?.academyId || 'unknown',
      actorUserId: currentUser?.id || 'system',
      actorName: currentUser?.name || 'System',
      actorRole: currentUser?.role || 'owner',
      action,
      module,
      targetLabel,
      timestamp: new Date().toISOString(),
    }),
    [currentUser]
  );

  const upsertClass: AcademyContextValue['upsertClass'] = useCallback(
    (input) => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Admin permission required.' };
      }
      if (!input.name.trim() || !input.section.trim()) {
        return { ok: false, error: 'Class name and section are required.' };
      }
      const cls: AcademyClass = {
        id: input.id || `cls_${Date.now().toString(36)}`,
        academyId: currentUser.academyId,
        name: input.name.trim(),
        section: input.section.trim(),
        room: input.room.trim() || 'Room 101',
        shift: input.shift.trim() || 'Morning',
        timing: input.timing.trim() || '08:00 AM – 01:00 PM',
        inchargeTeacherId: input.inchargeTeacherId,
        subjectIds: input.subjectIds,
        monthlyFeePKR: Math.max(0, Number(input.monthlyFeePKR) || 0),
      };
      const log = makeLog(`${input.id ? 'Updated' : 'Created'} class ${cls.name} (${cls.section})`, 'settings', cls.id);
      if (authProvider === 'firebase') {
        void fsSaveClass(cls, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        classes: prev.classes.some((c) => c.id === cls.id)
          ? prev.classes.map((c) => (c.id === cls.id ? cls : c))
          : [...prev.classes, cls],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, makeLog, commitDb]
  );

  const addSubject: AcademyContextValue['addSubject'] = useCallback(
    (name, code) => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Admin permission required.' };
      }
      if (!name.trim() || !code.trim()) {
        return { ok: false, error: 'Subject name and short code are required.' };
      }
      const subject: Subject = {
        id: `sub_${Date.now().toString(36)}`,
        academyId: currentUser.academyId,
        name: name.trim(),
        code: code.trim().toUpperCase().slice(0, 8),
      };
      const log = makeLog(`Added subject ${subject.name} (${subject.code})`, 'settings', subject.code);
      if (authProvider === 'firebase') {
        void fsSaveSubject(subject, log);
        return { ok: true, subject };
      }
      commitDb((prev) => ({
        ...prev,
        subjects: [...prev.subjects, subject],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true, subject };
    },
    [authProvider, currentUser, makeLog, commitDb]
  );

  const upsertTimetableSlot: AcademyContextValue['upsertTimetableSlot'] = useCallback(
    (input) => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Admin permission required.' };
      }
      if (input.startTime >= input.endTime) {
        return { ok: false, error: 'End time must be after start time.' };
      }
      const conflict = scoped.timetable.find(
        (s) =>
          s.id !== input.id &&
          s.dayOfWeek === input.dayOfWeek &&
          s.startTime === input.startTime &&
          (s.teacherId === input.teacherId || s.classId === input.classId)
      );
      if (conflict) {
        return { ok: false, error: 'Teacher or class already has a lecture at this time slot.' };
      }
      const slot: TimetableSlot = {
        id: input.id || `tt_${Date.now().toString(36)}`,
        academyId: currentUser.academyId,
        classId: input.classId,
        subjectId: input.subjectId,
        teacherId: input.teacherId,
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        endTime: input.endTime,
        room: input.room.trim() || 'Room 101',
      };
      const log = makeLog(`Saved timetable lecture slot (${slot.startTime}–${slot.endTime})`, 'settings', slot.classId);
      if (authProvider === 'firebase') {
        void fsSaveTimetableSlot(slot, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        timetable: prev.timetable.some((t) => t.id === slot.id)
          ? prev.timetable.map((t) => (t.id === slot.id ? slot : t))
          : [...prev.timetable, slot],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, scoped.timetable, makeLog, commitDb]
  );

  const deleteTimetableSlot: AcademyContextValue['deleteTimetableSlot'] = useCallback(
    (slotId) => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Admin permission required.' };
      }
      const log = makeLog('Removed lecture slot from timetable', 'settings', slotId);
      if (authProvider === 'firebase') {
        void fsDeleteTimetableSlot(slotId, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        timetable: prev.timetable.filter((t) => t.id !== slotId),
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, makeLog, commitDb]
  );

  const saveFeeStructure: AcademyContextValue['saveFeeStructure'] = useCallback(
    (input) => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Admin permission required.' };
      }
      const rule: FeeStructureRule = {
        id: input.id || `fs_${input.classId}`,
        academyId: currentUser.academyId,
        classId: input.classId,
        monthlyFeePKR: Math.max(0, Number(input.monthlyFeePKR) || 0),
        admissionFeePKR: Math.max(0, Number(input.admissionFeePKR) || 0),
        siblingDiscountPct: Math.min(100, Math.max(0, Number(input.siblingDiscountPct) || 0)),
        meritScholarshipPct: Math.min(100, Math.max(0, Number(input.meritScholarshipPct) || 0)),
        dueDayOfMonth: Math.min(28, Math.max(1, Number(input.dueDayOfMonth) || 10)),
        lateFinePKR: Math.max(0, Number(input.lateFinePKR) || 0),
      };
      const cls = scoped.classes.find((c) => c.id === rule.classId);
      const log = makeLog(
        `Updated fee structure for ${cls?.name || rule.classId} (PKR ${rule.monthlyFeePKR}/mo)`,
        'fees',
        cls?.name || rule.classId
      );
      if (authProvider === 'firebase') {
        void fsSaveFeeStructure(rule, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        feeStructures: prev.feeStructures.some((f) => f.id === rule.id || f.classId === rule.classId)
          ? prev.feeStructures.map((f) => (f.id === rule.id || f.classId === rule.classId ? rule : f))
          : [...prev.feeStructures, rule],
        classes: prev.classes.map((c) =>
          c.id === rule.classId ? { ...c, monthlyFeePKR: rule.monthlyFeePKR } : c
        ),
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, scoped.classes, makeLog, commitDb]
  );

  const updateStudentFeeOverride: AcademyContextValue['updateStudentFeeOverride'] = useCallback(
    (studentId, monthlyFeePKR, discountPKR) => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Admin permission required.' };
      }
      const stu = scoped.students.find((s) => s.id === studentId);
      if (!stu) return { ok: false, error: 'Student not found.' };
      const fee = Math.max(0, Number(monthlyFeePKR) || 0);
      const disc = Math.max(0, Number(discountPKR) || 0);
      const log = makeLog(
        `Updated student fee override for ${stu.name} (PKR ${fee} − discount PKR ${disc})`,
        'fees',
        stu.rollNo
      );
      if (authProvider === 'firebase') {
        void fsUpdateStudentFeeOverride(studentId, fee, disc, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === studentId ? { ...s, monthlyFeePKR: fee, discountPKR: disc } : s
        ),
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, scoped.students, makeLog, commitDb]
  );

  const generateMonthlyInvoices: AcademyContextValue['generateMonthlyInvoices'] = useCallback(
    ({ month, dueDate, classId, includeAdmissionForNew }) => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Admin permission required.', count: 0 };
      }
      const targets = scoped.students.filter(
        (s) => s.status === 'active' && (!classId || classId === 'all' || s.classId === classId)
      );
      const toCreate: InvoiceItem[] = [];
      targets.forEach((stu) => {
        const exists = scoped.invoices.some(
          (inv) => inv.studentId === stu.id && inv.month === month
        );
        if (exists) return;
        const rule = scoped.feeStructures.find((f) => f.classId === stu.classId);
        const tuition = stu.monthlyFeePKR || rule?.monthlyFeePKR || 6000;
        const admissionFeePKR =
          includeAdmissionForNew && stu.admissionDate.startsWith(month)
            ? rule?.admissionFeePKR || 0
            : 0;
        const discountPKR = stu.discountPKR || 0;
        const net = Math.max(0, tuition + admissionFeePKR - discountPKR);
        const seq = scoped.invoices.length + toCreate.length + 101;
        toCreate.push({
          id: `inv_${month.replace('-', '')}_${stu.id}`,
          academyId: currentUser.academyId,
          invoiceNo: `INV-${month.replace('-', '')}-${String(seq).padStart(3, '0')}`,
          studentId: stu.id,
          month,
          title: `Monthly Fee (${month})`,
          tuitionPKR: tuition,
          admissionFeePKR,
          discountPKR,
          amountPKR: net,
          paidPKR: 0,
          dueDate,
          status: 'unpaid',
        });
      });

      if (toCreate.length === 0) {
        return { ok: false, error: `All matching active students already have an invoice for ${month}.`, count: 0 };
      }

      const log = makeLog(
        `Generated ${toCreate.length} monthly fee invoice(s) for ${month}`,
        'fees',
        month
      );
      if (authProvider === 'firebase') {
        void fsBatchGenerateInvoices(toCreate, log);
        return { ok: true, count: toCreate.length };
      }
      commitDb((prev) => ({
        ...prev,
        invoices: [...toCreate, ...prev.invoices],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true, count: toCreate.length };
    },
    [authProvider, currentUser, scoped.students, scoped.invoices, scoped.feeStructures, makeLog, commitDb]
  );

  const recordFeePayment: AcademyContextValue['recordFeePayment'] = useCallback(
    ({ invoiceId, amountPKR, method, referenceNo, note }) => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Admin permission required.' };
      }
      const inv = scoped.invoices.find((i) => i.id === invoiceId);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      const payAmt = Math.max(0, Number(amountPKR) || 0);
      if (payAmt <= 0) return { ok: false, error: 'Enter a positive payment amount.' };
      const remaining = Math.max(0, inv.amountPKR - inv.paidPKR);
      if (payAmt > remaining) {
        return { ok: false, error: `Payment exceeds remaining balance (PKR ${remaining}).` };
      }

      const nextPaid = inv.paidPKR + payAmt;
      const nextStatus: InvoiceItem['status'] =
        nextPaid >= inv.amountPKR ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid';
      const updatedInvoice: InvoiceItem = { ...inv, paidPKR: nextPaid, status: nextStatus };

      const receiptNo = `RCPT-${new Date().getFullYear()}-${String(scoped.payments.length + 101).padStart(4, '0')}`;
      const payment: PaymentRecord = {
        id: `pay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        academyId: currentUser.academyId,
        receiptNo,
        invoiceId: inv.id,
        studentId: inv.studentId,
        amountPKR: payAmt,
        method,
        referenceNo: referenceNo?.trim() || undefined,
        receivedByName: currentUser.name,
        paidAt: new Date().toISOString(),
        note: note?.trim() || undefined,
      };
      const stu = scoped.students.find((s) => s.id === inv.studentId);
      const log = makeLog(
        `Recorded ${method.toUpperCase()} payment PKR ${payAmt.toLocaleString()} for ${stu?.name || inv.studentId} (${inv.invoiceNo})`,
        'fees',
        receiptNo
      );

      if (authProvider === 'firebase') {
        void fsRecordPayment(payment, updatedInvoice, log);
        return { ok: true, receiptNo };
      }
      commitDb((prev) => ({
        ...prev,
        payments: [payment, ...prev.payments],
        invoices: prev.invoices.map((i) => (i.id === inv.id ? updatedInvoice : i)),
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true, receiptNo };
    },
    [authProvider, currentUser, scoped.invoices, scoped.payments.length, scoped.students, makeLog, commitDb]
  );

  const logFeeReminders: AcademyContextValue['logFeeReminders'] = useCallback(
    (items) => {
      if (!currentUser || !isAdminRole(currentUser.role) || items.length === 0) {
        return { ok: false, count: 0 };
      }
      const nowIso = new Date().toISOString();
      const built: FeeReminderRecord[] = items.map((it, idx) => ({
        id: `frem_${Date.now().toString(36)}_${idx}`,
        academyId: currentUser.academyId,
        invoiceId: it.invoiceId,
        studentId: it.studentId,
        parentPhone: it.parentPhone,
        timing: it.timing,
        language: it.language,
        channel: 'whatsapp',
        messagePreview: it.messagePreview,
        status: 'sent',
        sentByName: currentUser.name,
        sentAt: nowIso,
      }));
      const log = makeLog(
        `Sent ${built.length} WhatsApp + in-app fee reminder${built.length > 1 ? 's' : ''}`,
        'fees',
        `${built.length} parent(s)`
      );
      if (authProvider === 'firebase') {
        void fsSaveFeeReminders(built, log);
        return { ok: true, count: built.length };
      }
      commitDb((prev) => ({
        ...prev,
        feeReminders: [...built, ...prev.feeReminders],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true, count: built.length };
    },
    [authProvider, currentUser, makeLog, commitDb]
  );

  const recordExpense: AcademyContextValue['recordExpense'] = useCallback(
    (input) => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Admin permission required.' };
      }
      if (!input.title.trim() || input.amountPKR <= 0) {
        return { ok: false, error: 'Expense title and positive PKR amount are required.' };
      }
      const exp: ExpenseRecord = {
        id: `exp_${Date.now().toString(36)}`,
        academyId: currentUser.academyId,
        category: input.category,
        title: input.title.trim(),
        amountPKR: Math.max(0, Number(input.amountPKR)),
        month: input.date.slice(0, 7),
        date: input.date,
        paidTo: input.paidTo.trim() || 'Vendor',
        method: input.method,
        recordedByName: currentUser.name,
        createdAt: new Date().toISOString(),
      };
      const log = makeLog(
        `Recorded expense "${exp.title}" (PKR ${exp.amountPKR.toLocaleString()})`,
        'fees',
        exp.category
      );
      if (authProvider === 'firebase') {
        void fsSaveExpense(exp, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        expenses: [exp, ...prev.expenses],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, makeLog, commitDb]
  );

  const saveSalarySlip: AcademyContextValue['saveSalarySlip'] = useCallback(
    (input) => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Admin permission required.' };
      }
      const tch = scoped.teachers.find((t) => t.id === input.teacherId);
      if (!tch) return { ok: false, error: 'Teacher not found.' };
      const bonus = Math.max(0, Number(input.bonusPKR) || 0);
      const deduction = Math.max(0, Number(input.deductionPKR) || 0);
      const net = Math.max(0, tch.monthlySalaryPKR + bonus - deduction);
      const slipId = `${currentUser.academyId}_${input.month}_${tch.id}`;
      const slip: SalarySlipRecord = {
        id: slipId,
        academyId: currentUser.academyId,
        teacherId: tch.id,
        month: input.month,
        baseSalaryPKR: tch.monthlySalaryPKR,
        bonusPKR: bonus,
        deductionPKR: deduction,
        netPayPKR: net,
        status: input.status,
        method: input.method,
        paidAt: input.status === 'paid' ? getTodayISO() : undefined,
        note: input.note?.trim() || undefined,
      };
      const log = makeLog(
        `Saved ${input.month} salary slip for ${tch.name} (PKR ${net.toLocaleString()} · ${input.status})`,
        'faculty',
        tch.employeeCode
      );
      if (authProvider === 'firebase') {
        void fsSaveSalarySlip(slip, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        salarySlips: prev.salarySlips.some((s) => s.id === slipId)
          ? prev.salarySlips.map((s) => (s.id === slipId ? slip : s))
          : [slip, ...prev.salarySlips],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, scoped.teachers, makeLog, commitDb]
  );

  const issueCertificate: AcademyContextValue['issueCertificate'] = useCallback(
    (input) => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Admin permission required.' };
      }
      const stu = scoped.students.find((s) => s.id === input.studentId);
      if (!stu || !scoped.academy) {
        return { ok: false, error: 'Student not found.' };
      }
      const cls = scoped.classes.find((c) => c.id === stu.classId);
      const initials = scoped.academy.logoInitials || 'EDU';
      const seq = scoped.certificates.length + 1;
      const catCode = input.category === 'attendance' ? 'ATT' : input.category === 'achievement' ? 'ACH' : 'CMP';
      const qrCode = `${initials}-${new Date().getFullYear()}-${catCode}-${String(seq).padStart(3, '0')}-${Math.random()
        .toString(36)
        .slice(2, 5)
        .toUpperCase()}`;

      const cert: CertificateItem = {
        id: `cert_${Date.now().toString(36)}`,
        academyId: currentUser.academyId,
        studentId: stu.id,
        qrCode,
        category: input.category,
        title: input.title.trim(),
        remarks: input.remarks?.trim() || undefined,
        signatureName: input.signatureName.trim() || currentUser.name,
        signatureTitle: input.signatureTitle.trim() || 'Principal',
        issuedAt: getTodayISO(),
        verified: true,
        studentName: stu.name,
        rollNo: stu.rollNo,
        className: cls ? `${cls.name} (${cls.section})` : undefined,
        academyName: scoped.academy.name,
      };
      const log = makeLog(
        `Issued QR-verified certificate "${cert.title}" to ${stu.name}`,
        'certificates',
        qrCode
      );
      if (authProvider === 'firebase') {
        void fsIssueCertificate(cert, log);
        return { ok: true, certificate: cert };
      }
      commitDb((prev) => ({
        ...prev,
        certificates: [cert, ...prev.certificates],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true, certificate: cert };
    },
    [authProvider, currentUser, scoped.students, scoped.academy, scoped.classes, scoped.certificates.length, makeLog, commitDb]
  );

  const createTest: AcademyContextValue['createTest'] = useCallback(
    (input) => {
      if (!currentUser || (currentUser.role !== 'teacher' && !isAdminRole(currentUser.role))) {
        return { ok: false, error: 'Teacher or Admin permission required.' };
      }
      if (!input.title.trim() || input.totalMarks <= 0) {
        return { ok: false, error: 'Test title and positive total marks are required.' };
      }
      const test: TestItem = {
        id: `tst_${Date.now().toString(36)}`,
        academyId: currentUser.academyId,
        classId: input.classId,
        subjectId: input.subjectId,
        teacherId: currentTeacher?.id,
        type: input.type,
        title: input.title.trim(),
        date: input.date,
        totalMarks: Math.max(1, Number(input.totalMarks)),
      };
      const log = makeLog(`Created ${test.type} test "${test.title}" (${test.totalMarks} marks)`, 'results', test.date);
      if (authProvider === 'firebase') {
        void fsCreateTest(test, log);
        return { ok: true, test };
      }
      commitDb((prev) => ({
        ...prev,
        tests: [test, ...prev.tests],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true, test };
    },
    [authProvider, currentUser, currentTeacher, makeLog, commitDb]
  );

  const saveTestResults: AcademyContextValue['saveTestResults'] = useCallback(
    (testId, entries) => {
      if (!currentUser || (currentUser.role !== 'teacher' && !isAdminRole(currentUser.role))) {
        return { ok: false, error: 'Permission denied.' };
      }
      const test = scoped.tests.find((t) => t.id === testId);
      if (!test) return { ok: false, error: 'Test not found.' };
      const nowIso = new Date().toISOString();
      const calcGrade = (pct: number) =>
        pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B' : pct >= 60 ? 'C' : pct >= 50 ? 'D' : 'F';

      const built: TestResultItem[] = entries.map((e) => {
        const obtained = Math.min(test.totalMarks, Math.max(0, Number(e.obtainedMarks) || 0));
        const pct = Math.round((obtained / test.totalMarks) * 1000) / 10;
        return {
          id: `${test.id}_${e.studentId}`,
          academyId: currentUser.academyId,
          testId: test.id,
          classId: test.classId,
          subjectId: test.subjectId,
          studentId: e.studentId,
          obtainedMarks: obtained,
          totalMarks: test.totalMarks,
          percentage: pct,
          grade: calcGrade(pct),
          remarks: e.remarks?.trim() || undefined,
          enteredByName: currentUser.name,
          updatedAt: nowIso,
        };
      });

      const log = makeLog(
        `Saved marks for ${built.length} student(s) in "${test.title}"`,
        'results',
        test.title
      );
      if (authProvider === 'firebase') {
        void fsSaveTestResultsBatch(built, log);
        return { ok: true };
      }
      commitDb((prev) => {
        const map = new Map<string, TestResultItem>();
        (prev.testResults || []).forEach((r) => map.set(r.id, r));
        built.forEach((r) => map.set(r.id, r));
        return {
          ...prev,
          testResults: Array.from(map.values()),
          activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
        };
      });
      return { ok: true };
    },
    [authProvider, currentUser, scoped.tests, makeLog, commitDb]
  );

  const createHomework: AcademyContextValue['createHomework'] = useCallback(
    (input) => {
      if (!currentUser || (currentUser.role !== 'teacher' && !isAdminRole(currentUser.role))) {
        return { ok: false, error: 'Teacher or Admin permission required.' };
      }
      if (!input.title.trim() || !input.instructions.trim()) {
        return { ok: false, error: 'Title and homework instructions are required.' };
      }
      const hw: HomeworkItem = {
        id: `hw_${Date.now().toString(36)}`,
        academyId: currentUser.academyId,
        classId: input.classId,
        subjectId: input.subjectId,
        teacherId: currentTeacher?.id || currentUser.id,
        teacherName: currentUser.name,
        title: input.title.trim(),
        instructions: input.instructions.trim(),
        dueDate: input.dueDate,
        attachmentName: input.attachmentName?.trim() || undefined,
        attachmentUrl: input.attachmentUrl?.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      const log = makeLog(`Assigned homework "${hw.title}" (Due ${hw.dueDate})`, 'homework', hw.classId);
      if (authProvider === 'firebase') {
        void fsSaveHomework(hw, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        homework: [hw, ...(prev.homework || [])],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, currentTeacher, makeLog, commitDb]
  );

  const submitHomework: AcademyContextValue['submitHomework'] = useCallback(
    (input) => {
      if (!currentUser || !currentStudent) {
        return { ok: false, error: 'Only students can submit homework.' };
      }
      const hw = scoped.homework.find((h) => h.id === input.homeworkId);
      if (!hw) return { ok: false, error: 'Homework assignment not found.' };
      if (!input.note.trim() && !input.attachmentName?.trim()) {
        return { ok: false, error: 'Add submission notes or attach your completed file/link.' };
      }
      const sub: HomeworkSubmission = {
        id: `${hw.id}_${currentStudent.id}`,
        academyId: currentUser.academyId,
        homeworkId: hw.id,
        studentId: currentStudent.id,
        classId: currentStudent.classId,
        note: input.note.trim() || 'Attached completed work.',
        attachmentName: input.attachmentName?.trim() || undefined,
        attachmentUrl: input.attachmentUrl?.trim() || undefined,
        status: 'submitted',
        submittedAt: new Date().toISOString(),
      };
      const log = makeLog(`Submitted homework "${hw.title}"`, 'homework', currentStudent.rollNo);
      if (authProvider === 'firebase') {
        void fsSaveHomeworkSubmission(sub, log);
        return { ok: true };
      }
      commitDb((prev) => {
        const list = prev.submissions || [];
        const next = list.some((s) => s.id === sub.id)
          ? list.map((s) => (s.id === sub.id ? sub : s))
          : [sub, ...list];
        return {
          ...prev,
          submissions: next,
          activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
        };
      });
      return { ok: true };
    },
    [authProvider, currentUser, currentStudent, scoped.homework, makeLog, commitDb]
  );

  const checkHomeworkSubmission: AcademyContextValue['checkHomeworkSubmission'] = useCallback(
    (submissionId, status, feedback) => {
      if (!currentUser || (currentUser.role !== 'teacher' && !isAdminRole(currentUser.role))) {
        return { ok: false, error: 'Teacher or Admin permission required.' };
      }
      const existing = scoped.submissions.find((s) => s.id === submissionId);
      if (!existing) return { ok: false, error: 'Submission not found.' };
      const updated: HomeworkSubmission = {
        ...existing,
        status,
        teacherFeedback: feedback?.trim() || undefined,
        checkedAt: new Date().toISOString(),
      };
      const stu = scoped.students.find((s) => s.id === existing.studentId);
      const log = makeLog(
        `Marked homework submission as ${status.toUpperCase()} for ${stu?.name || existing.studentId}`,
        'homework',
        stu?.rollNo || existing.homeworkId
      );
      if (authProvider === 'firebase') {
        void fsSaveHomeworkSubmission(updated, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        submissions: (prev.submissions || []).map((s) => (s.id === submissionId ? updated : s)),
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, scoped.submissions, scoped.students, makeLog, commitDb]
  );

  const addStudyMaterial: AcademyContextValue['addStudyMaterial'] = useCallback(
    (input) => {
      if (!currentUser || (currentUser.role !== 'teacher' && !isAdminRole(currentUser.role))) {
        return { ok: false, error: 'Permission denied.' };
      }
      if (!input.title.trim() || !input.fileName.trim()) {
        return { ok: false, error: 'Material title and file name are required.' };
      }
      const mat: StudyMaterial = {
        id: `mat_${Date.now().toString(36)}`,
        academyId: currentUser.academyId,
        classId: input.classId,
        subjectId: input.subjectId,
        teacherId: currentTeacher?.id || currentUser.id,
        teacherName: currentUser.name,
        title: input.title.trim(),
        description: input.description.trim() || 'Lecture study material',
        fileType: input.fileType,
        fileName: input.fileName.trim(),
        fileUrl: input.fileUrl.trim() || '#notes',
        uploadedAt: new Date().toISOString(),
      };
      const log = makeLog(`Uploaded ${mat.fileType} "${mat.title}"`, 'homework', mat.classId);
      if (authProvider === 'firebase') {
        void fsSaveStudyMaterial(mat, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        materials: [mat, ...(prev.materials || [])],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, currentTeacher, makeLog, commitDb]
  );

  const createNotice: AcademyContextValue['createNotice'] = useCallback(
    (input) => {
      if (!currentUser || (currentUser.role !== 'teacher' && !isAdminRole(currentUser.role))) {
        return { ok: false, error: 'Permission denied.' };
      }
      if (!input.title.trim() || !input.body.trim()) {
        return { ok: false, error: 'Notice title and message body are required.' };
      }
      const notice: NoticeItem = {
        id: `not_${Date.now().toString(36)}`,
        academyId: currentUser.academyId,
        title: input.title.trim(),
        body: input.body.trim(),
        audience: input.audience,
        classId: input.classId || undefined,
        studentId: input.studentId || undefined,
        pinned: Boolean(input.pinned),
        authorUserId: currentUser.id,
        authorName: currentUser.name,
        authorRole: currentUser.role,
        createdAt: new Date().toISOString(),
      };
      const log = makeLog(`Published notice "${notice.title}" to ${notice.audience}`, 'notices', notice.audience);
      if (authProvider === 'firebase') {
        void fsSaveNotice(notice, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        notices: [notice, ...(prev.notices || [])],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, makeLog, commitDb]
  );

  const deleteNotice: AcademyContextValue['deleteNotice'] = useCallback(
    (noticeId) => {
      if (!currentUser || (currentUser.role !== 'teacher' && !isAdminRole(currentUser.role))) {
        return { ok: false, error: 'Permission denied.' };
      }
      const log = makeLog('Deleted announcement notice', 'notices', noticeId);
      if (authProvider === 'firebase') {
        void fsDeleteNotice(noticeId, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        notices: (prev.notices || []).filter((n) => n.id !== noticeId),
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, makeLog, commitDb]
  );

  const awardStudentPoints: AcademyContextValue['awardStudentPoints'] = useCallback(
    (input) => {
      if (!currentUser || (currentUser.role !== 'teacher' && !isAdminRole(currentUser.role))) {
        return { ok: false, error: 'Permission denied.' };
      }
      const stu = scoped.students.find((s) => s.id === input.studentId);
      if (!stu) return { ok: false, error: 'Student not found.' };
      const pts = Math.max(1, Math.min(500, Number(input.points) || 10));
      const entry: StudentPointEntry = {
        id: `pt_${Date.now().toString(36)}`,
        academyId: currentUser.academyId,
        studentId: stu.id,
        classId: stu.classId,
        studentName: stu.name,
        rollNo: stu.rollNo,
        points: pts,
        badgeTitle: input.badgeTitle?.trim() || undefined,
        reason: input.reason.trim() || 'Appreciation award',
        awardedByName: currentUser.name,
        awardedAt: new Date().toISOString(),
      };
      const log = makeLog(
        `Awarded +${pts} pts${entry.badgeTitle ? ` (${entry.badgeTitle})` : ''} to ${stu.name}`,
        'results',
        stu.rollNo
      );
      if (authProvider === 'firebase') {
        void fsAwardStudentPoints(entry, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        pointsLedger: [entry, ...(prev.pointsLedger || [])],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, scoped.students, makeLog, commitDb]
  );

  const addOrGrantStaffRole: AcademyContextValue['addOrGrantStaffRole'] = useCallback(
    (input) => {
      if (!currentUser || (currentUser.role !== 'owner' && currentUser.role !== 'principal')) {
        return { ok: false, error: 'Only Owner or Principal can grant admin staff roles.' };
      }
      const cleanEmail = input.email.trim().toLowerCase();
      if (!input.name.trim() || !cleanEmail.includes('@')) {
        return { ok: false, error: 'Full name and valid email are required.' };
      }
      const log = makeLog(`Granted ${input.role} access to ${input.name} (${cleanEmail})`, 'settings', cleanEmail);
      if (authProvider === 'firebase') {
        void fsGrantStaffRole({
          academyId: currentUser.academyId,
          email: cleanEmail,
          role: input.role,
          grantedByUid: currentUser.id,
          log,
        });
        return { ok: true };
      }
      if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: 'A user with this email already exists.' };
      }
      const initials = input.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('') || 'ST';
      const newStaff: AppUser = {
        id: `usr_staff_${Date.now().toString(36)}`,
        academyId: currentUser.academyId,
        name: input.name.trim(),
        email: cleanEmail,
        passwordHash: input.password?.trim() || 'demo123',
        role: input.role,
        phone: input.phone.trim() || '+92 300 0000000',
        avatarInitials: initials,
        title: input.title?.trim() || (input.role === 'principal' ? 'Campus Principal' : 'Fee Accountant'),
        active: true,
      };
      commitDb((prev) => ({
        ...prev,
        users: [...prev.users, newStaff],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, db.users, makeLog, commitDb]
  );

  const toggleUserActive: AcademyContextValue['toggleUserActive'] = useCallback(
    (userId) => {
      if (!currentUser || (currentUser.role !== 'owner' && currentUser.role !== 'principal')) {
        return { ok: false, error: 'Owner or Principal role required.' };
      }
      if (userId === currentUser.id) {
        return { ok: false, error: 'You cannot deactivate your own active session.' };
      }
      const target = scoped.users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'User not found.' };
      const nextActive = !target.active;
      const log = makeLog(`${nextActive ? 'Activated' : 'Deactivated'} user account ${target.name}`, 'settings', target.email);
      if (authProvider === 'firebase') {
        void fsUpdateUserRoleOrStatus(userId, { active: nextActive }, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, active: nextActive } : u)),
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, scoped.users, makeLog, commitDb]
  );

  const updateUserRole: AcademyContextValue['updateUserRole'] = useCallback(
    (userId, role) => {
      if (!currentUser || currentUser.role !== 'owner') {
        return { ok: false, error: 'Only the Academy Owner can reassign staff roles.' };
      }
      const target = scoped.users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'User not found.' };
      const log = makeLog(`Changed role of ${target.name} to ${role}`, 'settings', target.email);
      if (authProvider === 'firebase') {
        void fsUpdateUserRoleOrStatus(userId, { role }, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, role } : u)),
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, scoped.users, makeLog, commitDb]
  );

  const updateAcademySettings: AcademyContextValue['updateAcademySettings'] = useCallback(
    (updates) => {
      if (!currentUser || (currentUser.role !== 'owner' && currentUser.role !== 'principal') || !scoped.academy) {
        return { ok: false, error: 'Only Owner or Principal can update academy settings.' };
      }
      const log = makeLog(`Updated academy settings (${updates.name || scoped.academy.name})`, 'settings', scoped.academy.id);
      if (authProvider === 'firebase') {
        void fsUpdateAcademySettings(scoped.academy.id, updates, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        academies: prev.academies.map((a) =>
          a.id === scoped.academy!.id ? { ...a, ...updates } : a
        ),
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, scoped.academy, makeLog, commitDb]
  );

  const submitContactUpdateRequest: AcademyContextValue['submitContactUpdateRequest'] = useCallback(
    (input) => {
      if (!currentUser || !currentStudent) {
        return { ok: false, error: 'Student profile required.' };
      }
      if (!input.requestedPhone.trim() || !input.reason.trim()) {
        return { ok: false, error: 'New WhatsApp phone number and reason are required.' };
      }
      const req: ContactUpdateRequest = {
        id: `creq_${Date.now().toString(36)}`,
        academyId: currentUser.academyId,
        studentId: currentStudent.id,
        studentName: currentStudent.name,
        rollNo: currentStudent.rollNo,
        currentPhone: currentStudent.parentPhone,
        requestedPhone: input.requestedPhone.trim(),
        requestedParentName: input.requestedParentName?.trim() || undefined,
        reason: input.reason.trim(),
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      const log = makeLog(
        `Requested parent WhatsApp contact update (${req.requestedPhone})`,
        'settings',
        currentStudent.rollNo
      );
      if (authProvider === 'firebase') {
        void fsSubmitContactUpdateRequest(req, log);
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        contactRequests: [req, ...(prev.contactRequests || [])],
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, currentStudent, makeLog, commitDb]
  );

  const reviewContactUpdateRequest: AcademyContextValue['reviewContactUpdateRequest'] = useCallback(
    (requestId, decision) => {
      if (!currentUser || !isAdminRole(currentUser.role)) {
        return { ok: false, error: 'Admin permission required.' };
      }
      const req = scoped.contactRequests.find((c) => c.id === requestId);
      if (!req) return { ok: false, error: 'Request not found.' };
      const nowIso = new Date().toISOString();
      const log = makeLog(
        `${decision === 'approved' ? 'Approved' : 'Rejected'} parent contact update for ${req.studentName} (${req.rollNo})`,
        'settings',
        req.rollNo
      );
      if (authProvider === 'firebase') {
        void fsReviewContactUpdateRequest({
          request: req,
          decision,
          reviewedByName: currentUser.name,
          reviewedAt: nowIso,
          log,
        });
        return { ok: true };
      }
      commitDb((prev) => ({
        ...prev,
        contactRequests: (prev.contactRequests || []).map((c) =>
          c.id === requestId
            ? { ...c, status: decision, reviewedAt: nowIso, reviewedByName: currentUser.name }
            : c
        ),
        students:
          decision === 'approved'
            ? prev.students.map((s) =>
                s.id === req.studentId
                  ? {
                      ...s,
                      parentPhone: req.requestedPhone,
                      parentName: req.requestedParentName || s.parentName,
                    }
                  : s
              )
            : prev.students,
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, scoped.contactRequests, makeLog, commitDb]
  );

  const updateOwnPassword: AcademyContextValue['updateOwnPassword'] = useCallback(
    (currentPassword, newPassword) => {
      if (!currentUser) return { ok: false, error: 'Sign in required.' };
      if (authProvider === 'firebase') {
        return {
          ok: false,
          error: 'Google Auth accounts manage passwords directly via Google Account Security.',
        };
      }
      if (currentUser.passwordHash !== currentPassword) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      if (newPassword.trim().length < 4) {
        return { ok: false, error: 'New password must be at least 4 characters.' };
      }
      const log = makeLog('Updated portal login password', 'auth', currentUser.email);
      commitDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id ? { ...u, passwordHash: newPassword.trim() } : u
        ),
        activityLogs: [log, ...prev.activityLogs.slice(0, 149)],
      }));
      return { ok: true };
    },
    [authProvider, currentUser, makeLog, commitDb]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedDatabase();
    setDb(fresh);
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore
    }
  }, []);

  return (
    <AcademyContext.Provider
      value={{
        isHydrating,
        authReady,
        isFirebaseConfigured,
        authProvider,
        firebaseUser,
        pendingGoogleApplicant,
        currentUser,
        currentTeacher,
        currentStudent,
        demoUsers: db.users,
        allAcademies,
        getClassesForAcademy,
        scoped,
        loginWithGoogle,
        connectGoogleForRegistration,
        loginWithCredentials,
        loginAsDemoUser,
        logout,
        submitRegistrationRequest,
        seedCloudAcademyData,
        adminAddStudent,
        adminAddTeacher,
        reviewRegistrationRequest,
        toggleStudentStatus,
        toggleTeacherStatus,
        updateTeacherAssignments,
        saveClassAttendance,
        updateSingleAttendance,
        markAbsentAlertSent,
        recordAdHocAbsentAlert,
        saveTeacherAttendance,
        submitLeaveRequest,
        reviewLeaveRequest,
        verifyCertificateCode,
        upsertClass,
        addSubject,
        upsertTimetableSlot,
        deleteTimetableSlot,
        saveFeeStructure,
        updateStudentFeeOverride,
        generateMonthlyInvoices,
        recordFeePayment,
        logFeeReminders,
        recordExpense,
        saveSalarySlip,
        issueCertificate,
        createTest,
        saveTestResults,
        createHomework,
        submitHomework,
        checkHomeworkSubmission,
        addStudyMaterial,
        createNotice,
        deleteNotice,
        awardStudentPoints,
        addOrGrantStaffRole,
        toggleUserActive,
        updateUserRole,
        updateAcademySettings,
        submitContactUpdateRequest,
        reviewContactUpdateRequest,
        updateOwnPassword,
        resetDemoData,
      }}
    >
      {children}
    </AcademyContext.Provider>
  );
}

export function useAcademy(): AcademyContextValue {
  const ctx = useContext(AcademyContext);
  if (!ctx) throw new Error('useAcademy must be used inside AcademyProvider');
  return ctx;
}
