import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Academy } from '../types/domain';
import { formatDisplayDate, getTodayISO } from './dateUtils';

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCSV(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | undefined | null>>
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  // UTF-8 BOM ensures clean Excel opening for names/currency
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

interface PdfReportOptions {
  academy: Academy;
  title: string;
  subtitle: string;
  summaryItems: Array<{ label: string; value: string }>;
  headers: string[];
  rows: Array<Array<string | number>>;
  filename: string;
  orientation?: 'portrait' | 'landscape';
}

export function downloadAttendancePDF(opts: PdfReportOptions): void {
  const doc = new jsPDF({
    orientation: opts.orientation || 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 36;

  // Header band
  doc.setFillColor(15, 23, 42); // deep slate
  doc.rect(0, 0, pageWidth, 82, 'F');

  // Crest box
  doc.setFillColor(99, 102, 241); // indigo accent
  doc.roundedRect(margin, 20, 42, 42, 8, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(opts.academy.logoInitials, margin + 21, 46, { align: 'center' });

  // Academy title
  doc.setFontSize(16);
  doc.text(opts.academy.name, margin + 54, 37);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${opts.academy.address}  |  ${opts.academy.phone}  |  Session ${opts.academy.session}`,
    margin + 54,
    52
  );
  doc.text(`Generated via EduLink on ${formatDisplayDate(getTodayISO())}`, margin + 54, 65);

  // Report title
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(opts.title, margin, 110);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(opts.subtitle, margin, 125);

  // Summary strip
  const boxTop = 140;
  const count = opts.summaryItems.length;
  if (count > 0) {
    const gap = 10;
    const boxW = (pageWidth - margin * 2 - gap * (count - 1)) / count;
    opts.summaryItems.forEach((item, idx) => {
      const x = margin + idx * (boxW + gap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(x, boxTop, boxW, 44, 6, 6, 'FD');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'normal');
      doc.text(item.label, x + 10, boxTop + 16);
      doc.setFontSize(13);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.text(item.value, x + 10, boxTop + 34);
    });
  }

  autoTable(doc, {
    startY: count > 0 ? boxTop + 58 : 142,
    head: [opts.headers],
    body: opts.rows.map((r) => r.map((c) => String(c))),
    margin: { left: margin, right: margin, bottom: 56 },
    styles: {
      fontSize: opts.orientation === 'landscape' ? 7 : 8.5,
      cellPadding: opts.orientation === 'landscape' ? 3 : 5.5,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    didParseCell(data) {
      if (data.section === 'body') {
        const val = String(data.cell.raw || '').trim();
        if (val === 'Absent' || val === 'A') {
          data.cell.styles.textColor = [190, 18, 60];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'Present' || val === 'P') {
          data.cell.styles.textColor = [4, 120, 87];
        } else if (val === 'Late' || val === 'Lt') {
          data.cell.styles.textColor = [180, 83, 9];
        } else if (val === 'Leave' || val === 'L') {
          data.cell.styles.textColor = [3, 105, 161];
        }
      }
    },
    didDrawPage() {
      const pageNum = doc.getNumberOfPages();
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, pageHeight - 36, pageWidth - margin, pageHeight - 36);
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`${opts.academy.name} · Official Attendance Report`, margin, pageHeight - 21);
      doc.text('Authorized Signature: ______________________', pageWidth / 2 - 75, pageHeight - 21);
      doc.text(`Page ${pageNum}`, pageWidth - margin, pageHeight - 21, { align: 'right' });
    },
  });

  doc.save(opts.filename.endsWith('.pdf') ? opts.filename : `${opts.filename}.pdf`);
}

export function downloadInvoicePDF(params: {
  academy: Academy;
  invoiceNo: string;
  monthLabel: string;
  dueDate: string;
  status: string;
  studentName: string;
  rollNo: string;
  className: string;
  parentName: string;
  parentPhone: string;
  tuitionPKR: number;
  admissionFeePKR: number;
  discountPKR: number;
  amountPKR: number;
  paidPKR: number;
}): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFillColor(99, 102, 241);
  doc.roundedRect(margin, 22, 44, 44, 8, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(params.academy.logoInitials, margin + 22, 50, { align: 'center' });

  doc.setFontSize(17);
  doc.text(params.academy.name, margin + 58, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(`${params.academy.address} · ${params.academy.phone}`, margin + 58, 56);
  doc.text(`Official Monthly Fee Challan · Session ${params.academy.session}`, margin + 58, 70);

  // Invoice header badge
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(`FEE INVOICE #${params.invoiceNo}`, margin, 122);
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.text(`Billing Month: ${params.monthLabel}   |   Due Date: ${formatDisplayDate(params.dueDate)}   |   Status: ${params.status.toUpperCase()}`, margin, 140);

  // Student info card
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, 156, pageWidth - margin * 2, 74, 8, 8, 'FD');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Student: ${params.studentName} (${params.rollNo})`, margin + 14, 178);
  doc.setFont('helvetica', 'normal');
  doc.text(`Class / Section: ${params.className}`, margin + 14, 196);
  doc.text(`Parent / Guardian: ${params.parentName} (${params.parentPhone})`, margin + 14, 214);

  const pendingPKR = Math.max(0, params.amountPKR - params.paidPKR);

  autoTable(doc, {
    startY: 250,
    head: [['Fee Component', 'Amount (PKR)']],
    body: [
      ['Monthly Tuition Fee', `PKR ${params.tuitionPKR.toLocaleString('en-PK')}`],
      ...(params.admissionFeePKR > 0
        ? [['Admission / Registration Fee', `PKR ${params.admissionFeePKR.toLocaleString('en-PK')}`]]
        : []),
      ...(params.discountPKR > 0
        ? [['Scholarship / Sibling Discount', `- PKR ${params.discountPKR.toLocaleString('en-PK')}`]]
        : []),
      ['Total Net Payable', `PKR ${params.amountPKR.toLocaleString('en-PK')}`],
      ['Amount Paid', `PKR ${params.paidPKR.toLocaleString('en-PK')}`],
      ['Remaining Balance', `PKR ${pendingPKR.toLocaleString('en-PK')}`],
    ],
    margin: { left: margin, right: margin },
    styles: { fontSize: 10, cellPadding: 8, textColor: [30, 41, 59] },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
  });

  const endY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 440) + 28;
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Payment Channels: Cash at Academy Office · JazzCash / Easypaisa · Bank Transfer', margin, endY);
  doc.text(`WhatsApp Fee Desk: ${params.academy.whatsapp} · Generated via EduLink`, margin, endY + 16);

  doc.save(`EduLink_Invoice_${params.invoiceNo}.pdf`);
}

export function downloadReceiptPDF(params: {
  academy: Academy;
  receiptNo: string;
  invoiceNo: string;
  studentName: string;
  rollNo: string;
  className: string;
  amountPKR: number;
  method: string;
  referenceNo?: string;
  paidAt: string;
  receivedByName: string;
}): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a5' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 28;

  doc.setFillColor(4, 120, 87);
  doc.rect(0, 0, pageWidth, 66, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(params.academy.name, margin, 28);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`OFFICIAL FEE RECEIPT · #${params.receiptNo}`, margin, 46);

  autoTable(doc, {
    startY: 86,
    head: [['Receipt Field', 'Details']],
    body: [
      ['Receipt Number', params.receiptNo],
      ['Against Invoice', params.invoiceNo],
      ['Student Name', `${params.studentName} (${params.rollNo})`],
      ['Class', params.className],
      ['Amount Received', `PKR ${params.amountPKR.toLocaleString('en-PK')}`],
      ['Payment Method', params.method.toUpperCase()],
      ['Reference / Trx ID', params.referenceNo || 'Office Cash Counter'],
      ['Date', formatDisplayDate(params.paidAt.slice(0, 10))],
      ['Received By', params.receivedByName],
    ],
    margin: { left: margin, right: margin },
    styles: { fontSize: 9.5, cellPadding: 7 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
  });

  doc.save(`EduLink_Receipt_${params.receiptNo}.pdf`);
}

export async function downloadCertificatePDF(params: {
  academy: Academy;
  qrCode: string;
  verifyUrl: string;
  title: string;
  categoryLabel: string;
  studentName: string;
  rollNo: string;
  className: string;
  issuedAt: string;
  remarks?: string;
  signatureName: string;
  signatureTitle: string;
}): Promise<void> {
  const QRCode = await import('qrcode');
  const qrDataUrl = await QRCode.toDataURL(params.verifyUrl, {
    width: 240,
    margin: 1,
    color: { dark: '#0f172a', light: '#ffffff' },
  });

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();

  // Outer frame
  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, w, h, 'F');
  doc.setDrawColor(67, 56, 202);
  doc.setLineWidth(6);
  doc.rect(24, 24, w - 48, h - 48);
  doc.setDrawColor(199, 210, 254);
  doc.setLineWidth(1.5);
  doc.rect(34, 34, w - 68, h - 68);

  // Crest & Academy Name
  doc.setFillColor(67, 56, 202);
  doc.roundedRect(w / 2 - 24, 54, 48, 48, 10, 10, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(params.academy.logoInitials, w / 2, 84, { align: 'center' });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(22);
  doc.text(params.academy.name.toUpperCase(), w / 2, 130, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`${params.academy.city} · Session ${params.academy.session}`, w / 2, 148, { align: 'center' });

  // Category & Certificate Title
  doc.setTextColor(67, 56, 202);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(params.categoryLabel.toUpperCase(), w / 2, 184, { align: 'center' });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(26);
  doc.text(params.title, w / 2, 218, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(71, 85, 105);
  doc.text('This certificate is proudly presented to', w / 2, 254, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(28);
  doc.setTextColor(15, 23, 42);
  doc.text(params.studentName, w / 2, 294, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(71, 85, 105);
  doc.text(`Roll No: ${params.rollNo}   |   Class: ${params.className}`, w / 2, 320, { align: 'center' });

  if (params.remarks) {
    doc.setFontSize(11);
    doc.text(params.remarks, w / 2, 352, { align: 'center', maxWidth: w - 200 });
  }

  // Signature block (left) & QR verification (right)
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(1);
  doc.line(80, h - 108, 250, h - 108);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(params.signatureName, 165, h - 90, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(params.signatureTitle, 165, h - 76, { align: 'center' });

  // Issue date (center)
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Issued on ${formatDisplayDate(params.issuedAt)}`, w / 2, h - 90, { align: 'center' });
  doc.setFont('courier', 'bold');
  doc.text(`Verification ID: ${params.qrCode}`, w / 2, h - 74, { align: 'center' });

  // QR Image (right)
  doc.addImage(qrDataUrl, 'PNG', w - 164, h - 156, 86, 86);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Scan to verify online', w - 121, h - 60, { align: 'center' });

  doc.save(`EduLink_Certificate_${params.qrCode}.pdf`);
}

export function downloadSalarySlipPDF(params: {
  academy: Academy;
  teacherName: string;
  employeeCode: string;
  qualification: string;
  monthLabel: string;
  baseSalaryPKR: number;
  bonusPKR: number;
  deductionPKR: number;
  netPayPKR: number;
  status: string;
  method: string;
}): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 82, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(params.academy.name, margin, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`FACULTY MONTHLY SALARY SLIP · ${params.monthLabel}`, margin, 56);

  autoTable(doc, {
    startY: 112,
    head: [['Payroll Component', 'Details / Amount (PKR)']],
    body: [
      ['Faculty Name', `${params.teacherName} (${params.employeeCode})`],
      ['Qualification', params.qualification],
      ['Salary Month', params.monthLabel],
      ['Basic Monthly Salary', `PKR ${params.baseSalaryPKR.toLocaleString('en-PK')}`],
      ['Bonus / Extra Lectures', `PKR ${params.bonusPKR.toLocaleString('en-PK')}`],
      ['Absence / Leave Deductions', `- PKR ${params.deductionPKR.toLocaleString('en-PK')}`],
      ['Net Payable Salary', `PKR ${params.netPayPKR.toLocaleString('en-PK')}`],
      ['Payout Status & Method', `${params.status.toUpperCase()} (${params.method.toUpperCase()})`],
    ],
    margin: { left: margin, right: margin },
    styles: { fontSize: 10, cellPadding: 8 },
    headStyles: { fillColor: [14, 116, 144], textColor: [255, 255, 255] },
  });

  doc.save(`EduLink_SalarySlip_${params.employeeCode}_${params.monthLabel.replace(/\s+/g, '_')}.pdf`);
}
