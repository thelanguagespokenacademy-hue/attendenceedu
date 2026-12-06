import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  AbsentAlert,
  Academy,
  AcademyClass,
  ActivityLog,
  AppUser,
  AttendanceRecord,
  CertificateItem,
  ContactUpdateRequest,
  ExpenseRecord,
  FeeReminderRecord,
  FeeStructureRule,
  HomeworkItem,
  HomeworkSubmission,
  InvoiceItem,
  LeaveRequest,
  NoticeItem,
  PaymentRecord,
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
  TimetableSlot,
} from '../types/domain';
import {
  BOOTSTRAPPED_OWNER_EMAIL,
  computeEmailGrantId,
  db,
  handleFirestoreError,
  isAdminRole,
  OperationType,
} from './firebaseConfig';
import { getTodayISO } from './dateUtils';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function clampStr(val: string | undefined, maxLen: number): string | undefined {
  if (val === undefined) return undefined;
  return val.slice(0, maxLen);
}

function makeInitials(name: string, fallback = 'ED'): string {
  const cleaned = name.trim().replace(/^(Prof\.|Dr\.|Ms\.|Sir|Mr\.)\s+/i, '');
  const initials = cleaned
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
  return (initials || fallback).slice(0, 4);
}

function prepareLog(log: ActivityLog): Record<string, unknown> {
  return stripUndefined({
    ...log,
    actorName: clampStr(log.actorName, 100)!,
    action: clampStr(log.action, 280)!,
    targetLabel: clampStr(log.targetLabel, 120),
  });
}

export type GoogleResolveResult =
  | { status: 'found'; user: AppUser }
  | { status: 'pending'; message: string }
  | { status: 'rejected'; message: string }
  | { status: 'unregistered'; email: string; name: string; uid: string };

export async function resolveOrBootstrapGoogleUser(
  fbUser: FirebaseUser
): Promise<GoogleResolveResult> {
  const uid = fbUser.uid;
  const email = (fbUser.email || '').trim().toLowerCase();
  const displayName = clampStr(fbUser.displayName?.trim() || email.split('@')[0] || 'EduLink User', 100)!;

  // 1. Existing user doc
  const userPath = `users/${uid}`;
  let existingSnap;
  try {
    existingSnap = await getDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  if (existingSnap.exists()) {
    const data = existingSnap.data() as Omit<AppUser, 'passwordHash'>;
    return { status: 'found', user: { ...data, passwordHash: '' } };
  }

  // 2. Bootstrapped owner email -> provision owner profile + Beacon Scholars Lahore academy if missing
  if (email === BOOTSTRAPPED_OWNER_EMAIL && fbUser.emailVerified) {
    const academyId = 'acad_beacon_lhr';
    const acadPath = `academies/${academyId}`;
    let acadSnap;
    try {
      acadSnap = await getDoc(doc(db, 'academies', academyId));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, acadPath);
    }

    const ownerProfile = stripUndefined({
      id: uid,
      academyId,
      name: displayName,
      email,
      role: 'owner',
      phone: clampStr(fbUser.phoneNumber || '+92 300 4128890', 32) || '+92 300 4128890',
      avatarInitials: makeInitials(displayName, 'OW'),
      title: 'Academy Owner',
      active: true,
    });

    try {
      await setDoc(doc(db, 'users', uid), ownerProfile);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }

    if (!acadSnap.exists()) {
      const academyDoc = stripUndefined({
        id: academyId,
        name: 'Beacon Scholars Academy',
        urduName: 'بیکن اسکالرز اکیڈمی',
        city: 'Lahore',
        address: '42-B Main Boulevard, Gulberg III, Lahore',
        phone: '+92 42 35761920',
        whatsapp: '+92 300 4128890',
        email,
        currency: 'PKR',
        session: '2026–2027',
        minAttendancePct: 75,
        logoInitials: 'BS',
        ownerUid: uid,
        createdAt: new Date().toISOString(),
      });
      try {
        await setDoc(doc(db, 'academies', academyId), academyDoc);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, acadPath);
      }
    }

    return {
      status: 'found',
      user: { ...(ownerProfile as unknown as Omit<AppUser, 'passwordHash'>), passwordHash: '' },
    };
  }

  // 3. Trusted RoleClaim (from approved self-registration) or EmailGrant (from Admin pre-add)
  let claimData: {
    academyId: string;
    role: AppUser['role'];
    linkedEntityId?: string;
  } | null = null;

  try {
    const claimSnap = await getDoc(doc(db, 'roleClaims', uid));
    if (claimSnap.exists()) {
      claimData = claimSnap.data() as {
        academyId: string;
        role: AppUser['role'];
        linkedEntityId?: string;
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `roleClaims/${uid}`);
  }

  if (!claimData && email) {
    const grantId = computeEmailGrantId(email);
    try {
      const grantSnap = await getDoc(doc(db, 'emailGrants', grantId));
      if (grantSnap.exists()) {
        claimData = grantSnap.data() as {
          academyId: string;
          role: AppUser['role'];
          linkedEntityId?: string;
        };
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `emailGrants/${grantId}`);
    }
  }

  if (claimData) {
    const profile = stripUndefined({
      id: uid,
      academyId: claimData.academyId,
      name: displayName,
      email,
      role: claimData.role,
      phone: clampStr(fbUser.phoneNumber || '', 32) || '',
      avatarInitials: makeInitials(displayName, 'ED'),
      linkedEntityId: claimData.linkedEntityId,
      active: true,
    });
    try {
      await setDoc(doc(db, 'users', uid), profile);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }
    return {
      status: 'found',
      user: { ...(profile as unknown as Omit<AppUser, 'passwordHash'>), passwordHash: '' },
    };
  }

  // 4. Check applicant's existing registration requests
  try {
    const regQ = query(
      collection(db, 'registrationRequests'),
      where('applicantUid', '==', uid),
      limit(5)
    );
    const regSnap = await getDocs(regQ);
    const reqs = regSnap.docs.map((d) => d.data() as RegistrationRequest);
    const pending = reqs.find((r) => r.status === 'pending');
    if (pending) {
      return {
        status: 'pending',
        message: 'Your application is pending Admin approval. Once an Admin approves it, sign in again.',
      };
    }
    const rejected = reqs.find((r) => r.status === 'rejected');
    if (rejected) {
      return {
        status: 'rejected',
        message: `Your application was declined${rejected.reviewNote ? `: ${rejected.reviewNote}` : '.'}`,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'registrationRequests');
  }

  return {
    status: 'unregistered',
    email,
    name: displayName,
    uid,
  };
}

export async function fetchPublicCloudAcademiesAndClasses(): Promise<{
  academies: Academy[];
  classes: AcademyClass[];
}> {
  let academies: Academy[] = [];
  let classes: AcademyClass[] = [];
  try {
    const aSnap = await getDocs(query(collection(db, 'academies'), limit(25)));
    academies = aSnap.docs.map((d) => d.data() as Academy);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'academies');
  }
  try {
    const cSnap = await getDocs(query(collection(db, 'classes'), limit(50)));
    classes = cSnap.docs.map((d) => d.data() as AcademyClass);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'classes');
  }
  return { academies, classes };
}

