import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Download, ExternalLink, Plus, QrCode } from 'lucide-react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import { formatDisplayDate } from '../../lib/dateUtils';
import { downloadCertificatePDF } from '../../lib/exporters';
import type { CertificateCategory, CertificateItem } from '../../types/domain';
import { EmptyState } from '../../components/ui/Primitives';

export function QrThumbnail({ value, size = 76 }: { value: string; size?: number }) {
  const [src, setSrc] = useState<string>('');
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, { width: size * 2, margin: 1 })
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!src) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
      >
        <QrCode className="w-5 h-5 text-slate-400" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={`QR verification ${value}`}
      width={size}
      height={size}
      className="rounded-lg bg-white p-1 border border-slate-200"
    />
  );
}

export function AdminCertificatesPage() {
  const { scoped, currentUser, issueCertificate } = useAcademy();
  const { toast } = useToast();

  const [studentId, setStudentId] = useState(scoped.students[0]?.id || '');
  const [category, setCategory] = useState<CertificateCategory>('achievement');
  const [title, setTitle] = useState('Certificate of Academic Excellence');
  const [remarks, setRemarks] = useState('For outstanding academic discipline and consistent scores.');
  const [signatureName, setSignatureName] = useState(currentUser?.name || 'Principal');
  const [signatureTitle, setSignatureTitle] = useState('Principal & Director');

  const handleIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) return;
    const res = issueCertificate({
      studentId,
      category,
      title,
      remarks,
      signatureName,
      signatureTitle,
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Issue failed', description: res.error });
      return;
    }
    toast({
      variant: 'success',
      title: 'Certificate issued with live QR code',
      description: `Verification ID: ${res.certificate?.qrCode}`,
    });
  };

  const handleDownloadPdf = async (cert: CertificateItem) => {
    if (!scoped.academy) return;
    const stu = scoped.students.find((s) => s.id === cert.studentId);
    const cls = scoped.classes.find((c) => c.id === stu?.classId);
    const origin = window.location.origin;
    const verifyUrl = `${origin}/verify/${encodeURIComponent(cert.qrCode)}`;
    const catLabel =
      cert.category === 'attendance'
        ? 'Regular Attendance Award'
        : cert.category === 'completion'
        ? 'Course Completion Certificate'
        : 'Merit & Achievement Award';

    await downloadCertificatePDF({
      academy: scoped.academy,
      qrCode: cert.qrCode,
      verifyUrl,
      title: cert.title,
      categoryLabel: catLabel,
      studentName: stu?.name || cert.studentName || 'Student',
      rollNo: stu?.rollNo || cert.rollNo || '—',
      className: cls ? `${cls.name} (${cls.section})` : cert.className || 'Class',
      issuedAt: cert.issuedAt,
      remarks: cert.remarks,
      signatureName: cert.signatureName || currentUser?.name || 'Principal',
      signatureTitle: cert.signatureTitle || 'Principal',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Certificates & QR Verification
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Issue branded course completion, achievement, and attendance certificates with scannable public verification QR codes.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleIssue}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4 text-xs"
        >
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
            <Award className="w-4 h-4 text-indigo-500" />
            Generate New Certificate
          </h2>

          <div>
            <label className="block text-slate-500 mb-1">Student</label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            >
              {scoped.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.rollNo})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Certificate Category</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'completion', label: 'Completion' },
                  { id: 'achievement', label: 'Achievement' },
                  { id: 'attendance', label: 'Attendance' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategory(cat.id);
                    setTitle(
                      cat.id === 'completion'
                        ? 'Course Completion Certificate'
                        : cat.id === 'attendance'
                        ? '100% Regular Attendance Honor'
                        : 'Certificate of Academic Excellence'
                    );
                  }}
                  className={`py-2 px-2 rounded-xl border font-semibold ${
                    category === cat.id
                      ? 'bg-indigo-600 border-indigo-500 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Award Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            />
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Citation / Remarks</label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-500 mb-1">Authorized Signatory</label>
              <input
                type="text"
                value={signatureName}
                onChange={(e) => setSignatureName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Designation</label>
              <input
                type="text"
                value={signatureTitle}
                onChange={(e) => setSignatureTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={!studentId}
            className="w-full h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Issue QR-Verified Certificate
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          {scoped.certificates.length === 0 ? (
            <EmptyState
              icon={<Award className="w-5 h-5" />}
              title="No certificates issued yet"
              description="Issue your first student certificate on the left to generate a live QR code and PDF."
            />
          ) : (
            scoped.certificates.map((cert) => {
              const stu = scoped.students.find((s) => s.id === cert.studentId);
              const verifyPath = `/verify/${encodeURIComponent(cert.qrCode)}`;
              const fullVerifyUrl = `${window.location.origin}${verifyPath}`;
              return (
                <article
                  key={cert.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <QrThumbnail value={fullVerifyUrl} size={74} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span className="font-mono">{cert.qrCode}</span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-950 dark:text-white mt-0.5 truncate">
                        {cert.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Awarded to <strong className="text-slate-900 dark:text-slate-200">{stu?.name || cert.studentName}</strong> ({stu?.rollNo || cert.rollNo}) · Issued {formatDisplayDate(cert.issuedAt)}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Signed by {cert.signatureName || 'Principal'} ({cert.signatureTitle || 'Academy Head'})
                      </p>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-end gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleDownloadPdf(cert)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download PDF
                    </button>
                    <Link
                      to={verifyPath}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
                    >
                      Verify page <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
