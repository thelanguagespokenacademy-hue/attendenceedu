import React, { useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { ActivityLog } from '../../types/domain';
import { useAcademy } from '../../context/AcademyContext';
import { formatDisplayDate, formatTimeShort } from '../../lib/dateUtils';
import { getRoleLabel } from '../../lib/firebaseConfig';
import { EmptyState } from '../../components/ui/Primitives';

type ModuleFilter = 'all' | ActivityLog['module'];

export function AdminActivityLogPage() {
  const { scoped } = useAcademy();
  const [moduleFilter, setModuleFilter] = useState<ModuleFilter>('all');

  const logs = useMemo(() => {
    return scoped.activityLogs.filter((l) =>
      moduleFilter === 'all' ? true : l.module === moduleFilter
    );
  }, [scoped.activityLogs, moduleFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Activity Audit Log
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Tenant-scoped trail of attendance saves, admin overrides, leave approvals, and WhatsApp alerts for{' '}
            <span className="font-mono text-xs">{scoped.academy?.id}</span>.
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/60 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1 overflow-x-auto no-scrollbar">
          {(['all', 'admissions', 'faculty', 'attendance', 'leave', 'alert', 'auth'] as ModuleFilter[]).map((mod) => (
            <button
              key={mod}
              type="button"
              onClick={() => setModuleFilter(mod)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                moduleFilter === mod
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {mod}
            </button>
          ))}
        </div>
      </div>

      {logs.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="w-5 h-5" />}
          title="No log entries in this category"
          description="Actions performed by admins, teachers, and students will appear here automatically."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-medium">
                  <th className="py-3.5 px-6">Time</th>
                  <th className="py-3.5 px-4">Actor</th>
                  <th className="py-3.5 px-4">Module</th>
                  <th className="py-3.5 px-4">Action</th>
                  <th className="py-3.5 px-6">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/25"
                  >
                    <td className="py-3 px-6 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                      {formatDisplayDate(log.timestamp.slice(0, 10))} ·{' '}
                      {formatTimeShort(log.timestamp)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {log.actorName}
                      </span>{' '}
                      <span className="text-slate-400">· {getRoleLabel(log.actorRole)}</span>
                    </td>
                    <td className="py-3 px-4 capitalize font-mono text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                      {log.module}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                      {log.action}
                    </td>
                    <td className="py-3 px-6 font-mono text-slate-500 whitespace-nowrap">
                      {log.targetLabel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