export interface TenantCloudHandlers {
  onAcademy: (academy: Academy | null) => void;
  onUsers: (items: AppUser[]) => void;
  onClasses: (items: AcademyClass[]) => void;
  onSubjects: (items: Subject[]) => void;
  onTimetable: (items: TimetableSlot[]) => void;
  onTeachers: (items: Teacher[]) => void;
  onStudents: (items: Student[]) => void;
  onAttendance: (items: AttendanceRecord[]) => void;
  onTeacherAttendance: (items: TeacherAttendanceRecord[]) => void;
  onLeaveRequests: (items: LeaveRequest[]) => void;
  onAbsentAlerts: (items: AbsentAlert[]) => void;
  onRegistrationRequests: (items: RegistrationRequest[]) => void;
  onActivityLogs: (items: ActivityLog[]) => void;
  onTests: (items: TestItem[]) => void;
  onTestResults: (items: TestResultItem[]) => void;
  onFeeStructures: (items: FeeStructureRule[]) => void;
  onInvoices: (items: InvoiceItem[]) => void;
  onPayments: (items: PaymentRecord[]) => void;
  onFeeReminders: (items: FeeReminderRecord[]) => void;
  onExpenses: (items: ExpenseRecord[]) => void;
  onSalarySlips: (items: SalarySlipRecord[]) => void;
  onCertificates: (items: CertificateItem[]) => void;
  onHomework: (items: HomeworkItem[]) => void;
  onSubmissions: (items: HomeworkSubmission[]) => void;
  onMaterials: (items: StudyMaterial[]) => void;
  onNotices: (items: NoticeItem[]) => void;
  onPointsLedger: (items: StudentPointEntry[]) => void;
  onContactRequests: (items: ContactUpdateRequest[]) => void;
}

