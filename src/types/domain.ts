export type UserRole = 'owner' | 'principal' | 'accountant' | 'teacher' | 'student';

export type PortalType = 'admin' | 'teacher' | 'student';

export type AttendanceStatus = 'present' | 'absent' | 'leave' | 'late';

export type LeaveStatus = 'pending' | 'approved' | 'rejected';

export type AlertLanguage = 'english' | 'roman_urdu' | 'urdu';

export interface Academy {
  id: string;
  name: string;
  urduName: string;
  city: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  currency: 'PKR';
  session: string;
  minAttendancePct: number;
  logoInitials: string;
  ownerUid?: string;
  createdAt: string;
}

export interface AppUser {
  id: string;
  academyId: string;
  name: string;
  email: string;
  passwordHash: string; // Demo credential check; replaced by Firebase Auth in production
  role: UserRole;
  phone: string;
  avatarInitials: string;
  title?: string;
  linkedEntityId?: string; // teacherId or studentId
  active: boolean;
}

export interface AcademyClass {
  id: string;
  academyId: string;
  name: string;
  section: string;
  room: string;
  shift: string;
  timing: string;
  inchargeTeacherId: string;
  subjectIds: string[];
  monthlyFeePKR: number;
}

export interface Subject {
  id: string;
  academyId: string;
  name: string;
  code: string;
}

export interface TimetableSlot {
  id: string;
  academyId: string;
  classId: string;
  subjectId: string;
  teacherId: string;
  dayOfWeek: number; // 0=Sun ... 6=Sat
  startTime: string;
  endTime: string;
  room: string;
}

export interface Teacher {
  id: string;
  academyId: string;
  userId: string;
  employeeCode: string;
  name: string;
  email: string;
  phone: string;
  qualification: string;
  subjectIds: string[];
  classIds: string[];
  monthlySalaryPKR: number;
  joiningDate: string;
  status: 'active' | 'inactive';
  avatarInitials: string;
  accentTone: string;
}

export interface Student {
  id: string;
  academyId: string;
  userId: string;
  rollNo: string;
  name: string;
  email: string;
  classId: string;
  gender: 'male' | 'female';
  parentName: string;
  parentRelation: 'Father' | 'Mother' | 'Guardian';
  parentPhone: string;
  admissionDate: string;
  monthlyFeePKR: number;
  discountPKR: number;
  status: 'active' | 'inactive';
  avatarInitials: string;
  avatarTone: string;
}

export interface AttendanceRecord {
  id: string; // `${academyId}_${date}_${studentId}`
  academyId: string;
  date: string; // YYYY-MM-DD
  classId: string;
  studentId: string;
  status: AttendanceStatus;
  remark?: string;
  markedByUserId: string;
  markedByName: string;
  markedAt: string;
  updatedAt: string;
  overriddenByAdmin?: boolean;
}

export interface TeacherAttendanceRecord {
  id: string; // `${academyId}_${date}_${teacherId}`
  academyId: string;
  date: string; // YYYY-MM-DD
  teacherId: string;
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  remark?: string;
  markedByName: string;
  updatedAt: string;
}

