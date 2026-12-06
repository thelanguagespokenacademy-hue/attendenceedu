import type { AlertLanguage } from '../types/domain';
import { formatDisplayDate } from './dateUtils';

export function normalizePakistanWhatsApp(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0')) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `92${digits}`;
  return digits;
}

interface AbsentTemplateParams {
  academyName: string;
  academyUrduName: string;
  parentName: string;
  studentName: string;
  rollNo: string;
  className: string;
  dateISO: string;
  remark?: string;
}

export function buildAbsentMessage(
  params: AbsentTemplateParams,
  language: AlertLanguage
): string {
  const dateLabel = formatDisplayDate(params.dateISO);
  const note = params.remark ? `\nNote: ${params.remark}` : '';

  if (language === 'roman_urdu') {
    return (
      `Assalam-o-Alaikum ${params.parentName},\n` +
      `Itla di jati hai ke aap ka bacha/bachi *${params.studentName}* (Roll #${params.rollNo}, ${params.className}) aaj *${dateLabel}* ko *${params.academyName}* mein ghair-hazir (Absent) hai.` +
      `${params.remark ? `\nNote: ${params.remark}` : ''}\n` +
      `Barah-e-karam ghair-hazri ki wajah academy office ko muttala farma dein.\n` +
      `Shukriya,\n${params.academyName}`
    );
  }

  if (language === 'urdu') {
    return (
      `السلام علیکم ${params.parentName}،\n` +
      `اطلاع دی جاتی ہے کہ طالب علم *${params.studentName}* (رول نمبر ${params.rollNo}، ${params.className}) آج *${dateLabel}* کو *${params.academyUrduName}* میں غیر حاضر ہے۔\n` +
      `براہِ کرم غیر حاضری کی وجہ اکیڈمی آفس کو مطلع فرمائیں۔\n` +
      `شکریہ — ${params.academyUrduName}`
    );
  }

  return (
    `Assalam-o-Alaikum ${params.parentName},\n` +
    `This is to inform you that *${params.studentName}* (Roll #${params.rollNo}, ${params.className}) was marked *ABSENT* today (${dateLabel}) at *${params.academyName}*.` +
    `${note}\n` +
    `Kindly inform the academy office regarding the reason for absence.\n` +
    `Regards,\n${params.academyName}`
  );
}

export function buildLowAttendanceMessage(params: {
  academyName: string;
  parentName: string;
  studentName: string;
  rollNo: string;
  className: string;
  attendancePct: number;
  minPct: number;
}): string {
  return (
    `Assalam-o-Alaikum ${params.parentName},\n` +
    `Attendance Notice from *${params.academyName}*: *${params.studentName}* (Roll #${params.rollNo}, ${params.className}) currently has *${params.attendancePct}%* attendance, which is below the required *${params.minPct}%* minimum.\n` +
    `Please ensure regular class attendance to stay on track for upcoming tests.\n` +
    `Regards,\n${params.academyName}`
  );
}

export function buildFeeReminderMessage(
  params: {
    academyName: string;
    academyUrduName: string;
    parentName: string;
    studentName: string;
    rollNo: string;
    invoiceNo: string;
    monthLabel: string;
    pendingPKR: number;
    dueDateISO: string;
    overdue: boolean;
  },
  language: AlertLanguage
): string {
  const due = formatDisplayDate(params.dueDateISO);
  const amountText = `PKR ${params.pendingPKR.toLocaleString('en-PK')}`;

  if (language === 'roman_urdu') {
    return (
      `Assalam-o-Alaikum ${params.parentName},\n` +
      `*${params.academyName}* ki taraf se yad-dihani: *${params.studentName}* (Roll #${params.rollNo}) ki ${params.monthLabel} ki mahana fee *${amountText}* (Challan #${params.invoiceNo}) ${
        params.overdue ? `due date (${due}) se guzar chuki hai` : `ki aakhri tareekh *${due}* hai`
      }.\n` +
      `Aap Cash, JazzCash, Easypaisa ya Bank ke zariye jama karwa sakte hain.\nShukriya!`
    );
  }

  if (language === 'urdu') {
    return (
      `السلام علیکم ${params.parentName}،\n` +
      `*${params.academyUrduName}* کی جانب سے فیس کی یاددہانی: طالب علم *${params.studentName}* (رول نمبر ${params.rollNo}) کی ${params.monthLabel} کی واجب الادا فیس *${amountText}* ہے۔ آخری تاریخ *${due}* ہے۔\n` +
      `براہِ کرم مقررہ وقت پر فیس جمع کروائیں۔ شکریہ`
    );
  }

  return (
    `Assalam-o-Alaikum ${params.parentName},\n` +
    `${params.overdue ? 'OVERDUE ' : ''}Fee Reminder from *${params.academyName}*:\n` +
    `Student: *${params.studentName}* (Roll #${params.rollNo})\n` +
    `Invoice #${params.invoiceNo} (${params.monthLabel}) — Pending Balance: *${amountText}*\n` +
    `Due Date: ${due}. Payment accepted via Cash, JazzCash, Easypaisa, or Bank Transfer.\n` +
    `Regards,\n${params.academyName}`
  );
}

export function buildResultMessage(params: {
  academyName: string;
  parentName: string;
  studentName: string;
  rollNo: string;
  testTitle: string;
  subjectName: string;
  obtained: number;
  total: number;
  grade: string;
  remark?: string;
}): string {
  const pct = params.total > 0 ? Math.round((params.obtained / params.total) * 100) : 0;
  return (
    `Assalam-o-Alaikum ${params.parentName},\n` +
    `Test Result Update from *${params.academyName}*:\n` +
    `*${params.studentName}* (Roll #${params.rollNo}) scored *${params.obtained}/${params.total}* (${pct}% · Grade ${params.grade}) in *${params.subjectName} — ${params.testTitle}*.` +
    `${params.remark ? `\nTeacher Remark: ${params.remark}` : ''}\n` +
    `Regards,\n${params.academyName}`
  );
}

export function buildHomeworkMissedMessage(params: {
  academyName: string;
  parentName: string;
  studentName: string;
  rollNo: string;
  homeworkTitle: string;
  dueDateISO: string;
}): string {
  return (
    `Assalam-o-Alaikum ${params.parentName},\n` +
    `Academic Update from *${params.academyName}*: *${params.studentName}* (Roll #${params.rollNo}) has not yet submitted homework "*${params.homeworkTitle}*" (Due: ${formatDisplayDate(params.dueDateISO)}).\n` +
    `Kindly encourage completion by the next lecture.\nRegards,\n${params.academyName}`
  );
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const normalized = normalizePakistanWhatsApp(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