export function subscribeTenantData(
  user: AppUser,
  handlers: TenantCloudHandlers
): () => void {
  const unsubs: Unsubscribe[] = [];
  const aid = user.academyId;
  const admin = isAdminRole(user.role);
  const teacher = user.role === 'teacher';
  const student = user.role === 'student';

  // Academy doc
  unsubs.push(
    onSnapshot(
      doc(db, 'academies', aid),
      (snap) => handlers.onAcademy(snap.exists() ? (snap.data() as Academy) : null),
      (err) => handleFirestoreError(err, OperationType.GET, `academies/${aid}`)
    )
  );

  // Shared Directory & Academic Schedules (readable by all active tenant members)
  unsubs.push(
    onSnapshot(
      query(collection(db, 'classes'), where('academyId', '==', aid), limit(50)),
      (snap) => handlers.onClasses(snap.docs.map((d) => d.data() as AcademyClass)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'classes')
    )
  );
  unsubs.push(
    onSnapshot(
      query(collection(db, 'subjects'), where('academyId', '==', aid), limit(60)),
      (snap) => handlers.onSubjects(snap.docs.map((d) => d.data() as Subject)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'subjects')
    )
  );
  unsubs.push(
    onSnapshot(
      query(collection(db, 'timetable'), where('academyId', '==', aid), limit(200)),
      (snap) => handlers.onTimetable(snap.docs.map((d) => d.data() as TimetableSlot)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'timetable')
    )
  );
  unsubs.push(
    onSnapshot(
      query(collection(db, 'tests'), where('academyId', '==', aid), limit(150)),
      (snap) => handlers.onTests(snap.docs.map((d) => d.data() as TestItem)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'tests')
    )
  );
  unsubs.push(
    onSnapshot(
      query(collection(db, 'homework'), where('academyId', '==', aid), limit(150)),
      (snap) => handlers.onHomework(snap.docs.map((d) => d.data() as HomeworkItem)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'homework')
    )
  );
  unsubs.push(
    onSnapshot(
      query(collection(db, 'materials'), where('academyId', '==', aid), limit(150)),
      (snap) => handlers.onMaterials(snap.docs.map((d) => d.data() as StudyMaterial)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'materials')
    )
  );
  unsubs.push(
    onSnapshot(
      query(collection(db, 'notices'), where('academyId', '==', aid), limit(100)),
      (snap) =>
        handlers.onNotices(
          snap.docs
            .map((d) => d.data() as NoticeItem)
            .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
        ),
      (err) => handleFirestoreError(err, OperationType.LIST, 'notices')
    )
  );
  unsubs.push(
    onSnapshot(
      query(collection(db, 'pointsLedger'), where('academyId', '==', aid), limit(300)),
      (snap) => handlers.onPointsLedger(snap.docs.map((d) => d.data() as StudentPointEntry)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'pointsLedger')
    )
  );

  if (admin) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'users'), where('academyId', '==', aid), limit(150)),
        (snap) =>
          handlers.onUsers(
            snap.docs.map((d) => ({ ...(d.data() as Omit<AppUser, 'passwordHash'>), passwordHash: '' }))
          ),
        (err) => handleFirestoreError(err, OperationType.LIST, 'users')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'teachers'), where('academyId', '==', aid), limit(100)),
        (snap) => handlers.onTeachers(snap.docs.map((d) => d.data() as Teacher)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'teachers')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'students'), where('academyId', '==', aid), limit(250)),
        (snap) => handlers.onStudents(snap.docs.map((d) => d.data() as Student)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'students')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'attendance'), where('academyId', '==', aid), limit(600)),
        (snap) => handlers.onAttendance(snap.docs.map((d) => d.data() as AttendanceRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'attendance')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'teacherAttendance'), where('academyId', '==', aid), limit(250)),
        (snap) => handlers.onTeacherAttendance(snap.docs.map((d) => d.data() as TeacherAttendanceRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'teacherAttendance')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'leaveRequests'), where('academyId', '==', aid), limit(100)),
        (snap) => handlers.onLeaveRequests(snap.docs.map((d) => d.data() as LeaveRequest)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'leaveRequests')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'absentAlerts'), where('academyId', '==', aid), limit(150)),
        (snap) => handlers.onAbsentAlerts(snap.docs.map((d) => d.data() as AbsentAlert)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'absentAlerts')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'registrationRequests'), where('academyId', '==', aid), limit(100)),
        (snap) => handlers.onRegistrationRequests(snap.docs.map((d) => d.data() as RegistrationRequest)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'registrationRequests')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'activityLogs'), where('academyId', '==', aid), limit(150)),
        (snap) =>
          handlers.onActivityLogs(
            snap.docs
              .map((d) => d.data() as ActivityLog)
              .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1))
          ),
        (err) => handleFirestoreError(err, OperationType.LIST, 'activityLogs')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'testResults'), where('academyId', '==', aid), limit(400)),
        (snap) => handlers.onTestResults(snap.docs.map((d) => d.data() as TestResultItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'testResults')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'feeStructures'), where('academyId', '==', aid), limit(50)),
        (snap) => handlers.onFeeStructures(snap.docs.map((d) => d.data() as FeeStructureRule)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'feeStructures')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'invoices'), where('academyId', '==', aid), limit(300)),
        (snap) => handlers.onInvoices(snap.docs.map((d) => d.data() as InvoiceItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'invoices')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'payments'), where('academyId', '==', aid), limit(300)),
        (snap) => handlers.onPayments(snap.docs.map((d) => d.data() as PaymentRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'feeReminders'), where('academyId', '==', aid), limit(200)),
        (snap) => handlers.onFeeReminders(snap.docs.map((d) => d.data() as FeeReminderRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'feeReminders')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'expenses'), where('academyId', '==', aid), limit(200)),
        (snap) => handlers.onExpenses(snap.docs.map((d) => d.data() as ExpenseRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'expenses')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'salarySlips'), where('academyId', '==', aid), limit(200)),
        (snap) => handlers.onSalarySlips(snap.docs.map((d) => d.data() as SalarySlipRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'salarySlips')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'certificates'), where('academyId', '==', aid), limit(150)),
        (snap) => handlers.onCertificates(snap.docs.map((d) => d.data() as CertificateItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'certificates')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'submissions'), where('academyId', '==', aid), limit(300)),
        (snap) => handlers.onSubmissions(snap.docs.map((d) => d.data() as HomeworkSubmission)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'submissions')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'contactRequests'), where('academyId', '==', aid), limit(100)),
        (snap) => handlers.onContactRequests(snap.docs.map((d) => d.data() as ContactUpdateRequest)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'contactRequests')
      )
    );
  } else if (teacher && user.linkedEntityId) {
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'teachers'),
          where('academyId', '==', aid),
          where('id', '==', user.linkedEntityId),
          limit(1)
        ),
        (snap) => handlers.onTeachers(snap.docs.map((d) => d.data() as Teacher)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'teachers')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'students'), where('academyId', '==', aid), limit(250)),
        (snap) => handlers.onStudents(snap.docs.map((d) => d.data() as Student)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'students')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'attendance'), where('academyId', '==', aid), limit(500)),
        (snap) => handlers.onAttendance(snap.docs.map((d) => d.data() as AttendanceRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'attendance')
      )
    );
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'teacherAttendance'),
          where('academyId', '==', aid),
          where('teacherId', '==', user.linkedEntityId),
          limit(60)
        ),
        (snap) => handlers.onTeacherAttendance(snap.docs.map((d) => d.data() as TeacherAttendanceRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'teacherAttendance')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'leaveRequests'), where('academyId', '==', aid), limit(100)),
        (snap) => handlers.onLeaveRequests(snap.docs.map((d) => d.data() as LeaveRequest)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'leaveRequests')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'absentAlerts'), where('academyId', '==', aid), limit(100)),
        (snap) => handlers.onAbsentAlerts(snap.docs.map((d) => d.data() as AbsentAlert)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'absentAlerts')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'testResults'), where('academyId', '==', aid), limit(400)),
        (snap) => handlers.onTestResults(snap.docs.map((d) => d.data() as TestResultItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'testResults')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'submissions'), where('academyId', '==', aid), limit(300)),
        (snap) => handlers.onSubmissions(snap.docs.map((d) => d.data() as HomeworkSubmission)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'submissions')
      )
    );
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'salarySlips'),
          where('academyId', '==', aid),
          where('teacherId', '==', user.linkedEntityId),
          limit(24)
        ),
        (snap) => handlers.onSalarySlips(snap.docs.map((d) => d.data() as SalarySlipRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'salarySlips')
      )
    );
  } else if (student && user.linkedEntityId) {
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'students'),
          where('academyId', '==', aid),
          where('id', '==', user.linkedEntityId),
          limit(1)
        ),
        (snap) => handlers.onStudents(snap.docs.map((d) => d.data() as Student)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'students')
      )
    );
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'attendance'),
          where('academyId', '==', aid),
          where('studentId', '==', user.linkedEntityId),
          limit(150)
        ),
        (snap) => handlers.onAttendance(snap.docs.map((d) => d.data() as AttendanceRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'attendance')
      )
    );
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'leaveRequests'),
          where('academyId', '==', aid),
          where('studentId', '==', user.linkedEntityId),
          limit(50)
        ),
        (snap) => handlers.onLeaveRequests(snap.docs.map((d) => d.data() as LeaveRequest)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'leaveRequests')
      )
    );
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'testResults'),
          where('academyId', '==', aid),
          where('studentId', '==', user.linkedEntityId),
          limit(150)
        ),
        (snap) => handlers.onTestResults(snap.docs.map((d) => d.data() as TestResultItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'testResults')
      )
    );
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'invoices'),
          where('academyId', '==', aid),
          where('studentId', '==', user.linkedEntityId),
          limit(24)
        ),
        (snap) => handlers.onInvoices(snap.docs.map((d) => d.data() as InvoiceItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'invoices')
      )
    );
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'payments'),
          where('academyId', '==', aid),
          where('studentId', '==', user.linkedEntityId),
          limit(30)
        ),
        (snap) => handlers.onPayments(snap.docs.map((d) => d.data() as PaymentRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
      )
    );
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'feeReminders'),
          where('academyId', '==', aid),
          where('studentId', '==', user.linkedEntityId),
          limit(24)
        ),
        (snap) => handlers.onFeeReminders(snap.docs.map((d) => d.data() as FeeReminderRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'feeReminders')
      )
    );
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'certificates'),
          where('academyId', '==', aid),
          where('studentId', '==', user.linkedEntityId),
          limit(24)
        ),
        (snap) => handlers.onCertificates(snap.docs.map((d) => d.data() as CertificateItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'certificates')
      )
    );
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'submissions'),
          where('academyId', '==', aid),
          where('studentId', '==', user.linkedEntityId),
          limit(100)
        ),
        (snap) => handlers.onSubmissions(snap.docs.map((d) => d.data() as HomeworkSubmission)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'submissions')
      )
    );
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'contactRequests'),
          where('academyId', '==', aid),
          where('studentId', '==', user.linkedEntityId),
          limit(15)
        ),
        (snap) => handlers.onContactRequests(snap.docs.map((d) => d.data() as ContactUpdateRequest)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'contactRequests')
      )
    );
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}

