import type {
  AcademyClass,
  AttendanceRecord,
  AttendanceStatus,
  Student,
} from '../types/domain';
import { addDaysISO, formatShortDate, isSundayISO } from './dateUtils';

export interface AttendanceSummary {
  total: number;
  present: number;
  late: number;
  leave: number;
  absent: number;
  ratePct: number; // (present + late) / total * 100
}

export function computeSummary(records: AttendanceRecord[]): AttendanceSummary {
  let present = 0;
  let late = 0;
  let leave = 0;
  let absent = 0;

  for (const r of records) {
    if (r.status === 'present') present += 1;
    else if (r.status === 'late') late += 1;
    else if (r.status === 'leave') leave += 1;
    else if (r.status === 'absent') absent += 1;
  }

  const total = present + late + leave + absent;
  const attended = present + late;
  const ratePct = total > 0 ? Math.round((attended / total) * 1000) / 10 : 0;

  return { total, present, late, leave, absent, ratePct };
}

export function computeStudentStreak(records: AttendanceRecord[]): number {
  const sorted = [...records].sort((a, b) => (a.date < b.date ? 1 : -1));
  let streak = 0;
  for (const r of sorted) {
    if (r.status === 'present' || r.status === 'late') {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  present: number;
  late: number;
  leave: number;
  absent: number;
  total: number;
  ratePct: number;
}

export function buildDailyTrend(
  records: AttendanceRecord[],
  endDateISO: string,
  daysCount = 14
): DailyTrendPoint[] {
  const byDate = new Map<string, AttendanceRecord[]>();
  for (const r of records) {
    const bucket = byDate.get(r.date) || [];
    bucket.push(r);
    byDate.set(r.date, bucket);
  }

  const points: DailyTrendPoint[] = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    const d = addDaysISO(endDateISO, -i);
    const list = byDate.get(d) || [];
    if (list.length === 0 && isSundayISO(d)) continue;
    const summary = computeSummary(list);
    if (summary.total === 0 && i > 0) continue;
    points.push({
      date: d,
      label: formatShortDate(d),
      present: summary.present,
      late: summary.late,
      leave: summary.leave,
      absent: summary.absent,
      total: summary.total,
      ratePct: summary.ratePct,
    });
  }
  return points;
}

export interface ClassAttendanceRow {
  classId: string;
  name: string;
  section: string;
  totalStudents: number;
  markedToday: number;
  presentToday: number;
  absentToday: number;
  lateToday: number;
  leaveToday: number;
  todayRatePct: number;
  monthRatePct: number;
}

export function buildClassAttendanceRows(
  classes: AcademyClass[],
  students: Student[],
  allAttendance: AttendanceRecord[],
  todayISO: string,
  monthWindowDays = 30
): ClassAttendanceRow[] {
  const startWindow = addDaysISO(todayISO, -monthWindowDays);

  return classes.map((cls) => {
    const classStudents = students.filter((s) => s.classId === cls.id && s.status === 'active');
    const todayRecs = allAttendance.filter((r) => r.classId === cls.id && r.date === todayISO);
    const windowRecs = allAttendance.filter(
      (r) => r.classId === cls.id && r.date >= startWindow && r.date <= todayISO
    );
    const todaySum = computeSummary(todayRecs);
    const windowSum = computeSummary(windowRecs);

    return {
      classId: cls.id,
      name: cls.name,
      section: cls.section,
      totalStudents: classStudents.length,
      markedToday: todaySum.total,
      presentToday: todaySum.present,
      absentToday: todaySum.absent,
      lateToday: todaySum.late,
      leaveToday: todaySum.leave,
      todayRatePct: todaySum.ratePct,
      monthRatePct: windowSum.ratePct,
    };
  });
}

export const STATUS_META: Record<
  AttendanceStatus,
  {
    label: string;
    short: string;
    textClass: string;
    dotClass: string;
    chipActiveClass: string;
    calendarClass: string;
    matrixClass: string;
  }
> = {
  present: {
    label: 'Present',
    short: 'P',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    dotClass: 'bg-emerald-500',
    chipActiveClass:
      'bg-emerald-600 text-white border-emerald-500 shadow-sm shadow-emerald-600/25',
    calendarClass:
      'bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300',
    matrixClass: 'bg-emerald-500/18 text-emerald-700 dark:text-emerald-300',
  },
  absent: {
    label: 'Absent',
    short: 'A',
    textClass: 'text-rose-600 dark:text-rose-400',
    dotClass: 'bg-rose-500',
    chipActiveClass:
      'bg-rose-600 text-white border-rose-500 shadow-sm shadow-rose-600/25',
    calendarClass:
      'bg-rose-500/14 border-rose-500/35 text-rose-700 dark:text-rose-300',
    matrixClass: 'bg-rose-500/20 text-rose-700 dark:text-rose-300',
  },
  late: {
    label: 'Late',
    short: 'Lt',
    textClass: 'text-amber-600 dark:text-amber-400',
    dotClass: 'bg-amber-500',
    chipActiveClass:
      'bg-amber-500 text-slate-950 border-amber-400 shadow-sm shadow-amber-500/25',
    calendarClass:
      'bg-amber-500/14 border-amber-500/35 text-amber-700 dark:text-amber-300',
    matrixClass: 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
  },
  leave: {
    label: 'Leave',
    short: 'L',
    textClass: 'text-sky-600 dark:text-sky-400',
    dotClass: 'bg-sky-500',
    chipActiveClass:
      'bg-sky-600 text-white border-sky-500 shadow-sm shadow-sky-600/25',
    calendarClass:
      'bg-sky-500/14 border-sky-500/35 text-sky-700 dark:text-sky-300',
    matrixClass: 'bg-sky-500/18 text-sky-700 dark:text-sky-300',
  },
};
