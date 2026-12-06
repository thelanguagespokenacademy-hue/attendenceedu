import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Search, ShieldAlert } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import { formatDisplayDate } from '../lib/dateUtils';
import { fsVerifyCertificateCode } from '../lib/firestoreSync';
import type { CertificateItem } from '../types/domain';
import { EduLinkMark, ThemeToggle } from '../components/ui/Primitives';

interface ResolvedCertSummary {
  certificate: CertificateItem;
  studentName: string;
  rollNo: string;
  className: string;
  academyName: string;
}

export function VerifyCertificatePage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { verifyCertificateCode } = useAcademy();
  const [query, setQuery] = useState(code);
  const [cloudMatch, setCloudMatch] = useState<ResolvedCertSummary | null>(null);
  const [checkingCloud, setCheckingCloud] = useState(false);

  const localMatch = code ? verifyCertificateCode(code) : null;

  useEffect(() => {
    setQuery(code);
    if (!code) {
      setCloudMatch(null);
      return;
    }
    let active = true;
    setCheckingCloud(true);
    fsVerifyCertificateCode(code)
      .then((cert) => {
        if (!active) return;
        if (cert) {
          setCloudMatch({
            certificate: cert,
            studentName: cert.studentName || 'Verified Student',
            rollNo: cert.rollNo || '—',
            className: cert.className || '—',
            academyName: cert.academyName || 'EduLink Academy',
          });
        } else {
          setCloudMatch(null);
        }
      })
      .catch(() => {
        if (active) setCloudMatch(null);
      })
      .finally(() => {
        if (active) setCheckingCloud(false);
      });
    return () => {
      active = false;
    };
  }, [code]);

  const match = cloudMatch || localMatch;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    navigate(`/verify/${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#060913] text-slate-900 dark:text-slate-100">
      <header className="w-full max-w-3xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to EduLink</span>
        </Link>
        <div className="inline-flex items-center gap-2">
          <EduLinkMark size="sm" />
          <span className="text-sm font-semibold">Certificate Verification</span>
        </div>
        <ThemeToggle />
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-7 sm:p-9">
          <h1 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
            Public Certificate Lookup
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Verify any EduLink QR code against Firestore records. Sample code: <span className="font-mono text-emerald-600 dark:text-emerald-400">BSA-2026-ATT-002</span>.
          </p>

          <form onSubmit={handleSearch} className="mt-5 flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter certificate code (e.g. BSA-2026-ATT-002)"
              className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-sm font-mono outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              Verify
            </button>
          </form>

          {code && checkingCloud && !match && (
            <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
              Checking Firestore registry…
            </p>
          )}

          {code && match && (
            <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-5 h-5" />
                <span className="text-sm font-semibold">Authentic Certificate Verified</span>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Certificate Code</dt>
                  <dd className="font-mono font-semibold mt-0.5">{match.certificate.qrCode}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Issued On</dt>
                  <dd className="font-medium mt-0.5 tabular-nums">
                    {formatDisplayDate(match.certificate.issuedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Student Name</dt>
                  <dd className="font-semibold mt-0.5">{match.studentName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Roll No & Class</dt>
                  <dd className="mt-0.5">
                    {match.rollNo} · {match.className}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Award Title</dt>
                  <dd className="font-medium mt-0.5">{match.certificate.title}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Issuing Academy</dt>
                  <dd className="font-medium mt-0.5">{match.academyName}</dd>
                </div>
              </dl>
            </div>
          )}

          {code && !checkingCloud && !match && (
            <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 flex items-start gap-3 text-rose-600 dark:text-rose-400">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Certificate not found</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  No verified record matches <span className="font-mono">{code}</span>.
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