export async function fsWriteActivityLog(log: ActivityLog): Promise<void> {
  try {
    await setDoc(doc(db, 'activityLogs', log.id), prepareLog(log));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `activityLogs/${log.id}`);
  }
}

export async function fsSaveAttendanceBatch(
  records: AttendanceRecord[],
  newAlerts: AbsentAlert[],
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  records.forEach((rec) => {
    batch.set(
      doc(db, 'attendance', rec.id),
      stripUndefined({
        ...rec,
        remark: clampStr(rec.remark, 240),
        markedByName: clampStr(rec.markedByName, 100)!,
      })
    );
  });
  newAlerts.forEach((alt) => {
    batch.set(
      doc(db, 'absentAlerts', alt.id),
      stripUndefined({
        ...alt,
        parentName: clampStr(alt.parentName, 100),
        parentPhone: clampStr(alt.parentPhone, 32)!,
        messagePreview: clampStr(alt.messagePreview, 1000),
      })
    );
  });
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'attendance');
  }
}

export async function fsMarkAbsentAlertSent(
  alertId: string,
  language: AbsentAlert['language'],
  sentByName: string,
  sentAt: string,
  log: ActivityLog
): Promise<void> {
  try {
    await updateDoc(doc(db, 'absentAlerts', alertId), {
      status: 'sent',
      language,
      sentByName: clampStr(sentByName, 100)!,
      sentAt,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `absentAlerts/${alertId}`);
  }
  await fsWriteActivityLog(log);
}

export async function fsSaveAdHocAlert(alert: AbsentAlert, log: ActivityLog): Promise<void> {
  try {
    await setDoc(
      doc(db, 'absentAlerts', alert.id),
      stripUndefined({
        ...alert,
        messagePreview: clampStr(alert.messagePreview, 1000),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `absentAlerts/${alert.id}`);
  }
  await fsWriteActivityLog(log);
}

export async function fsSaveTeacherAttendance(
  record: TeacherAttendanceRecord,
  log: ActivityLog
): Promise<void> {
  try {
    await setDoc(
      doc(db, 'teacherAttendance', record.id),
      stripUndefined({
        ...record,
        remark: clampStr(record.remark, 240),
        markedByName: clampStr(record.markedByName, 100)!,
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `teacherAttendance/${record.id}`);
  }
  await fsWriteActivityLog(log);
}

export async function fsSubmitLeaveRequest(req: LeaveRequest, log: ActivityLog): Promise<void> {
  try {
    await setDoc(
      doc(db, 'leaveRequests', req.id),
      stripUndefined({
        ...req,
        reason: clampStr(req.reason, 400)!,
        parentContact: clampStr(req.parentContact, 32),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `leaveRequests/${req.id}`);
  }
  await fsWriteActivityLog(log);
}

export async function fsReviewLeaveRequest(
  requestId: string,
  decision: 'approved' | 'rejected',
  reviewedByName: string,
  reviewedAt: string,
  reviewNote: string | undefined,
  syncedAttendance: AttendanceRecord[],
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(
    doc(db, 'leaveRequests', requestId),
    stripUndefined({
      status: decision,
      reviewedByName: clampStr(reviewedByName, 100)!,
      reviewedAt,
      reviewNote: clampStr(reviewNote, 300),
    })
  );
  syncedAttendance.forEach((rec) => {
    batch.set(
      doc(db, 'attendance', rec.id),
      stripUndefined({
        ...rec,
        remark: clampStr(rec.remark, 240),
      })
    );
  });
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `leaveRequests/${requestId}`);
  }
}

export async function fsSubmitRegistrationRequest(req: RegistrationRequest): Promise<void> {
  const payload = stripUndefined({
    id: req.id,
    academyId: req.academyId,
    applicantUid: req.applicantUid,
    type: req.type,
    status: req.status,
    name: clampStr(req.name, 100)!,
    email: clampStr(req.email, 160)!,
    phone: clampStr(req.phone, 32)!,
    classId: req.classId,
    gender: req.gender,
    parentName: clampStr(req.parentName, 100),
    parentRelation: req.parentRelation,
    parentPhone: clampStr(req.parentPhone, 32),
    qualification: clampStr(req.qualification, 120),
    requestedSubjectNames: clampStr(req.requestedSubjectNames, 160),
    requestedClassIds: req.requestedClassIds?.slice(0, 10),
    createdAt: req.createdAt,
  });
  try {
    await setDoc(doc(db, 'registrationRequests', req.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `registrationRequests/${req.id}`);
  }
}

export async function fsAdminAddStudent(
  student: Student,
  grantedByUid: string,
  log: ActivityLog
): Promise<void> {
  const grantId = computeEmailGrantId(student.email);
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'students', student.id),
    stripUndefined({
      ...student,
      name: clampStr(student.name, 100)!,
      email: clampStr(student.email, 160)!,
      parentName: clampStr(student.parentName, 100)!,
      parentPhone: clampStr(student.parentPhone, 32)!,
    })
  );
  batch.set(
    doc(db, 'emailGrants', grantId),
    stripUndefined({
      id: grantId,
      academyId: student.academyId,
      email: clampStr(student.email, 160)!,
      role: 'student',
      linkedEntityId: student.id,
      grantedByUid,
      createdAt: new Date().toISOString(),
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `students/${student.id}`);
  }
}

export async function fsAdminAddTeacher(
  teacher: Teacher,
  grantedByUid: string,
  log: ActivityLog
): Promise<void> {
  const grantId = computeEmailGrantId(teacher.email);
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'teachers', teacher.id),
    stripUndefined({
      ...teacher,
      name: clampStr(teacher.name, 100)!,
      email: clampStr(teacher.email, 160)!,
      phone: clampStr(teacher.phone, 32)!,
      qualification: clampStr(teacher.qualification, 120)!,
    })
  );
  batch.set(
    doc(db, 'emailGrants', grantId),
    stripUndefined({
      id: grantId,
      academyId: teacher.academyId,
      email: clampStr(teacher.email, 160)!,
      role: 'teacher',
      linkedEntityId: teacher.id,
      grantedByUid,
      createdAt: new Date().toISOString(),
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `teachers/${teacher.id}`);
  }
}

export async function fsReviewRegistrationRequest(params: {
  request: RegistrationRequest;
  decision: 'approved' | 'rejected';
  reviewedByName: string;
  reviewedAt: string;
  reviewNote?: string;
  grantedByUid: string;
  createdStudent?: Student;
  createdTeacher?: Teacher;
  log: ActivityLog;
}): Promise<void> {
  const {
    request,
    decision,
    reviewedByName,
    reviewedAt,
    reviewNote,
    grantedByUid,
    createdStudent,
    createdTeacher,
    log,
  } = params;

  const batch = writeBatch(db);
  batch.update(
    doc(db, 'registrationRequests', request.id),
    stripUndefined({
      status: decision,
      reviewedByName: clampStr(reviewedByName, 100)!,
      reviewedAt,
      reviewNote: clampStr(reviewNote, 300),
    })
  );

  if (decision === 'approved' && createdStudent) {
    batch.set(doc(db, 'students', createdStudent.id), stripUndefined({ ...createdStudent }));
    if (request.applicantUid && request.applicantUid !== 'public_applicant') {
      batch.set(
        doc(db, 'roleClaims', request.applicantUid),
        stripUndefined({
          uid: request.applicantUid,
          academyId: request.academyId,
          role: 'student',
          linkedEntityId: createdStudent.id,
          grantedByUid,
          createdAt: reviewedAt,
        })
      );
    }
    const grantId = computeEmailGrantId(createdStudent.email);
    batch.set(
      doc(db, 'emailGrants', grantId),
      stripUndefined({
        id: grantId,
        academyId: request.academyId,
        email: createdStudent.email,
        role: 'student',
        linkedEntityId: createdStudent.id,
        grantedByUid,
        createdAt: reviewedAt,
      })
    );
  }

  if (decision === 'approved' && createdTeacher) {
    batch.set(doc(db, 'teachers', createdTeacher.id), stripUndefined({ ...createdTeacher }));
    if (request.applicantUid && request.applicantUid !== 'public_applicant') {
      batch.set(
        doc(db, 'roleClaims', request.applicantUid),
        stripUndefined({
          uid: request.applicantUid,
          academyId: request.academyId,
          role: 'teacher',
          linkedEntityId: createdTeacher.id,
          grantedByUid,
          createdAt: reviewedAt,
        })
      );
    }
    const grantId = computeEmailGrantId(createdTeacher.email);
    batch.set(
      doc(db, 'emailGrants', grantId),
      stripUndefined({
        id: grantId,
        academyId: request.academyId,
        email: createdTeacher.email,
        role: 'teacher',
        linkedEntityId: createdTeacher.id,
        grantedByUid,
        createdAt: reviewedAt,
      })
    );
  }

  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `registrationRequests/${request.id}`);
  }
}

export async function fsToggleStudentStatus(
  studentId: string,
  status: 'active' | 'inactive',
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'students', studentId), { status });
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `students/${studentId}`);
  }
}

