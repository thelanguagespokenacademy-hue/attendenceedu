import React, { useMemo, useState } from 'react';
import { Send } from 'lucide-react';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import {
  addDaysISO,
  formatDisplayDate,
  formatRelativeTime,
  getTodayISO,
} from '../../lib/dateUtils';
import { EmptyState, ErrorBanner } from '../../components/ui/Primitives';

export function StudentLeavePage() {
  const { currentStudent, scoped, submitLeaveRequest } = useAcademy();
  const { toast } = useToast();
  const today = getTodayISO();

  const [fromDate, setFromDate] = useState(addDaysISO(today, 1));
  const [toDate, setToDate] = useState(addDaysISO(today, 1));
  const [parentContact, setParentContact] = useState(currentStudent?.parentPhone || '');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const myRequests = useMemo(() => {
    if (!currentStudent) return [];
    return scoped.leaveRequests
      .filter((l) => l.studentId === currentStudent.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [scoped.leaveRequests, currentStudent]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = submitLeaveRequest(fromDate, toDate, reason, parentContact);
    if (!res.ok) {
      setError(res.error || 'Could not submit leave request.');
      return;
    }
    setReason('');
    toast({
      variant: 'success',
      title: 'Leave request submitted',
      description: 'Sent to your class teacher for approval. Once approved, attendance auto-updates to Leave.',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Leave Requests
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Submit a parent-verified leave application and track teacher approval in real time.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
            Apply for Leave
          </h2>
          {error && <ErrorBanner message={error} />}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="lv-from" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                From Date
              </label>
              <input
                id="lv-from"
                type="date"
                min={today}
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  if (e.target.value > toDate) setToDate(e.target.value);
                }}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label htmlFor="lv-to" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                To Date
              </label>
              <input
                id="lv-to"
                type="date"
                min={fromDate}
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="lv-phone" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Parent WhatsApp / Phone
            </label>
            <input
              id="lv-phone"
              type="tel"
              value={parentContact}
              onChange={(e) => setParentContact(e.target.value)}
              placeholder="+92 300 XXXXXXX"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label htmlFor="lv-reason" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Reason for Leave
            </label>
            <textarea
              id="lv-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Briefly state the reason (e.g. fever, doctor appointment, family event)…"
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-emerald-500 resize-none"
            />
          </div>

          <button
            type="submit"
            className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            Submit Leave Request
          </button>
        </form>

        <section className="lg:col-span-7 space-y-3">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white px-1">
            Application History ({myRequests.length})
          </h2>

          {myRequests.length === 0 ? (
            <EmptyState
              icon={<Send className="w-5 h-5" />}
              title="No leave applications yet"
              description="Submit your first request using the form. Status updates appear here as soon as your teacher responds."
            />
          ) : (
            myRequests.map((req) => {
              const tone =
                req.status === 'approved'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : req.status === 'rejected'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-amber-600 dark:text-amber-400';

              return (
                <article
                  key={req.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                      {req.fromDate === req.toDate
                        ? formatDisplayDate(req.fromDate)
                        : `${formatDisplayDate(req.fromDate)} → ${formatDisplayDate(req.toDate)}`}
                    </p>
                    <span className={`text-xs font-semibold capitalize ${tone}`}>
                      {req.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {req.reason}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Submitted {formatRelativeTime(req.createdAt)} · Parent: {req.parentContact}
                  </p>
                  {req.reviewedByName && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                      Reviewed by <strong>{req.reviewedByName}</strong>
                      {req.reviewNote ? ` — “${req.reviewNote}”` : ''}
                    </p>
                  )}
                </article>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
