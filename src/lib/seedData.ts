import type {
  AbsentAlert,
  Academy,
  AcademyClass,
  ActivityLog,
  AppUser,
  AttendanceRecord,
  AttendanceStatus,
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
import { addDaysISO, getTodayISO, isSundayISO } from './dateUtils';
import { buildAbsentMessage } from './whatsapp';

export const SEED_VERSION = 3;

// Deterministic PRNG so demo data is consistent and realistic across reloads
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const AVATAR_TONES = [
  'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  'bg-violet-500/15 text-violet-300 border-violet-500/30',
  'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'bg-rose-500/15 text-rose-300 border-rose-500/30',
  'bg-sky-500/15 text-sky-300 border-sky-500/30',
];

function getInitials(name: string): string {
  const cleaned = name.replace(/^(Prof\.|Dr\.|Ms\.|Sir|Mr\.)\s+/i, '').trim();
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function createSeedDatabase(): DatabaseState {
  const today = getTodayISO();
  const currentMonth = today.slice(0, 7);
  const rand = seededRandom(20261206);

  const academies: Academy[] = [
    {
      id: 'acad_beacon_lhr',
      name: 'Beacon Scholars Academy',
      urduName: 'بیکن سکالرز اکیڈمی',
      city: 'Lahore',
      address: '42-B Main Boulevard, Gulberg III, Lahore, Pakistan',
      phone: '+92 42 35761204',
      whatsapp: '+92 300 4128901',
      email: 'info@beaconscholars.pk',
      currency: 'PKR',
      session: '2026–2027',
      minAttendancePct: 75,
      logoInitials: 'BS',
      createdAt: '2026-03-01T08:00:00.000Z',
    },
    {
      id: 'acad_crescent_isb',
      name: 'Crescent Science Academy',
      urduName: 'کریسنٹ سائنس اکیڈمی',
      city: 'Islamabad',
      address: 'Plot 14, Al-Babar Plaza, F-8 Markaz, Islamabad, Pakistan',
      phone: '+92 51 2258910',
      whatsapp: '+92 333 5190822',
      email: 'office@crescentscience.pk',
      currency: 'PKR',
      session: '2026–2027',
      minAttendancePct: 75,
      logoInitials: 'CS',
      createdAt: '2026-04-12T08:00:00.000Z',
    },
  ];

  const subjects: Subject[] = [
    { id: 'sub_phy', academyId: 'acad_beacon_lhr', name: 'Physics', code: 'PHY' },
    { id: 'sub_math', academyId: 'acad_beacon_lhr', name: 'Mathematics', code: 'MTH' },
    { id: 'sub_chem', academyId: 'acad_beacon_lhr', name: 'Chemistry', code: 'CHM' },
    { id: 'sub_bio', academyId: 'acad_beacon_lhr', name: 'Biology', code: 'BIO' },
    { id: 'sub_cs', academyId: 'acad_beacon_lhr', name: 'Computer Science', code: 'CSC' },
    { id: 'sub_eng', academyId: 'acad_beacon_lhr', name: 'English', code: 'ENG' },
    // Secondary isolated academy
    { id: 'sub_isb_phy', academyId: 'acad_crescent_isb', name: 'Physics', code: 'PHY' },
  ];

  const classes: AcademyClass[] = [
    {
      id: 'cls_9_sci',
      academyId: 'acad_beacon_lhr',
      name: '9th Science',
      section: 'A',
      room: 'Room 101',
      shift: 'Afternoon',
      timing: '3:00 PM – 6:30 PM',
      inchargeTeacherId: 'tch_usman',
      subjectIds: ['sub_phy', 'sub_math', 'sub_chem', 'sub_eng'],
      monthlyFeePKR: 6500,
    },
    {
      id: 'cls_10_sci',
      academyId: 'acad_beacon_lhr',
      name: '10th Science',
      section: 'A',
      room: 'Room 102',
      shift: 'Afternoon',
      timing: '3:00 PM – 6:30 PM',
      inchargeTeacherId: 'tch_ayesha',
      subjectIds: ['sub_phy', 'sub_math', 'sub_chem', 'sub_bio', 'sub_cs'],
      monthlyFeePKR: 7000,
    },
    {
      id: 'cls_fsc_med',
      academyId: 'acad_beacon_lhr',
      name: 'FSc Pre-Medical',
      section: 'Part I',
      room: 'Hall 201',
      shift: 'Evening',
      timing: '4:00 PM – 7:45 PM',
      inchargeTeacherId: 'tch_ayesha',
      subjectIds: ['sub_bio', 'sub_chem', 'sub_phy', 'sub_eng'],
      monthlyFeePKR: 9500,
    },
    {
      id: 'cls_ics_1',
      academyId: 'acad_beacon_lhr',
      name: 'ICS Computer Science',
      section: 'Part I',
      room: 'CS Lab 02',
      shift: 'Evening',
      timing: '4:00 PM – 7:30 PM',
      inchargeTeacherId: 'tch_bilal',
      subjectIds: ['sub_cs', 'sub_math', 'sub_phy', 'sub_eng'],
      monthlyFeePKR: 8500,
    },
    // Isolated tenant class
    {
      id: 'cls_isb_10',
      academyId: 'acad_crescent_isb',
      name: '10th Matric',
      section: 'Blue',
      room: 'Room 3',
      shift: 'Evening',
      timing: '3:30 PM – 6:30 PM',
      inchargeTeacherId: 'tch_isb_1',
      subjectIds: ['sub_isb_phy'],
      monthlyFeePKR: 8000,
    },
  ];

  const teachers: Teacher[] = [
    {
      id: 'tch_usman',
      academyId: 'acad_beacon_lhr',
      userId: 'usr_tch_usman',
      employeeCode: 'TCH-01',
      name: 'Prof. Usman Raza',
      email: 'usman@beaconscholars.pk',
      phone: '+92 301 4482190',
      qualification: 'M.Phil Physics (PU Lahore)',
      subjectIds: ['sub_phy', 'sub_math'],
      classIds: ['cls_9_sci', 'cls_10_sci', 'cls_ics_1'],
      monthlySalaryPKR: 68000,
      joiningDate: '2024-08-15',
      status: 'active',
      avatarInitials: 'UR',
      accentTone: 'bg-cyan-500/15 text-cyan-300',
    },
    {
      id: 'tch_ayesha',
      academyId: 'acad_beacon_lhr',
      userId: 'usr_tch_ayesha',
      employeeCode: 'TCH-02',
      name: 'Ms. Ayesha Malik',
      email: 'ayesha@beaconscholars.pk',
      phone: '+92 321 9841205',
      qualification: 'M.Phil Chemistry (GCU Lahore)',
      subjectIds: ['sub_chem', 'sub_bio'],
      classIds: ['cls_9_sci', 'cls_10_sci', 'cls_fsc_med'],
      monthlySalaryPKR: 64000,
      joiningDate: '2025-01-10',
      status: 'active',
      avatarInitials: 'AM',
      accentTone: 'bg-teal-500/15 text-teal-300',
    },
    {
      id: 'tch_bilal',
      academyId: 'acad_beacon_lhr',
      userId: 'usr_tch_bilal',
      employeeCode: 'TCH-03',
      name: 'Sir Bilal Hussain',
      email: 'bilal@beaconscholars.pk',
      phone: '+92 334 6620194',
      qualification: 'BS Computer Science (FAST-NU)',
      subjectIds: ['sub_cs', 'sub_eng'],
      classIds: ['cls_10_sci', 'cls_fsc_med', 'cls_ics_1'],
      monthlySalaryPKR: 58000,
      joiningDate: '2025-09-01',
      status: 'active',
      avatarInitials: 'BH',
      accentTone: 'bg-sky-500/15 text-sky-300',
    },
    // Isolated tenant teacher
    {
      id: 'tch_isb_1',
      academyId: 'acad_crescent_isb',
      userId: 'usr_isb_tch',
      employeeCode: 'CSA-01',
      name: 'Sir Farhan Qureshi',
      email: 'farhan@crescentscience.pk',
      phone: '+92 333 9012345',
      qualification: 'MSc Physics (QAU)',
      subjectIds: ['sub_isb_phy'],
      classIds: ['cls_isb_10'],
      monthlySalaryPKR: 62000,
      joiningDate: '2025-03-01',
      status: 'active',
      avatarInitials: 'FQ',
      accentTone: 'bg-cyan-500/15 text-cyan-300',
    },
  ];

  // 20 realistic students for Beacon Scholars Academy (5 per class)
  const studentDefs: Array<{
    id: string;
    rollNo: string;
    name: string;
    email: string;
    classId: string;
    gender: 'male' | 'female';
    parentName: string;
    parentRelation: 'Father' | 'Mother' | 'Guardian';
    parentPhone: string;
    fee: number;
    discount: number;
    presentBias: number; // controls realistic monthly attendance %
  }> = [
    // 9th Science A (5)
    {
      id: 'stu_01',
      rollNo: '9A-01',
      name: 'Ahmed Ali Khan',
      email: 'ahmed.ali@student.beaconscholars.pk',
      classId: 'cls_9_sci',
      gender: 'male',
      parentName: 'Muhammad Tariq Khan',
      parentRelation: 'Father',
      parentPhone: '+92 300 4123401',
      fee: 6500,
      discount: 0,
      presentBias: 0.92,
    },
    {
      id: 'stu_02',
      rollNo: '9A-02',
      name: 'Fatima Noor',
      email: 'fatima.noor@student.beaconscholars.pk',
      classId: 'cls_9_sci',
      gender: 'female',
      parentName: 'Imran Ahmad Butt',
      parentRelation: 'Father',
      parentPhone: '+92 321 4892102',
      fee: 6500,
      discount: 1000,
      presentBias: 0.96,
    },
    {
      id: 'stu_03',
      rollNo: '9A-03',
      name: 'Hamza Tariq',
      email: 'hamza.tariq@student.beaconscholars.pk',
      classId: 'cls_9_sci',
      gender: 'male',
      parentName: 'Tariq Mehmood Bhatti',
      parentRelation: 'Father',
      parentPhone: '+92 333 4512303',
      fee: 6500,
      discount: 0,
      presentBias: 0.62, // low attendance (<75%)
    },
    {
      id: 'stu_04',
      rollNo: '9A-04',
      name: 'Hira Siddiqui',
      email: 'hira.siddiqui@student.beaconscholars.pk',
      classId: 'cls_9_sci',
      gender: 'female',
      parentName: 'Salman Siddiqui',
      parentRelation: 'Father',
      parentPhone: '+92 302 8821404',
      fee: 6500,
      discount: 500,
      presentBias: 0.88,
    },
    {
      id: 'stu_05',
      rollNo: '9A-05',
      name: 'Abdullah Sheikh',
      email: 'abdullah.sheikh@student.beaconscholars.pk',
      classId: 'cls_9_sci',
      gender: 'male',
      parentName: 'Zahid Mahmood Sheikh',
      parentRelation: 'Father',
      parentPhone: '+92 345 4092105',
      fee: 6500,
      discount: 0,
      presentBias: 0.85,
    },
    // 10th Science A (5)
    {
      id: 'stu_06',
      rollNo: '10A-01',
      name: 'Ayesha Kamran',
      email: 'ayesha.kamran@student.beaconscholars.pk',
      classId: 'cls_10_sci',
      gender: 'female',
      parentName: 'Kamran Rashid Chaudhry',
      parentRelation: 'Father',
      parentPhone: '+92 300 9482106',
      fee: 7000,
      discount: 1000,
      presentBias: 0.94,
    },
    {
      id: 'stu_07',
      rollNo: '10A-02',
      name: 'Zainab Iqbal',
      email: 'zainab.iqbal@student.beaconscholars.pk',
      classId: 'cls_10_sci',
      gender: 'female',
      parentName: 'Sadia Iqbal',
      parentRelation: 'Mother',
      parentPhone: '+92 322 4189207',
      fee: 7000,
      discount: 0,
      presentBias: 0.65, // low attendance (<75%)
    },
    {
      id: 'stu_08',
      rollNo: '10A-03',
      name: 'Hassan Raza Shah',
      email: 'hassan.raza@student.beaconscholars.pk',
      classId: 'cls_10_sci',
      gender: 'male',
      parentName: 'Syed Ali Raza Shah',
      parentRelation: 'Father',
      parentPhone: '+92 301 7741208',
      fee: 7000,
      discount: 0,
      presentBias: 0.89,
    },
    {
      id: 'stu_09',
      rollNo: '10A-04',
      name: 'Mahnoor Javed',
      email: 'mahnoor.javed@student.beaconscholars.pk',
      classId: 'cls_10_sci',
      gender: 'female',
      parentName: 'Javed Akhtar Gondal',
      parentRelation: 'Father',
      parentPhone: '+92 332 4590109',
      fee: 7000,
      discount: 0,
      presentBias: 0.84,
    },
    {
      id: 'stu_10',
      rollNo: '10A-05',
      name: 'Umar Farooq Cheema',
      email: 'umar.cheema@student.beaconscholars.pk',
      classId: 'cls_10_sci',
      gender: 'male',
      parentName: 'Farooq Ahmed Cheema',
      parentRelation: 'Father',
      parentPhone: '+92 300 4118910',
      fee: 7000,
      discount: 0,
      presentBias: 0.91,
    },
    // FSc Pre-Medical Part I (5)
    {
      id: 'stu_11',
      rollNo: 'FM1-01',
      name: 'Laiba Asif',
      email: 'laiba.asif@student.beaconscholars.pk',
      classId: 'cls_fsc_med',
      gender: 'female',
      parentName: 'Asif Mahmood Qadri',
      parentRelation: 'Father',
      parentPhone: '+92 321 4458911',
      fee: 9500,
      discount: 1500,
      presentBias: 0.95,
    },
    {
      id: 'stu_12',
      rollNo: 'FM1-02',
      name: 'Mahnoor Fatima',
      email: 'mahnoor.fatima@student.beaconscholars.pk',
      classId: 'cls_fsc_med',
      gender: 'female',
      parentName: 'Khalid Pervaiz',
      parentRelation: 'Father',
      parentPhone: '+92 331 4882112',
      fee: 9500,
      discount: 0,
      presentBias: 0.67, // low attendance (<75%)
    },
    {
      id: 'stu_13',
      rollNo: 'FM1-03',
      name: 'Danial Yousaf',
      email: 'danial.yousaf@student.beaconscholars.pk',
      classId: 'cls_fsc_med',
      gender: 'male',
      parentName: 'Dr. Yousaf Nawaz',
      parentRelation: 'Father',
      parentPhone: '+92 300 8451213',
      fee: 9500,
      discount: 0,
      presentBias: 0.87,
    },
    {
      id: 'stu_14',
      rollNo: 'FM1-04',
      name: 'Areeba Nadeem',
      email: 'areeba.nadeem@student.beaconscholars.pk',
      classId: 'cls_fsc_med',
      gender: 'female',
      parentName: 'Nadeem Abbas Bajwa',
      parentRelation: 'Father',
      parentPhone: '+92 323 4190814',
      fee: 9500,
      discount: 500,
      presentBias: 0.90,
    },
    {
      id: 'stu_15',
      rollNo: 'FM1-05',
      name: 'Eman Zahra',
      email: 'eman.zahra@student.beaconscholars.pk',
      classId: 'cls_fsc_med',
      gender: 'female',
      parentName: 'Rubina Kausar',
      parentRelation: 'Mother',
      parentPhone: '+92 304 5120815',
      fee: 9500,
      discount: 0,
      presentBias: 0.86,
    },
    // ICS Computer Science Part I (5)
    {
      id: 'stu_16',
      rollNo: 'ICS1-01',
      name: 'Talha Zubair',
      email: 'talha.zubair@student.beaconscholars.pk',
      classId: 'cls_ics_1',
      gender: 'male',
      parentName: 'Zubair Ahmad Virk',
      parentRelation: 'Father',
      parentPhone: '+92 300 4990116',
      fee: 8500,
      discount: 0,
      presentBias: 0.93,
    },
    {
      id: 'stu_17',
      rollNo: 'ICS1-02',
      name: 'Saadullah Khan',
      email: 'saadullah.khan@student.beaconscholars.pk',
      classId: 'cls_ics_1',
      gender: 'male',
      parentName: 'Niazullah Khan',
      parentRelation: 'Father',
      parentPhone: '+92 333 4109217',
      fee: 8500,
      discount: 0,
      presentBias: 0.64, // low attendance (<75%)
    },
    {
      id: 'stu_18',
      rollNo: 'ICS1-03',
      name: 'Iqra Shahid',
      email: 'iqra.shahid@student.beaconscholars.pk',
      classId: 'cls_ics_1',
      gender: 'female',
      parentName: 'Shahid Latif',
      parentRelation: 'Father',
      parentPhone: '+92 321 8890118',
      fee: 8500,
      discount: 1000,
      presentBias: 0.91,
    },
    {
      id: 'stu_19',
      rollNo: 'ICS1-04',
      name: 'Muaz Arshad',
      email: 'muaz.arshad@student.beaconscholars.pk',
      classId: 'cls_ics_1',
      gender: 'male',
      parentName: 'Arshad Mehmood',
      parentRelation: 'Father',
      parentPhone: '+92 305 4412319',
      fee: 8500,
      discount: 0,
      presentBias: 0.85,
    },
    {
      id: 'stu_20',
      rollNo: 'ICS1-05',
      name: 'Sanaullah Mirza',
      email: 'sanaullah.mirza@student.beaconscholars.pk',
      classId: 'cls_ics_1',
      gender: 'male',
      parentName: 'Waqar Baig Mirza',
      parentRelation: 'Guardian',
      parentPhone: '+92 345 8120920',
      fee: 8500,
      discount: 0,
      presentBias: 0.82,
    },
  ];

  const students: Student[] = [
    ...studentDefs.map((s, idx) => ({
      id: s.id,
      academyId: 'acad_beacon_lhr',
      userId: `usr_${s.id}`,
      rollNo: s.rollNo,
      name: s.name,
      email: s.email,
      classId: s.classId,
      gender: s.gender,
      parentName: s.parentName,
      parentRelation: s.parentRelation,
      parentPhone: s.parentPhone,
      admissionDate: '2026-04-01',
      monthlyFeePKR: s.fee,
      discountPKR: s.discount,
      status: 'active' as const,
      avatarInitials: getInitials(s.name),
      avatarTone: AVATAR_TONES[idx % AVATAR_TONES.length],
    })),
    // Secondary isolated academy students (must never appear in Beacon Scholars views!)
    {
      id: 'stu_isb_1',
      academyId: 'acad_crescent_isb',
      userId: 'usr_isb_stu_1',
      rollNo: 'ISB-01',
      name: 'Rehan Abbasi',
      email: 'rehan@student.crescentscience.pk',
      classId: 'cls_isb_10',
      gender: 'male',
      parentName: 'Naveed Abbasi',
      parentRelation: 'Father',
      parentPhone: '+92 333 5511201',
      admissionDate: '2026-04-15',
      monthlyFeePKR: 8000,
      discount: 0,
      discountPKR: 0,
      status: 'active',
      avatarInitials: 'RA',
      avatarTone: AVATAR_TONES[0],
    } as Student,
    {
      id: 'stu_isb_2',
      academyId: 'acad_crescent_isb',
      userId: 'usr_isb_stu_2',
      rollNo: 'ISB-02',
      name: 'Amna Kiyani',
      email: 'amna@student.crescentscience.pk',
      classId: 'cls_isb_10',
      gender: 'female',
      parentName: 'Sohail Kiyani',
      parentRelation: 'Father',
      parentPhone: '+92 300 5599202',
      admissionDate: '2026-04-15',
      monthlyFeePKR: 8000,
      discountPKR: 500,
      status: 'active',
      avatarInitials: 'AK',
      avatarTone: AVATAR_TONES[2],
    },
  ];

  const users: AppUser[] = [
    // Beacon Scholars Admin roles
    {
      id: 'usr_admin_owner',
      academyId: 'acad_beacon_lhr',
      name: 'Tariq Mahmood',
      email: 'owner@beaconscholars.pk',
      passwordHash: 'demo123',
      role: 'owner',
      phone: '+92 300 4128901',
      avatarInitials: 'TM',
      title: 'Founder & Director',
      active: true,
    },
    {
      id: 'usr_admin_principal',
      academyId: 'acad_beacon_lhr',
      name: 'Dr. Nadia Farooq',
      email: 'principal@beaconscholars.pk',
      passwordHash: 'demo123',
      role: 'principal',
      phone: '+92 321 4128902',
      avatarInitials: 'NF',
      title: 'Academic Principal',
      active: true,
    },
    {
      id: 'usr_admin_accountant',
      academyId: 'acad_beacon_lhr',
      name: 'Kamran Siddiqui',
      email: 'accounts@beaconscholars.pk',
      passwordHash: 'demo123',
      role: 'accountant',
      phone: '+92 333 4128903',
      avatarInitials: 'KS',
      title: 'Accounts Officer',
      active: true,
    },
    // Beacon Scholars Teachers
    ...teachers
      .filter((t) => t.academyId === 'acad_beacon_lhr')
      .map((t) => ({
        id: t.userId,
        academyId: t.academyId,
        name: t.name,
        email: t.email,
        passwordHash: 'demo123',
        role: 'teacher' as const,
        phone: t.phone,
        avatarInitials: t.avatarInitials,
        title: t.qualification,
        linkedEntityId: t.id,
        active: true,
      })),
    // Beacon Scholars Students
    ...students
      .filter((s) => s.academyId === 'acad_beacon_lhr')
      .map((s) => ({
        id: s.userId,
        academyId: s.academyId,
        name: s.name,
        email: s.email,
        passwordHash: 'demo123',
        role: 'student' as const,
        phone: s.parentPhone,
        avatarInitials: s.avatarInitials,
        title: `Roll #${s.rollNo}`,
        linkedEntityId: s.id,
        active: true,
      })),
    // Isolated Secondary Academy Owner & Student (for tenant-isolation verification)
    {
      id: 'usr_isb_owner',
      academyId: 'acad_crescent_isb',
      name: 'Salman Javed',
      email: 'owner@crescentscience.pk',
      passwordHash: 'demo123',
      role: 'owner',
      phone: '+92 333 5190822',
      avatarInitials: 'SJ',
      title: 'Campus Owner (Islamabad)',
      active: true,
    },
    {
      id: 'usr_isb_tch',
      academyId: 'acad_crescent_isb',
      name: 'Sir Farhan Qureshi',
      email: 'farhan@crescentscience.pk',
      passwordHash: 'demo123',
      role: 'teacher',
      phone: '+92 333 9012345',
      avatarInitials: 'FQ',
      title: 'Physics Faculty',
      linkedEntityId: 'tch_isb_1',
      active: true,
    },
    {
      id: 'usr_isb_stu_1',
      academyId: 'acad_crescent_isb',
      name: 'Rehan Abbasi',
      email: 'rehan@student.crescentscience.pk',
      passwordHash: 'demo123',
      role: 'student',
      phone: '+92 333 5511201',
      avatarInitials: 'RA',
      title: 'Roll #ISB-01',
      linkedEntityId: 'stu_isb_1',
      active: true,
    },
  ];

  // Timetable for Beacon Scholars Academy (Mon–Sat + Sun review slots)
  const timetable: TimetableSlot[] = [];
  const baseSchedule: Array<{
    classId: string;
    subjectId: string;
    teacherId: string;
    startTime: string;
    endTime: string;
    room: string;
  }> = [
    { classId: 'cls_9_sci', subjectId: 'sub_phy', teacherId: 'tch_usman', startTime: '15:00', endTime: '15:50', room: 'Room 101' },
    { classId: 'cls_9_sci', subjectId: 'sub_chem', teacherId: 'tch_ayesha', startTime: '15:55', endTime: '16:45', room: 'Room 101' },
    { classId: 'cls_10_sci', subjectId: 'sub_chem', teacherId: 'tch_ayesha', startTime: '15:00', endTime: '15:50', room: 'Room 102' },
    { classId: 'cls_10_sci', subjectId: 'sub_math', teacherId: 'tch_usman', startTime: '15:55', endTime: '16:45', room: 'Room 102' },
    { classId: 'cls_10_sci', subjectId: 'sub_cs', teacherId: 'tch_bilal', startTime: '16:50', endTime: '17:40', room: 'CS Lab 02' },
    { classId: 'cls_fsc_med', subjectId: 'sub_bio', teacherId: 'tch_ayesha', startTime: '16:50', endTime: '17:45', room: 'Hall 201' },
    { classId: 'cls_fsc_med', subjectId: 'sub_eng', teacherId: 'tch_bilal', startTime: '17:50', endTime: '18:40', room: 'Hall 201' },
    { classId: 'cls_ics_1', subjectId: 'sub_cs', teacherId: 'tch_bilal', startTime: '16:00', endTime: '16:50', room: 'CS Lab 02' },
    { classId: 'cls_ics_1', subjectId: 'sub_phy', teacherId: 'tch_usman', startTime: '16:55', endTime: '17:45', room: 'CS Lab 02' },
  ];

  for (let day = 0; day <= 6; day++) {
    baseSchedule.forEach((slot, idx) => {
      if (day === 0 && idx > 3) return; // lighter Sunday test-prep schedule
      timetable.push({
        id: `tt_${day}_${idx}`,
        academyId: 'acad_beacon_lhr',
        dayOfWeek: day,
        ...slot,
      });
    });
  }

  // Generate 30 days of historical student & teacher attendance (plus partial today)
  const attendance: AttendanceRecord[] = [];
  const teacherAttendance: TeacherAttendanceRecord[] = [];
  const absentAlerts: AbsentAlert[] = [];

  const inchargeByClass: Record<string, { userId: string; name: string }> = {
    cls_9_sci: { userId: 'usr_tch_usman', name: 'Prof. Usman Raza' },
    cls_10_sci: { userId: 'usr_tch_ayesha', name: 'Ms. Ayesha Malik' },
    cls_fsc_med: { userId: 'usr_tch_ayesha', name: 'Ms. Ayesha Malik' },
    cls_ics_1: { userId: 'usr_tch_bilal', name: 'Sir Bilal Hussain' },
  };

  const lateRemarks = ['Traffic near Kalma Chowk', 'Van arrived 10 mins late', 'Medical checkup'];
  const leaveRemarks = ['Approved family leave', 'Fever — parent informed', 'Board registration visit'];
  const absentRemarks = ['No prior notice', 'Parent phone unreachable', 'Missed evening batch'];

  for (let offset = 32; offset >= 1; offset--) {
    const dateISO = addDaysISO(today, -offset);
    if (isSundayISO(dateISO)) continue; // Past Sundays are off

    // Teacher attendance
    teachers
      .filter((t) => t.academyId === 'acad_beacon_lhr')
      .forEach((t) => {
        const r = rand();
        let status: AttendanceStatus = 'present';
        let checkIn = '14:48';
        let checkOut = '19:45';
        let remark: string | undefined;
        if (r > 0.96) {
          status = 'leave';
          checkIn = '';
          checkOut = '';
          remark = 'Approved casual leave';
        } else if (r > 0.91) {
          status = 'late';
          checkIn = '15:14';
          remark = 'Arrived 14 min late';
        } else {
          const min = 40 + Math.floor(rand() * 18);
          checkIn = `14:${String(min).padStart(2, '0')}`;
        }
        teacherAttendance.push({
          id: `acad_beacon_lhr_${dateISO}_${t.id}`,
          academyId: 'acad_beacon_lhr',
          date: dateISO,
          teacherId: t.id,
          status,
          checkInTime: checkIn || undefined,
          checkOutTime: checkOut || undefined,
          remark,
          markedByName: 'Dr. Nadia Farooq',
          updatedAt: `${dateISO}T10:15:00.000Z`,
        });
      });

    // Student attendance for Beacon Scholars
    studentDefs.forEach((sd) => {
      const r = rand();
      let status: AttendanceStatus;
      let remark: string | undefined;

      if (r < sd.presentBias - 0.04) {
        status = 'present';
      } else if (r < sd.presentBias + 0.01) {
        status = 'late';
        remark = lateRemarks[Math.floor(rand() * lateRemarks.length)];
      } else if (r < sd.presentBias + 0.06) {
        status = 'leave';
        remark = leaveRemarks[Math.floor(rand() * leaveRemarks.length)];
      } else {
        status = 'absent';
        if (rand() > 0.55) {
          remark = absentRemarks[Math.floor(rand() * absentRemarks.length)];
        }
      }

      const marker = inchargeByClass[sd.classId];
      attendance.push({
        id: `acad_beacon_lhr_${dateISO}_${sd.id}`,
        academyId: 'acad_beacon_lhr',
        date: dateISO,
        classId: sd.classId,
        studentId: sd.id,
        status,
        remark,
        markedByUserId: marker.userId,
        markedByName: marker.name,
        markedAt: `${dateISO}T10:22:00.000Z`,
        updatedAt: `${dateISO}T10:22:00.000Z`,
      });
    });

    // Isolated tenant attendance sample
    if (offset <= 10) {
      ['stu_isb_1', 'stu_isb_2'].forEach((sid, idx) => {
        attendance.push({
          id: `acad_crescent_isb_${dateISO}_${sid}`,
          academyId: 'acad_crescent_isb',
          date: dateISO,
          classId: 'cls_isb_10',
          studentId: sid,
          status: idx === 1 && offset === 2 ? 'absent' : 'present',
          markedByUserId: 'usr_isb_tch',
          markedByName: 'Sir Farhan Qureshi',
          markedAt: `${dateISO}T11:00:00.000Z`,
          updatedAt: `${dateISO}T11:00:00.000Z`,
        });
      });
    }
  }

  // Pre-mark TODAY for 2 of 4 classes (9th Science A & 10th Science A)
  // Leaving FSc Pre-Medical & ICS Part-I ready for live teacher marking!
  const todayPreset: Record<string, { status: AttendanceStatus; remark?: string }> = {
    stu_01: { status: 'present' },
    stu_02: { status: 'present' },
    stu_03: { status: 'absent', remark: 'No call received from home' },
    stu_04: { status: 'late', remark: 'School van delayed 8 min' },
    stu_05: { status: 'present' },
    stu_06: { status: 'present' },
    stu_07: { status: 'absent', remark: 'Absent for 2nd day' },
    stu_08: { status: 'present' },
    stu_09: { status: 'leave', remark: 'Approved family wedding leave' },
    stu_10: { status: 'present' },
  };

  Object.entries(todayPreset).forEach(([studentId, info]) => {
    const stu = students.find((s) => s.id === studentId)!;
    const marker = inchargeByClass[stu.classId];
    const nowIso = new Date(Date.now() - 42 * 60 * 1000).toISOString();
    attendance.push({
      id: `acad_beacon_lhr_${today}_${studentId}`,
      academyId: 'acad_beacon_lhr',
      date: today,
      classId: stu.classId,
      studentId,
      status: info.status,
      remark: info.remark,
      markedByUserId: marker.userId,
      markedByName: marker.name,
      markedAt: nowIso,
      updatedAt: nowIso,
    });

    if (info.status === 'absent') {
      const cls = classes.find((c) => c.id === stu.classId)!;
      const academy = academies[0];
      absentAlerts.push({
        id: `alt_${today}_${studentId}`,
        academyId: 'acad_beacon_lhr',
        date: today,
        studentId: stu.id,
        classId: stu.classId,
        parentName: stu.parentName,
        parentPhone: stu.parentPhone,
        channel: 'whatsapp',
        language: 'english',
        messagePreview: buildAbsentMessage(
          {
            academyName: academy.name,
            academyUrduName: academy.urduName,
            parentName: stu.parentName,
            studentName: stu.name,
            rollNo: stu.rollNo,
            className: `${cls.name} (${cls.section})`,
            dateISO: today,
            remark: info.remark,
          },
          'english'
        ),
        status: studentId === 'stu_03' ? 'queued' : 'sent',
        sentByName: studentId === 'stu_07' ? 'Ms. Ayesha Malik' : undefined,
        createdAt: nowIso,
        sentAt: studentId === 'stu_07' ? new Date(Date.now() - 25 * 60 * 1000).toISOString() : undefined,
      });
    }
  });

  // Yesterday's historical sent alert
  const yesterday = addDaysISO(today, isSundayISO(addDaysISO(today, -1)) ? -2 : -1);
  absentAlerts.push({
    id: `alt_${yesterday}_stu_17`,
    academyId: 'acad_beacon_lhr',
    date: yesterday,
    studentId: 'stu_17',
    classId: 'cls_ics_1',
    parentName: 'Niazullah Khan',
    parentPhone: '+92 333 4109217',
    channel: 'whatsapp',
    language: 'roman_urdu',
    messagePreview: buildAbsentMessage(
      {
        academyName: academies[0].name,
        academyUrduName: academies[0].urduName,
        parentName: 'Niazullah Khan',
        studentName: 'Saadullah Khan',
        rollNo: 'ICS1-02',
        className: 'ICS Computer Science (Part I)',
        dateISO: yesterday,
      },
      'roman_urdu'
    ),
    status: 'sent',
    sentByName: 'Sir Bilal Hussain',
    createdAt: `${yesterday}T11:30:00.000Z`,
    sentAt: `${yesterday}T11:34:00.000Z`,
  });

  // Today's teacher attendance (2 checked in, 1 pending)
  teacherAttendance.push(
    {
      id: `acad_beacon_lhr_${today}_tch_usman`,
      academyId: 'acad_beacon_lhr',
      date: today,
      teacherId: 'tch_usman',
      status: 'present',
      checkInTime: '14:46',
      markedByName: 'Prof. Usman Raza',
      updatedAt: new Date(Date.now() - 95 * 60 * 1000).toISOString(),
    },
    {
      id: `acad_beacon_lhr_${today}_tch_ayesha`,
      academyId: 'acad_beacon_lhr',
      date: today,
      teacherId: 'tch_ayesha',
      status: 'present',
      checkInTime: '14:52',
      markedByName: 'Ms. Ayesha Malik',
      updatedAt: new Date(Date.now() - 88 * 60 * 1000).toISOString(),
    }
  );

  // Leave Requests (interactive sync between Student Portal & Teacher Portal)
  const leaveRequests: LeaveRequest[] = [
    {
      id: 'lv_01',
      academyId: 'acad_beacon_lhr',
      studentId: 'stu_01',
      classId: 'cls_9_sci',
      fromDate: addDaysISO(today, 2),
      toDate: addDaysISO(today, 2),
      reason: 'Dental appointment at Shaukat Khanum OPD at 4:00 PM.',
      parentContact: '+92 300 4123401',
      status: 'pending',
      createdAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    },
    {
      id: 'lv_02',
      academyId: 'acad_beacon_lhr',
      studentId: 'stu_12',
      classId: 'cls_fsc_med',
      fromDate: today,
      toDate: addDaysISO(today, 1),
      reason: 'High fever and doctor advised two days of bed rest.',
      parentContact: '+92 331 4882112',
      status: 'pending',
      createdAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
    },
    {
      id: 'lv_03',
      academyId: 'acad_beacon_lhr',
      studentId: 'stu_09',
      classId: 'cls_10_sci',
      fromDate: today,
      toDate: today,
      reason: 'Attending elder sister’s nikkah ceremony in Gujranwala.',
      parentContact: '+92 332 4590109',
      status: 'approved',
      reviewedByName: 'Ms. Ayesha Malik',
      reviewedAt: new Date(Date.now() - 18 * 3600 * 1000).toISOString(),
      reviewNote: 'Approved. Please collect Chapter 11 Chemistry notes tomorrow.',
      createdAt: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
    },
    {
      id: 'lv_04',
      academyId: 'acad_beacon_lhr',
      studentId: 'stu_17',
      classId: 'cls_ics_1',
      fromDate: addDaysISO(today, -4),
      toDate: addDaysISO(today, -3),
      reason: 'Out of city family trip to Murree.',
      parentContact: '+92 333 4109217',
      status: 'rejected',
      reviewedByName: 'Sir Bilal Hussain',
      reviewedAt: addDaysISO(today, -5) + 'T14:00:00.000Z',
      reviewNote: 'Attendance is already below 75% and weekly CS test is scheduled.',
      createdAt: addDaysISO(today, -6) + 'T10:00:00.000Z',
    },
    {
      id: 'lv_05',
      academyId: 'acad_beacon_lhr',
      studentId: 'stu_04',
      classId: 'cls_9_sci',
      fromDate: addDaysISO(today, -7),
      toDate: addDaysISO(today, -7),
      reason: 'BISE Lahore registration form verification at school.',
      parentContact: '+92 302 8821404',
      status: 'approved',
      reviewedByName: 'Prof. Usman Raza',
      reviewedAt: addDaysISO(today, -8) + 'T13:20:00.000Z',
      reviewNote: 'Approved.',
      createdAt: addDaysISO(today, -8) + 'T09:10:00.000Z',
    },
  ];

  // Activity Logs (audit trail for multi-tenant accountability)
  const activityLogs: ActivityLog[] = [
    {
      id: 'log_01',
      academyId: 'acad_beacon_lhr',
      actorUserId: 'usr_tch_ayesha',
      actorName: 'Ms. Ayesha Malik',
      actorRole: 'teacher',
      action: 'Sent WhatsApp absent alert to parent of Zainab Iqbal (10A-02)',
      module: 'alert',
      targetLabel: '10th Science — A',
      timestamp: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    },
    {
      id: 'log_02',
      academyId: 'acad_beacon_lhr',
      actorUserId: 'usr_tch_ayesha',
      actorName: 'Ms. Ayesha Malik',
      actorRole: 'teacher',
      action: 'Saved daily attendance register (3 Present, 1 Absent, 1 Leave)',
      module: 'attendance',
      targetLabel: '10th Science — A',
      timestamp: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
    },
    {
      id: 'log_03',
      academyId: 'acad_beacon_lhr',
      actorUserId: 'usr_tch_usman',
      actorName: 'Prof. Usman Raza',
      actorRole: 'teacher',
      action: 'Saved daily attendance register (3 Present, 1 Late, 1 Absent)',
      module: 'attendance',
      targetLabel: '9th Science — A',
      timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    },
    {
      id: 'log_04',
      academyId: 'acad_beacon_lhr',
      actorUserId: 'usr_tch_ayesha',
      actorName: 'Ms. Ayesha Malik',
      actorRole: 'teacher',
      action: 'Checked in for afternoon/evening shift (02:52 PM)',
      module: 'attendance',
      targetLabel: 'Self Attendance',
      timestamp: new Date(Date.now() - 88 * 60 * 1000).toISOString(),
    },
    {
      id: 'log_05',
      academyId: 'acad_beacon_lhr',
      actorUserId: 'usr_tch_usman',
      actorName: 'Prof. Usman Raza',
      actorRole: 'teacher',
      action: 'Checked in for afternoon/evening shift (02:46 PM)',
      module: 'attendance',
      targetLabel: 'Self Attendance',
      timestamp: new Date(Date.now() - 95 * 60 * 1000).toISOString(),
    },
    {
      id: 'log_06',
      academyId: 'acad_beacon_lhr',
      actorUserId: 'usr_stu_01',
      actorName: 'Ahmed Ali Khan',
      actorRole: 'student',
      action: `Submitted leave request for ${addDaysISO(today, 2)}`,
      module: 'leave',
      targetLabel: '9A-01',
      timestamp: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    },
  ];

  // Phase 2–4 Rich Seeded Modules
  const tests: TestItem[] = [
    { id: 'tst_1', academyId: 'acad_beacon_lhr', classId: 'cls_9_sci', subjectId: 'sub_phy', teacherId: 'tch_usman', type: 'weekly', title: 'Ch. 4 Turning Effect of Forces', date: addDaysISO(today, -3), totalMarks: 30 },
    { id: 'tst_2', academyId: 'acad_beacon_lhr', classId: 'cls_9_sci', subjectId: 'sub_math', teacherId: 'tch_usman', type: 'daily', title: 'Daily Quiz — Logarithms', date: addDaysISO(today, -1), totalMarks: 15 },
    { id: 'tst_3', academyId: 'acad_beacon_lhr', classId: 'cls_10_sci', subjectId: 'sub_chem', teacherId: 'tch_ayesha', type: 'weekly', title: 'Organic Chemistry Quiz #2', date: addDaysISO(today, -2), totalMarks: 25 },
    { id: 'tst_4', academyId: 'acad_beacon_lhr', classId: 'cls_fsc_med', subjectId: 'sub_bio', teacherId: 'tch_ayesha', type: 'monthly', title: 'Monthly Assessment — Bioenergetics', date: addDaysISO(today, -6), totalMarks: 50 },
    { id: 'tst_5', academyId: 'acad_beacon_lhr', classId: 'cls_ics_1', subjectId: 'sub_cs', teacherId: 'tch_hamza', type: 'weekly', title: 'Logic Gates & Data Representation', date: addDaysISO(today, -1), totalMarks: 30 },
    { id: 'tst_6', academyId: 'acad_beacon_lhr', classId: 'cls_9_sci', subjectId: 'sub_phy', teacherId: 'tch_usman', type: 'weekly', title: 'Ch. 5 Gravitation (Upcoming)', date: addDaysISO(today, 3), totalMarks: 30 },
    { id: 'tst_7', academyId: 'acad_beacon_lhr', classId: 'cls_9_sci', subjectId: 'sub_phy', teacherId: 'tch_usman', type: 'monthly', title: 'Monthly Physics Grand Test', date: addDaysISO(today, -12), totalMarks: 50 },
    { id: 'tst_isb_1', academyId: 'acad_crescent_isb', classId: 'cls_isb_9', subjectId: 'sub_isb_phy', teacherId: 'tch_isb_1', type: 'weekly', title: 'Kinematics Assessment', date: addDaysISO(today, -2), totalMarks: 25 },
  ];

  const calcGrade = (pct: number): string =>
    pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B' : pct >= 60 ? 'C' : pct >= 50 ? 'D' : 'F';

  const testResults: TestResultItem[] = [];
  tests
    .filter((t) => t.date <= today)
    .forEach((t) => {
      const classStudents = students.filter((s) => s.academyId === t.academyId && s.classId === t.classId);
      classStudents.forEach((stu, idx) => {
        const baseRatio = stu.id === 'stu_03' || stu.id === 'stu_07' ? 0.44 : 0.68 + ((idx % 4) * 0.08);
        const obtained = Math.min(t.totalMarks, Math.max(4, Math.round(t.totalMarks * Math.min(0.97, baseRatio))));
        const pct = Math.round((obtained / t.totalMarks) * 100);
        testResults.push({
          id: `${t.id}_${stu.id}`,
          academyId: t.academyId,
          testId: t.id,
          classId: t.classId,
          subjectId: t.subjectId,
          studentId: stu.id,
          obtainedMarks: obtained,
          totalMarks: t.totalMarks,
          percentage: pct,
          grade: calcGrade(pct),
          remarks: pct >= 85 ? 'Excellent conceptual clarity' : pct < 50 ? 'Needs extra practice & revision' : 'Steady progress',
          enteredByName: 'Prof. Usman Raza',
          updatedAt: `${t.date}T17:30:00.000Z`,
        });
      });
    });

  const feeStructures: FeeStructureRule[] = classes.map((c) => ({
    id: `fs_${c.id}`,
    academyId: c.academyId,
    classId: c.id,
    monthlyFeePKR: c.monthlyFeePKR,
    admissionFeePKR: c.academyId === 'acad_beacon_lhr' ? 3000 : 3500,
    siblingDiscountPct: 10,
    meritScholarshipPct: 25,
    dueDayOfMonth: 10,
    lateFinePKR: 200,
  }));

  const invoices: InvoiceItem[] = studentDefs.map((s, idx) => {
    const net = s.fee - s.discount;
    const status: InvoiceItem['status'] =
      idx % 5 === 0 ? 'unpaid' : idx % 7 === 0 ? 'partial' : 'paid';
    return {
      id: `inv_${currentMonth}_${s.id}`,
      academyId: 'acad_beacon_lhr',
      invoiceNo: `BSA-${currentMonth.replace('-', '')}-${String(idx + 1).padStart(3, '0')}`,
      studentId: s.id,
      month: currentMonth,
      title: `Monthly Tuition Fee — ${currentMonth}`,
      tuitionPKR: s.fee,
      admissionFeePKR: 0,
      discountPKR: s.discount,
      amountPKR: net,
      paidPKR: status === 'paid' ? net : status === 'partial' ? Math.round(net / 2) : 0,
      dueDate: `${currentMonth}-10`,
      status,
    };
  });

  const payments: PaymentRecord[] = invoices
    .filter((inv) => inv.paidPKR > 0)
    .map((inv, idx) => {
      const methods: PaymentRecord['method'][] = ['cash', 'jazzcash', 'easypaisa', 'bank'];
      const method = methods[idx % methods.length];
      return {
        id: `pay_${inv.id}`,
        academyId: inv.academyId,
        receiptNo: `RCP-${currentMonth.replace('-', '')}-${String(idx + 101)}`,
        invoiceId: inv.id,
        studentId: inv.studentId,
        amountPKR: inv.paidPKR,
        method,
        referenceNo: method === 'cash' ? 'Counter #1' : `TRX-${88210 + idx}`,
        receivedByName: 'Tariq Mehmood (Accountant)',
        paidAt: `${addDaysISO(today, -(idx % 6) - 1)}T16:15:00.000Z`,
      };
    });

  const feeReminders: FeeReminderRecord[] = [];

  const expenses: ExpenseRecord[] = [
    {
      id: 'exp_01',
      academyId: 'acad_beacon_lhr',
      category: 'rent',
      title: 'Gulberg Campus Monthly Building Rent',
      amountPKR: 95000,
      month: currentMonth,
      date: `${currentMonth}-02`,
      paidTo: 'Al-Fatah Properties Lahore',
      method: 'bank',
      recordedByName: 'Tariq Mehmood (Accountant)',
      createdAt: `${currentMonth}-02T12:00:00.000Z`,
    },
    {
      id: 'exp_02',
      academyId: 'acad_beacon_lhr',
      category: 'utilities',
      title: 'LESCO Electricity & Backup Generator Fuel',
      amountPKR: 28500,
      month: currentMonth,
      date: `${currentMonth}-04`,
      paidTo: 'LESCO / Fuel Station',
      method: 'cash',
      recordedByName: 'Tariq Mehmood (Accountant)',
      createdAt: `${currentMonth}-04T14:20:00.000Z`,
    },
    {
      id: 'exp_03',
      academyId: 'acad_beacon_lhr',
      category: 'printing',
      title: 'Weekly Test Question Papers & Notes Printing',
      amountPKR: 9400,
      month: currentMonth,
      date: addDaysISO(today, -3),
      paidTo: 'Urdu Bazar Print Press',
      method: 'easypaisa',
      recordedByName: 'Tariq Mehmood (Accountant)',
      createdAt: `${addDaysISO(today, -3)}T15:00:00.000Z`,
    },
  ];

  const salarySlips: SalarySlipRecord[] = teachers
    .filter((t) => t.academyId === 'acad_beacon_lhr')
    .map((t, idx) => ({
      id: `acad_beacon_lhr_${currentMonth}_${t.id}`,
      academyId: 'acad_beacon_lhr',
      teacherId: t.id,
      month: currentMonth,
      baseSalaryPKR: t.monthlySalaryPKR,
      bonusPKR: idx === 0 ? 3000 : 0,
      deductionPKR: 0,
      netPayPKR: t.monthlySalaryPKR + (idx === 0 ? 3000 : 0),
      status: idx === 0 ? 'paid' : 'pending',
      method: idx === 0 ? 'bank' : 'cash',
      paidAt: idx === 0 ? `${currentMonth}-05T17:00:00.000Z` : undefined,
      note: idx === 0 ? 'Extra revision session allowance included' : undefined,
    }));

  const certificates: CertificateItem[] = [
    {
      id: 'cert_01',
      academyId: 'acad_beacon_lhr',
      studentId: 'stu_02',
      qrCode: 'BSA-2026-ATT-002',
      category: 'attendance',
      title: 'Certificate of Regular Attendance (95%+)',
      remarks: 'Awarded for exemplary punctuality and zero unexcused absences during Session 2026–2027.',
      signatureName: 'Dr. Humayun Khan',
      signatureTitle: 'Principal, Beacon Scholars Academy',
      issuedAt: addDaysISO(today, -10),
      verified: true,
      studentName: 'Ayesha Siddiqa',
      rollNo: '9A-02',
      className: '9th Science (A)',
      academyName: 'Beacon Scholars Academy',
    },
  ];

  const homework: HomeworkItem[] = [
    {
      id: 'hw_01',
      academyId: 'acad_beacon_lhr',
      classId: 'cls_9_sci',
      subjectId: 'sub_phy',
      teacherId: 'tch_usman',
      teacherName: 'Prof. Usman Raza',
      title: 'Numericals — Chapter 4 (Q4.1 to Q4.8)',
      instructions: 'Solve all 8 numericals neatly in your Physics register with SI units and free-body diagrams.',
      dueDate: addDaysISO(today, 2),
      createdAt: `${addDaysISO(today, -1)}T16:30:00.000Z`,
    },
    {
      id: 'hw_02',
      academyId: 'acad_beacon_lhr',
      classId: 'cls_9_sci',
      subjectId: 'sub_math',
      teacherId: 'tch_usman',
      teacherName: 'Prof. Usman Raza',
      title: 'Exercise 3.4 — Logarithm Word Problems',
      instructions: 'Complete questions 1–5 using log tables; bring scientific calculators to the next lecture.',
      dueDate: addDaysISO(today, 3),
      createdAt: `${today}T10:00:00.000Z`,
    },
    {
      id: 'hw_03',
      academyId: 'acad_beacon_lhr',
      classId: 'cls_10_sci',
      subjectId: 'sub_chem',
      teacherId: 'tch_ayesha',
      teacherName: 'Ms. Ayesha Noor',
      title: 'Hydrocarbons Structural Formulas Worksheet',
      instructions: 'Draw IUPAC names and isomers for alkanes and alkenes up to C6.',
      dueDate: addDaysISO(today, 1),
      createdAt: `${addDaysISO(today, -2)}T17:00:00.000Z`,
    },
  ];

  const submissions: HomeworkSubmission[] = [
    {
      id: 'hw_01_stu_01',
      academyId: 'acad_beacon_lhr',
      homeworkId: 'hw_01',
      studentId: 'stu_01',
      classId: 'cls_9_sci',
      note: 'Completed numericals 4.1 through 4.8 with diagrams in notebook.',
      attachmentName: 'Ahmed_Ch4_Numericals.pdf',
      status: 'checked',
      teacherFeedback: 'Well organized work and accurate SI conversions.',
      submittedAt: `${today}T12:10:00.000Z`,
      checkedAt: `${today}T15:30:00.000Z`,
    },
    {
      id: 'hw_01_stu_02',
      academyId: 'acad_beacon_lhr',
      homeworkId: 'hw_01',
      studentId: 'stu_02',
      classId: 'cls_9_sci',
      note: 'Uploaded full solutions scan.',
      attachmentName: 'Ayesha_Physics_HW.pdf',
      status: 'submitted',
      submittedAt: `${today}T14:20:00.000Z`,
    },
  ];

  const materials: StudyMaterial[] = [
    {
      id: 'mat_01',
      academyId: 'acad_beacon_lhr',
      classId: 'cls_9_sci',
      subjectId: 'sub_phy',
      teacherId: 'tch_usman',
      teacherName: 'Prof. Usman Raza',
      title: '9th Physics — Ch. 4 Turning Effect Formula Sheet',
      description: 'Complete summary of torque, couple, center of gravity, and board MCQs.',
      fileType: 'PDF',
      fileName: 'Physics_Ch4_Formula_Sheet.pdf',
      fileUrl: 'https://beaconscholars.pk/notes/physics-ch4.pdf',
      uploadedAt: addDaysISO(today, -4),
    },
    {
      id: 'mat_02',
      academyId: 'acad_beacon_lhr',
      classId: 'cls_9_sci',
      subjectId: 'sub_math',
      teacherId: 'tch_usman',
      teacherName: 'Prof. Usman Raza',
      title: 'BISE Lahore Past 5 Years Paper Pack (Maths 9th)',
      description: 'Solved objective & subjective board papers (2021–2025).',
      fileType: 'Past Paper',
      fileName: 'BISE_Lahore_Maths_9th_PastPapers.pdf',
      fileUrl: 'https://beaconscholars.pk/notes/bise-maths-9th.pdf',
      uploadedAt: addDaysISO(today, -2),
    },
    {
      id: 'mat_03',
      academyId: 'acad_beacon_lhr',
      classId: 'cls_fsc_med',
      subjectId: 'sub_bio',
      teacherId: 'tch_ayesha',
      teacherName: 'Ms. Ayesha Noor',
      title: 'Bioenergetics Light & Dark Reactions Slides',
      description: 'High-yield diagrams for MDCAT and FSc Part 1 board exams.',
      fileType: 'Slides',
      fileName: 'FSc_Bioenergetics_Diagrams.pdf',
      fileUrl: 'https://beaconscholars.pk/notes/bioenergetics.pdf',
      uploadedAt: addDaysISO(today, -1),
    },
  ];

  const notices: NoticeItem[] = [
    {
      id: 'ntc_01',
      academyId: 'acad_beacon_lhr',
      title: 'Monthly Grand Assessment Schedule — Session 2026–2027',
      body: 'All Matric and FSc batches will appear in Monthly Assessments starting next Monday. Attendance above 75% is mandatory for exam roll slips.',
      audience: 'all',
      pinned: true,
      authorUserId: 'usr_principal',
      authorName: 'Dr. Humayun Khan',
      authorRole: 'principal',
      createdAt: `${addDaysISO(today, -2)}T11:00:00.000Z`,
    },
    {
      id: 'ntc_02',
      academyId: 'acad_beacon_lhr',
      title: '9th Science Extra Numericals Revision Class',
      body: 'Prof. Usman Raza will hold an extra 45-minute Physics numericals clinic on Saturday at 3:00 PM in Room 101.',
      audience: 'class',
      classId: 'cls_9_sci',
      pinned: false,
      authorUserId: 'usr_tch_usman',
      authorName: 'Prof. Usman Raza',
      authorRole: 'teacher',
      createdAt: `${addDaysISO(today, -1)}T16:45:00.000Z`,
    },
    {
      id: 'ntc_isb_1',
      academyId: 'acad_crescent_isb',
      title: 'Islamabad Campus Winter Shift Timings',
      body: 'Afternoon batches at F-8 Markaz start at 2:45 PM sharp from Monday.',
      audience: 'all',
      pinned: true,
      authorUserId: 'usr_isb_owner',
      authorName: 'Zainab Qureshi',
      authorRole: 'owner',
      createdAt: `${addDaysISO(today, -1)}T10:00:00.000Z`,
    },
  ];

  const pointsLedger: StudentPointEntry[] = [
    {
      id: 'pts_01',
      academyId: 'acad_beacon_lhr',
      studentId: 'stu_02',
      classId: 'cls_9_sci',
      points: 50,
      badgeTitle: '100% Punctual',
      reason: 'Zero absences across the entire month',
      awardedByName: 'Prof. Usman Raza',
      awardedAt: `${addDaysISO(today, -4)}T17:00:00.000Z`,
    },
    {
      id: 'pts_02',
      academyId: 'acad_beacon_lhr',
      studentId: 'stu_01',
      classId: 'cls_9_sci',
      points: 35,
      badgeTitle: 'Star Performer',
      reason: 'Top score in Chapter 4 Physics Weekly Test',
      awardedByName: 'Prof. Usman Raza',
      awardedAt: `${addDaysISO(today, -2)}T17:30:00.000Z`,
    },
    {
      id: 'pts_03',
      academyId: 'acad_beacon_lhr',
      studentId: 'stu_01',
      classId: 'cls_9_sci',
      points: 20,
      badgeTitle: 'Homework Champion',
      reason: 'Neat & early numericals submission',
      awardedByName: 'Prof. Usman Raza',
      awardedAt: `${today}T15:35:00.000Z`,
    },
    {
      id: 'pts_04',
      academyId: 'acad_beacon_lhr',
      studentId: 'stu_04',
      classId: 'cls_9_sci',
      points: 25,
      badgeTitle: 'Active Participant',
      reason: 'Great classroom problem solving in Maths',
      awardedByName: 'Prof. Usman Raza',
      awardedAt: `${addDaysISO(today, -1)}T16:15:00.000Z`,
    },
  ];

  const contactRequests: ContactUpdateRequest[] = [];

  const registrationRequests: RegistrationRequest[] = [
    {
      id: 'reg_stu_pending_1',
      academyId: 'acad_beacon_lhr',
      type: 'student',
      status: 'pending',
      name: 'Bilawal Raza',
      email: 'bilawal.raza@student.beaconscholars.pk',
      phone: '+92 301 4490123',
      passwordHash: 'demo123',
      classId: 'cls_9_sci',
      gender: 'male',
      parentName: 'Raza ul Haq',
      parentRelation: 'Father',
      parentPhone: '+92 301 4490123',
      createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    },
    {
      id: 'reg_stu_pending_2',
      academyId: 'acad_beacon_lhr',
      type: 'student',
      status: 'pending',
      name: 'Momina Shafiq',
      email: 'momina.shafiq@student.beaconscholars.pk',
      phone: '+92 322 7781904',
      passwordHash: 'demo123',
      classId: 'cls_fsc_med',
      gender: 'female',
      parentName: 'Shafiq Ahmad Gill',
      parentRelation: 'Father',
      parentPhone: '+92 322 7781904',
      createdAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
    },
    {
      id: 'reg_tch_pending_1',
      academyId: 'acad_beacon_lhr',
      type: 'teacher',
      status: 'pending',
      name: 'Ms. Sana Mehmood',
      email: 'sana.mehmood@beaconscholars.pk',
      phone: '+92 333 8845120',
      passwordHash: 'demo123',
      qualification: 'M.Phil English Literature (Kinnaird)',
      requestedSubjectNames: 'English, Essay & Grammar',
      requestedClassIds: ['cls_9_sci', 'cls_fsc_med'],
      createdAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
    },
  ];

  return {
    version: SEED_VERSION,
    academies,
    users,
    subjects,
    classes,
    timetable,
    teachers,
    students,
    attendance,
    teacherAttendance,
    leaveRequests,
    absentAlerts,
    registrationRequests,
    activityLogs,
    tests,
    testResults,
    feeStructures,
    invoices,
    payments,
    feeReminders,
    expenses,
    salarySlips,
    certificates,
    homework,
    submissions,
    materials,
    notices,
    pointsLedger,
    contactRequests,
  };
}