export async function fsToggleTeacherStatus(
  teacherId: string,
  status: 'active' | 'inactive',
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'teachers', teacherId), { status });
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `teachers/${teacherId}`);
  }
}

export async function fsUpdateTeacherAssignments(
  teacherId: string,
  classIds: string[],
  subjectIds: string[],
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'teachers', teacherId), {
    classIds: classIds.slice(0, 20),
    subjectIds: subjectIds.slice(0, 20),
  });
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `teachers/${teacherId}`);
  }
}

/* ─────────────────── Phase 2–4 Writers ─────────────────── */

export async function fsSaveClass(cls: AcademyClass, log: ActivityLog): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'classes', cls.id),
    stripUndefined({
      ...cls,
      name: clampStr(cls.name, 80)!,
      section: clampStr(cls.section, 40)!,
      room: clampStr(cls.room, 40),
      shift: clampStr(cls.shift, 40),
      timing: clampStr(cls.timing, 60),
      subjectIds: cls.subjectIds.slice(0, 20),
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `classes/${cls.id}`);
  }
}

export async function fsSaveSubject(sub: Subject, log: ActivityLog): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'subjects', sub.id),
    stripUndefined({
      ...sub,
      name: clampStr(sub.name, 80)!,
      code: clampStr(sub.code, 16)!,
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `subjects/${sub.id}`);
  }
}