export interface LeaveRequest {
  id: string;
  academyId: string;
  studentId: string;
  classId: string;
  fromDate: string; // YYYY-MM-DD
  toDate: string; // YYYY-MM-DD
  reason: string;
  parentContact: string;
  status: LeaveStatus;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface AbsentAlert {
  id: string;
  academyId: string;
  date: string;
  studentId: string;
  classId: string;
  parentName: string;
  parentPhone: string;
  channel: 'whatsapp' | 'in_app';
  language: AlertLanguage;
  messagePreview: string;
  status: 'queued' | 'sent';
  sentByName?: string;
  createdAt: string;
  sentAt?: string;
}

export interface RegistrationRequest {
  id: string;
  academyId: string;
  applicantUid?: string;
  type: 'student' | 'teacher';
  status: 'pending' | 'approved' | 'rejected';
  name: string;
  email: string;
  phone: string;
  passwordHash?: string;
  // Student admission fields
  classId?: string;
  gender?: 'male' | 'female';
  parentName?: string;
  parentRelation?: 'Father' | 'Mother' | 'Guardian';
  parentPhone?: string;
  // Teacher application fields
  qualification?: string;
  requestedSubjectNames?: string;
  requestedClassIds?: string[];
  // Review metadata
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  academyId: string;
  actorUserId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  module:
    | 'attendance'
    | 'leave'
    | 'auth'
    | 'alert'
    | 'admissions'
    | 'faculty'
    | 'fees'
    | 'results'
    | 'homework'
    | 'certificates'
    | 'notices'
    | 'settings'
    | 'system';
  targetLabel: string;
  timestamp: string;
}

export type TestType = 'daily' | 'weekly' | 'monthly' | 'final';

export interface TestItem {
  id: string;
  academyId: string;
  classId: string;
  subjectId: string;
  teacherId?: string;
  type: TestType;
  title: string;
  date: string;
  totalMarks: number;
}

export interface TestResultItem {
  id: string; // `${testId}_${studentId}`
  academyId: string;
  testId: string;
  classId: string;
  subjectId: string;
  studentId: string;
  obtainedMarks: number;
  totalMarks: number;
  percentage: number;
  grade: string;
  remarks?: string;
  enteredByName: string;
  updatedAt: string;
}

export interface FeeStructureRule {
  id: string;
  academyId: string;
  classId: string;
  monthlyFeePKR: number;
  admissionFeePKR: number;
  siblingDiscountPct: number;
  meritScholarshipPct: number;
  dueDayOfMonth: number;
  lateFinePKR: number;
}

export type PaymentMethod = 'cash' | 'jazzcash' | 'easypaisa' | 'bank';

export interface InvoiceItem {
  id: string;
  academyId: string;
  invoiceNo: string;
  studentId: string;
  month: string; // YYYY-MM
  title?: string;
  tuitionPKR?: number;
  admissionFeePKR?: number;
  discountPKR?: number;
  amountPKR: number;
  paidPKR: number;
  dueDate: string;
  status: 'unpaid' | 'paid' | 'partial';
}

export interface PaymentRecord {
  id: string;
  academyId: string;
  receiptNo: string;
  invoiceId: string;
  studentId: string;
  amountPKR: number;
  method: PaymentMethod;
  referenceNo?: string;
  receivedByName: string;
  paidAt: string;
  note?: string;
}

export interface FeeReminderRecord {
  id: string;
  academyId: string;
  invoiceId: string;
  studentId: string;
  parentPhone: string;
  timing: 'before_due' | 'overdue';
  language: AlertLanguage;
  channel: 'whatsapp' | 'in_app';
  messagePreview: string;
  status: 'sent';
  sentByName: string;
  sentAt: string;
}

export interface ExpenseRecord {
  id: string;
  academyId: string;
  category: 'salary' | 'rent' | 'utilities' | 'printing' | 'maintenance' | 'other';
  title: string;
  amountPKR: number;
  month: string; // YYYY-MM
  date: string; // YYYY-MM-DD
  paidTo: string;
  method: PaymentMethod;
  recordedByName: string;
  createdAt: string;
}

export interface SalarySlipRecord {
  id: string; // `${academyId}_${month}_${teacherId}`
  academyId: string;
  teacherId: string;
  month: string; // YYYY-MM
  baseSalaryPKR: number;
  bonusPKR: number;
  deductionPKR: number;
  netPayPKR: number;
  status: 'paid' | 'pending';
  method: PaymentMethod;
  paidAt?: string;
  note?: string;
}

export type CertificateCategory = 'completion' | 'achievement' | 'attendance';

export interface CertificateItem {
  id: string;
  academyId: string;
  studentId: string;
  qrCode: string;
  category?: CertificateCategory;
  title: string;
  remarks?: string;
  signatureName?: string;
  signatureTitle?: string;
  issuedAt: string;
  verified: boolean;
  studentName?: string;
  rollNo?: string;
  className?: string;
  academyName?: string;
}

export interface HomeworkItem {
  id: string;
  academyId: string;
  classId: string;
  subjectId: string;
  teacherId: string;
  teacherName: string;
  title: string;
  instructions: string;
  dueDate: string; // YYYY-MM-DD
  attachmentName?: string;
  attachmentUrl?: string;
  createdAt: string;
}

export interface HomeworkSubmission {
  id: string; // `${homeworkId}_${studentId}`
  academyId: string;
  homeworkId: string;
  studentId: string;
  classId: string;
  note: string;
  attachmentName?: string;
  attachmentUrl?: string;
  status: 'submitted' | 'checked' | 'revision';
  teacherFeedback?: string;
  submittedAt: string;
  checkedAt?: string;
}

export interface StudyMaterial {
  id: string;
  academyId: string;
  classId: string;
  subjectId: string;
  teacherId: string;
  teacherName: string;
  title: string;
  description: string;
  fileType: 'PDF' | 'Slides' | 'Past Paper' | 'Link';
  fileName: string;
  fileUrl: string;
  uploadedAt: string;
}

export interface NoticeItem {
  id: string;
  academyId: string;
  title: string;
  body: string;
  audience: 'all' | 'teachers' | 'class' | 'student';
  classId?: string;
  studentId?: string;
  pinned?: boolean;
  authorUserId: string;
  authorName: string;
  authorRole: UserRole;
  createdAt: string;
}

export interface StudentPointEntry {
  id: string;
  academyId: string;
  studentId: string;
  classId: string;
  studentName?: string;
  rollNo?: string;
  points: number;
  badgeTitle?: string;
  reason: string;
  awardedByName: string;
  awardedAt: string;
}

export interface ContactUpdateRequest {
  id: string;
  academyId: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  currentPhone: string;
  requestedPhone: string;
  requestedParentName?: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  reviewedAt?: string;
  reviewedByName?: string;
}

export interface DatabaseState {
  version: number;
  academies: Academy[];
  users: AppUser[];
  subjects: Subject[];
  classes: AcademyClass[];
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
