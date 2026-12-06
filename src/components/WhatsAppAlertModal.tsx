import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, ExternalLink, MessageCircle, X } from 'lucide-react';
import type { AbsentAlert, AlertLanguage } from '../types/domain';
import { useAcademy } from '../context/AcademyContext';
import { useToast } from '../context/ToastContext';
import { buildAbsentMessage, buildWhatsAppLink } from '../lib/whatsapp';
import { formatDisplayDate } from '../lib/dateUtils';

interface WhatsAppAlertModalProps {
  open: boolean;
  onClose: () => void;
  alerts: AbsentAlert[];
  title?: string;
  subtitle?: string;
}

const LANGUAGES: Array<{ key: AlertLanguage; label: string }> = [
  { key: 'english', label: 'English' },
  { key: 'roman_urdu', label: 'Roman Urdu' },
  { key: 'urdu', label: 'اردو' },
];

export function WhatsAppAlertModal({
  open,
  onClose,
  alerts,
  title = 'Auto Absent Parent Alerts',
  subtitle = 'Attendance saved. Send WhatsApp notifications to parents of absent students.',
}: WhatsAppAlertModalProps) {
  const { scoped, markAbsentAlertSent } = useAcademy();
  const { toast } = useToast();
  const [language, setLanguage] = useState<AlertLanguage>('english');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sentLocalIds, setSentLocalIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (open) {
      setSentLocalIds(new Set());
    }
  }, [open]);

  if (!open || !scoped.academy) return null;

  const academy = scoped.academy;

  const getMessage = (alert: AbsentAlert) => {
    const stu = scoped.students.find((s) => s.id === alert.studentId);
    const cls = scoped.classes.find((c) => c.id === alert.classId);
    const rec = scoped.attendance.find(
      (r) => r.studentId === alert.studentId && r.date === alert.date
    );
    return buildAbsentMessage(
      {
        academyName: academy.name,
        academyUrduName: academy.urduName,
        parentName: alert.parentName,
        studentName: stu?.name || 'Student',
        rollNo: stu?.rollNo || '—',
        className: cls ? `${cls.name} (${cls.section})` : 'Class',
        dateISO: alert.date,
        remark: rec?.remark,
      },
      language
    );
  };

  const handleCopy = async (alert: AbsentAlert, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(alert.id);
      toast({ variant: 'info', title: 'Message copied to clipboard' });
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      toast({ variant: 'error', title: 'Clipboard unavailable' });
    }
  };

  const handleMarkSent = (alertId: string, studentName: string) => {
    markAbsentAlertSent(alertId, language);
    setSentLocalIds((prev) => new Set(prev).add(alertId));
    toast({
      variant: 'success',
      title: 'WhatsApp alert logged as sent',
      description: `Parent notification recorded for ${studentName}.`,
    });
  };

  const handleMarkAllSent = () => {
    let count = 0;
    alerts.forEach((a) => {
      const live = scoped.absentAlerts.find((x) => x.id === a.id);
      const isAlreadySent = live?.status === 'sent' || sentLocalIds.has(a.id);
      if (!isAlreadySent) {
        markAbsentAlertSent(a.id, language);
        count += 1;
      }
    });
    if (count > 0) {
      setSentLocalIds(new Set(alerts.map((a) => a.id)));
      toast({
        variant: 'success',
        title: `Marked ${count} alert${count > 1 ? 's' : ''} as sent`,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-alert-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="wa-alert-title"
                className="text-base font-semibold text-slate-950 dark:text-white"
              >
                {title}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Language Segmented Selector */}
        <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/50">
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {alerts.length} absent student{alerts.length === 1 ? '' : 's'} queued
          </span>
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/90 gap-1">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.key}
                type="button"
                onClick={() => setLanguage(lang.key)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  language === lang.key
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>

        {/* Alerts List */}
        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-slate-200 dark:divide-slate-800">
          {alerts.map((alert) => {
            const stu = scoped.students.find((s) => s.id === alert.studentId);
            const cls = scoped.classes.find((c) => c.id === alert.classId);
            const live = scoped.absentAlerts.find((x) => x.id === alert.id);
            const isSent = live?.status === 'sent' || sentLocalIds.has(alert.id);
            const message = getMessage(alert);
            const waHref = buildWhatsAppLink(alert.parentPhone, message);

            return (
              <div key={alert.id} className="py-4 first:pt-1 last:pb-1 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {stu?.name || 'Student'}{' '}
                      <span className="font-mono text-xs font-normal text-slate-500 dark:text-slate-400">
                        · {stu?.rollNo}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {cls?.name} · Parent: {alert.parentName} · {alert.parentPhone} ·{' '}
                      {formatDisplayDate(alert.date)}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold inline-flex items-center gap-1 ${
                      isSent
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {isSent && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {isSent ? 'Sent' : 'Queued'}
                  </span>
                </div>

                <pre
                  dir={language === 'urdu' ? 'rtl' : 'ltr'}
                  className={`whitespace-pre-wrap rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed ${
                    language === 'urdu' ? 'font-urdu text-right text-[13px]' : 'font-sans'
                  }`}
                >
                  {message}
                </pre>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleMarkSent(alert.id, stu?.name || 'student')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Open WhatsApp</span>
                    <ExternalLink className="w-3 h-3 opacity-80" />
                  </a>

                  <button
                    type="button"
                    onClick={() => handleCopy(alert, message)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    {copiedId === alert.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy text</span>
                      </>
                    )}
                  </button>

                  {!isSent && (
                    <button
                      type="button"
                      onClick={() => handleMarkSent(alert.id, stu?.name || 'student')}
                      className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 px-2 py-1.5 ml-auto transition-colors whitespace-nowrap"
                    >
                      Mark logged
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/40">
          <button
            type="button"
            onClick={handleMarkAllSent}
            className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline underline-offset-4"
          >
            Mark all as sent
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