export async function fsSaveTimetableSlot(slot: TimetableSlot, log: ActivityLog): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'timetable', slot.id),
    stripUndefined({
      ...slot,
      startTime: clampStr(slot.startTime, 16)!,
      endTime: clampStr(slot.endTime, 16)!,
      room: clampStr(slot.room, 40),
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `timetable/${slot.id}`);
  }
}

export async function fsDeleteTimetableSlot(slotId: string, log: ActivityLog): Promise<void> {
  try {
    await deleteDoc(doc(db, 'timetable', slotId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `timetable/${slotId}`);
  }
  await fsWriteActivityLog(log);
}

export async function fsSaveFeeStructure(rule: FeeStructureRule, log: ActivityLog): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'feeStructures', rule.id), stripUndefined({ ...rule }));
  batch.update(doc(db, 'classes', rule.classId), { monthlyFeePKR: rule.monthlyFeePKR });
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `feeStructures/${rule.id}`);
  }
}

export async function fsUpdateStudentFeeOverride(
  studentId: string,
  monthlyFeePKR: number,
  discountPKR: number,
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'students', studentId), { monthlyFeePKR, discountPKR });
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `students/${studentId}`);
  }
}

export async function fsBatchGenerateInvoices(
  invoices: InvoiceItem[],
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  invoices.forEach((inv) => {
    batch.set(
      doc(db, 'invoices', inv.id),
      stripUndefined({
        ...inv,
        invoiceNo: clampStr(inv.invoiceNo, 40)!,
        title: clampStr(inv.title, 120),
      })
    );
  });
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'invoices');
  }
}

export async function fsRecordPayment(
  payment: PaymentRecord,
  updatedInvoice: InvoiceItem,
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'payments', payment.id),
    stripUndefined({
      ...payment,
      receiptNo: clampStr(payment.receiptNo, 40)!,
      referenceNo: clampStr(payment.referenceNo, 80),
      receivedByName: clampStr(payment.receivedByName, 100)!,
      note: clampStr(payment.note, 240),
    })
  );
  batch.set(doc(db, 'invoices', updatedInvoice.id), stripUndefined({ ...updatedInvoice }));
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `payments/${payment.id}`);
  }
}

export async function fsSaveFeeReminders(
  reminders: FeeReminderRecord[],
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  reminders.forEach((r) => {
    batch.set(
      doc(db, 'feeReminders', r.id),
      stripUndefined({
        ...r,
        parentPhone: clampStr(r.parentPhone, 32)!,
        messagePreview: clampStr(r.messagePreview, 1000)!,
        sentByName: clampStr(r.sentByName, 100)!,
      })
    );
  });
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'feeReminders');
  }
}

export async function fsSaveExpense(exp: ExpenseRecord, log: ActivityLog): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'expenses', exp.id),
    stripUndefined({
      ...exp,
      title: clampStr(exp.title, 140)!,
      paidTo: clampStr(exp.paidTo, 100)!,
      recordedByName: clampStr(exp.recordedByName, 100)!,
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `expenses/${exp.id}`);
  }
}

export async function fsSaveSalarySlip(slip: SalarySlipRecord, log: ActivityLog): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'salarySlips', slip.id),
    stripUndefined({
      ...slip,
      note: clampStr(slip.note, 240),
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `salarySlips/${slip.id}`);
  }
}

export async function fsIssueCertificate(cert: CertificateItem, log: ActivityLog): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'certificates', cert.id),
    stripUndefined({
      ...cert,
      title: clampStr(cert.title, 140)!,
      remarks: clampStr(cert.remarks, 320),
      signatureName: clampStr(cert.signatureName, 100),
      signatureTitle: clampStr(cert.signatureTitle, 100),
      studentName: clampStr(cert.studentName, 100),
      rollNo: clampStr(cert.rollNo, 32),
      className: clampStr(cert.className, 80),
      academyName: clampStr(cert.academyName, 120),
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `certificates/${cert.id}`);
  }
}

export async function fsCreateTest(test: TestItem, log: ActivityLog): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'tests', test.id),
    stripUndefined({
      ...test,
      title: clampStr(test.title, 120)!,
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `tests/${test.id}`);
  }
}

export async function fsSaveTestResultsBatch(
  results: TestResultItem[],
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  results.forEach((res) => {
    batch.set(
      doc(db, 'testResults', res.id),
      stripUndefined({
        ...res,
        remarks: clampStr(res.remarks, 240),
        enteredByName: clampStr(res.enteredByName, 100)!,
      })
    );
  });
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'testResults');
  }
}

export async function fsSaveHomework(hw: HomeworkItem, log: ActivityLog): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'homework', hw.id),
    stripUndefined({
      ...hw,
      title: clampStr(hw.title, 140)!,
      instructions: clampStr(hw.instructions, 1000)!,
      attachmentName: clampStr(hw.attachmentName, 160),
      attachmentUrl: clampStr(hw.attachmentUrl, 400),
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `homework/${hw.id}`);
  }
}

export async function fsSaveHomeworkSubmission(
  sub: HomeworkSubmission,
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'submissions', sub.id),
    stripUndefined({
      ...sub,
      note: clampStr(sub.note, 600)!,
      attachmentName: clampStr(sub.attachmentName, 160),
      attachmentUrl: clampStr(sub.attachmentUrl, 400),
      teacherFeedback: clampStr(sub.teacherFeedback, 400),
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `submissions/${sub.id}`);
  }
}

export async function fsSaveStudyMaterial(
  mat: StudyMaterial,
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'materials', mat.id),
    stripUndefined({
      ...mat,
      title: clampStr(mat.title, 140)!,
      description: clampStr(mat.description, 400)!,
      fileName: clampStr(mat.fileName, 160)!,
      fileUrl: clampStr(mat.fileUrl, 400)!,
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `materials/${mat.id}`);
  }
}

export async function fsSaveNotice(notice: NoticeItem, log: ActivityLog): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'notices', notice.id),
    stripUndefined({
      ...notice,
      title: clampStr(notice.title, 140)!,
      body: clampStr(notice.body, 1500)!,
      authorName: clampStr(notice.authorName, 100)!,
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notices/${notice.id}`);
  }
}

export async function fsDeleteNotice(noticeId: string, log: ActivityLog): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notices', noticeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `notices/${noticeId}`);
  }
  await fsWriteActivityLog(log);
}

export async function fsAwardStudentPoints(
  entry: StudentPointEntry,
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'pointsLedger', entry.id),
    stripUndefined({
      ...entry,
      studentName: clampStr(entry.studentName, 100),
      rollNo: clampStr(entry.rollNo, 32),
      badgeTitle: clampStr(entry.badgeTitle, 80),
      reason: clampStr(entry.reason, 240)!,
      awardedByName: clampStr(entry.awardedByName, 100)!,
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `pointsLedger/${entry.id}`);
  }
}

export async function fsGrantStaffRole(params: {
  academyId: string;
  email: string;
  role: 'principal' | 'accountant';
  grantedByUid: string;
  log: ActivityLog;
}): Promise<void> {
  const grantId = computeEmailGrantId(params.email);
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'emailGrants', grantId),
    stripUndefined({
      id: grantId,
      academyId: params.academyId,
      email: clampStr(params.email.toLowerCase(), 160)!,
      role: params.role,
      grantedByUid: params.grantedByUid,
      createdAt: new Date().toISOString(),
    })
  );
  batch.set(doc(db, 'activityLogs', params.log.id), prepareLog(params.log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `emailGrants/${grantId}`);
  }
}

export async function fsUpdateUserRoleOrStatus(
  userId: string,
  updates: { role?: AppUser['role']; active?: boolean; title?: string },
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', userId), stripUndefined({ ...updates }));
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function fsUpdateAcademySettings(
  academyId: string,
  updates: Partial<Academy>,
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(
    doc(db, 'academies', academyId),
    stripUndefined({
      name: clampStr(updates.name, 120),
      urduName: clampStr(updates.urduName, 160),
      city: clampStr(updates.city, 64),
      address: clampStr(updates.address, 240),
      phone: clampStr(updates.phone, 32),
      whatsapp: clampStr(updates.whatsapp, 32),
      email: clampStr(updates.email, 160),
      session: clampStr(updates.session, 32),
      minAttendancePct: updates.minAttendancePct,
      logoInitials: clampStr(updates.logoInitials, 6),
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `academies/${academyId}`);
  }
}

export async function fsSubmitContactUpdateRequest(
  req: ContactUpdateRequest,
  log: ActivityLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'contactRequests', req.id),
    stripUndefined({
      ...req,
      studentName: clampStr(req.studentName, 100)!,
      rollNo: clampStr(req.rollNo, 32)!,
      currentPhone: clampStr(req.currentPhone, 32)!,
      requestedPhone: clampStr(req.requestedPhone, 32)!,
      requestedParentName: clampStr(req.requestedParentName, 100),
      reason: clampStr(req.reason, 300)!,
    })
  );
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `contactRequests/${req.id}`);
  }
}

export async function fsReviewContactUpdateRequest(params: {
  request: ContactUpdateRequest;
  decision: 'approved' | 'rejected';
  reviewedByName: string;
  reviewedAt: string;
  log: ActivityLog;
}): Promise<void> {
  const { request, decision, reviewedByName, reviewedAt, log } = params;
  const batch = writeBatch(db);
  batch.update(doc(db, 'contactRequests', request.id), {
    status: decision,
    reviewedAt,
    reviewedByName: clampStr(reviewedByName, 100)!,
  });
  if (decision === 'approved') {
    batch.update(
      doc(db, 'students', request.studentId),
      stripUndefined({
        parentPhone: request.requestedPhone,
        parentName: request.requestedParentName || undefined,
      })
    );
  }
  batch.set(doc(db, 'activityLogs', log.id), prepareLog(log));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `contactRequests/${request.id}`);
  }
}

export async function fsVerifyCertificateCode(code: string): Promise<CertificateItem | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  try {
    const q = query(
      collection(db, 'certificates'),
      where('verified', '==', true),
      where('qrCode', '==', normalized),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs[0].data() as CertificateItem;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'certificates');
  }
}

/**
 * Explicit user-triggered seed of starter documents into Firestore so a freshly provisioned cloud academy works right away.
 */
export async function fsSeedSampleAcademy(academyId: string, ownerUid: string, ownerName: string): Promise<void> {
  const batch = writeBatch(db);
  const today = getTodayISO();

  const subjects: Subject[] = [
    { id: 'sub_phy', academyId, name: 'Physics', code: 'PHY' },
    { id: 'sub_math', academyId, name: 'Mathematics', code: 'MTH' },
  ];
  subjects.forEach((s) => batch.set(doc(db, 'subjects', s.id), s));

  const classes: AcademyClass[] = [
    {
      id: 'cls_9_sci',
      academyId,
      name: 'Matric Part 1 (9th Science)',
      section: 'Morning Alpha',
      room: 'Room 104',
      shift: 'Morning',
      timing: '08:00 AM – 01:00 PM',
      inchargeTeacherId: 'tch_usman',
      subjectIds: ['sub_phy', 'sub_math'],
      monthlyFeePKR: 6500,
    },
    {
      id: 'cls_10_sci',
      academyId,
      name: 'Matric Part 2 (10th Science)',
      section: 'Morning Alpha',
      room: 'Room 106',
      shift: 'Morning',
      timing: '08:00 AM – 01:00 PM',
      inchargeTeacherId: 'tch_usman',
      subjectIds: ['sub_phy', 'sub_math'],
      monthlyFeePKR: 7000,
    },
  ];
  classes.forEach((c) => batch.set(doc(db, 'classes', c.id), c));

  const teacher: Teacher = {
    id: 'tch_usman',
    academyId,
    userId: 'usr_tch_usman',
    employeeCode: 'TCH-01',
    name: 'Prof. Usman Tariq',
    email: 'usman@beaconscholars.pk',
    phone: '+92 321 4455101',
    qualification: 'M.Phil Physics (PU)',
    subjectIds: ['sub_phy', 'sub_math'],
    classIds: ['cls_9_sci', 'cls_10_sci'],
    monthlySalaryPKR: 65000,
    joiningDate: today,
    status: 'active',
    avatarInitials: 'UT',
    accentTone: 'bg-cyan-500/15 text-cyan-300',
  };
  batch.set(doc(db, 'teachers', teacher.id), teacher);

  const students: Student[] = [
    {
      id: 'stu_01',
      academyId,
      userId: 'usr_stu_01',
      rollNo: '9S-01',
      name: 'Ahmed Ali Raza',
      email: 'ahmed.ali@student.beaconscholars.pk',
      classId: 'cls_9_sci',
      gender: 'male',
      parentName: 'Muhammad Ali Raza',
      parentRelation: 'Father',
      parentPhone: '+92 300 4112233',
      admissionDate: today,
      monthlyFeePKR: 6500,
      discountPKR: 0,
      status: 'active',
      avatarInitials: 'AA',
      avatarTone: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    },
    {
      id: 'stu_02',
      academyId,
      userId: 'usr_stu_02',
      rollNo: '9S-02',
      name: 'Ayesha Siddiqa',
      email: 'ayesha.s@student.beaconscholars.pk',
      classId: 'cls_9_sci',
      gender: 'female',
      parentName: 'Tariq Mehmood',
      parentRelation: 'Father',
      parentPhone: '+92 333 4889911',
      admissionDate: today,
      monthlyFeePKR: 6500,
      discountPKR: 500,
      status: 'active',
      avatarInitials: 'AS',
      avatarTone: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    },
  ];
  students.forEach((st) => batch.set(doc(db, 'students', st.id), st));

  const cert: CertificateItem = {
    id: 'cert_01',
    academyId,
    studentId: 'stu_02',
    qrCode: 'BSA-2026-ATT-002',
    category: 'attendance',
    title: '100% Punctuality & Regular Attendance Award',
    signatureName: 'Tariq Mehmood',
    signatureTitle: 'Principal',
    issuedAt: today,
    verified: true,
    studentName: 'Ayesha Siddiqa',
    rollNo: '9S-02',
    className: 'Matric Part 1 (9th Science) (Morning Alpha)',
    academyName: 'Beacon Scholars Academy',
  };
  batch.set(doc(db, 'certificates', cert.id), cert);

  const log: ActivityLog = {
    id: `log_seed_${Date.now()}`,
    academyId,
    actorUserId: ownerUid,
    actorName: ownerName,
    actorRole: 'owner',
    action: 'Initialized starter classes, subjects, teacher & students in Firestore',
    module: 'system',
    targetLabel: academyId,
    timestamp: new Date().toISOString(),
  };
  batch.set(doc(db, 'activityLogs', log.id), log);

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'academies');
  }
}
