import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCheck,
  Lock,
  MessageCircle,
  Save,
  Search,
  Users,
} from 'lucide-react';
import type { AbsentAlert, AttendanceStatus } from '../../types/domain';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import { formatDisplayDate, formatTimeShort, getTodayISO } from '../../lib/dateUtils';
import { STATUS_META } from '../../lib/attendanceStats';
import { EmptyState, StatusText } from '../../components/ui/Primitives';
import { WhatsAppAlertModal } from '../../components/WhatsAppAlertModal';

const STATUS_ORDER: AttendanceStatus[] = ['present', 'absent', 'leave', 'late'];

type FilterMode = 'all' | 'unmarked' | AttendanceStatus;

interface DraftEntry {
  status?: AttendanceStatus;
  remark: string;
}

export function TeacherAttendancePage() {
  const { currentTeacher, scoped, saveClassAttendance } = useAcademy();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const today = getTodayISO();

  const myClasses = useMemo(() => {
    if (!currentTeacher) return [];
    return scoped.classes.filter((c) => currentTeacher.classIds.includes(c.id));
  }, [currentTeacher, scoped.classes]);

  const initialClassId = searchParams.get('classId');
  const [selectedClassId, setSelectedClassId] = useState<string>(() =>
    myClasses.some((c) => c.id === initialClassId)
      ? initialClassId!
      : myClasses[0]?.id || ''
  );
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [draft, setDraft] = useState<Record<string, DraftEntry>>({});
  const [dirty, setDirty] = useState(false);

  // Auto absent alert modal state
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [modalAlerts, setModalAlerts] = useState<AbsentAlert[]>([]);

  useEffect(() => {
    if (!selectedClassId && myClasses[0]) {
      setSelectedClassId(myClasses[0].id);
    }
  }, [myClasses, selectedClassId]);

  const isEditable = selectedDate === today;

  const classStudents = useMemo(
    () =>
      scoped.students
        .filter((s) => s.classId === selectedClassId && s.status === 'active')
        .sort((a, b) => a.rollNo.localeCompare(b.rollNo)),
    [scoped.students, selectedClassId]
  );

  const existingRecords = useMemo(() => {
    const map = new Map<string, (typeof scoped.attendance)[number]>();
    scoped.attendance
      .filter((r) => r.classId === selectedClassId && r.date === selectedDate)
      .forEach((r) => map.set(r.studentId, r));
    return map;
  }, [scoped.attendance, selectedClassId, selectedDate]);

  // Hydrate draft whenever class/date/saved records change
  useEffect(() => {
    const next: Record<string, DraftEntry> = {};
    classStudents.forEach((s) => {
      const rec = existingRecords.get(s.id);
      next[s.id] = {
        status: rec?.status,
        remark: rec?.remark || '',
      };
    });
    setDraft(next);
    setDirty(false);
  }, [classStudents, existingRecords, selectedClassId, selectedDate]);

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, leave: 0, late: 0, unmarked: 0 };
    classStudents.forEach((s) => {
      const st = draft[s.id]?.status;
      if (!st) c.unmarked += 1;
      else c[st] += 1;
    });
    return c;
  }, [classStudents, draft]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return classStudents.filter((s) => {
      const st = draft[s.id]?.status;
      if (filterMode === 'unmarked' && st) return false;
      if (filterMode !== 'all' && filterMode !== 'unmarked' && st !== filterMode) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.rollNo.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q)
      );
    });
  }, [classStudents, draft, filterMode, search]);

  const selectedClass = myClasses.find((c) => c.id === selectedClassId);

  const lastSavedMeta = useMemo(() => {
    const list = Array.from(existingRecords.values());
    if (list.length === 0) return null;
    const latest = list.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
    return latest;
  }, [existingRecords]);

  const handleClassChange = (id: string) => {
    setSelectedClassId(id);
    setSearchParams({ classId: id });
  };

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    if (!isEditable) return;
    setDraft((prev) => ({
      ...prev,
      [studentId]: {
        status,
        remark: prev[studentId]?.remark || '',
      },
    }));
    setDirty(true);
  };

  const setStudentRemark = (studentId: string, remark: string) => {
    if (!isEditable) return;
    setDraft((prev) => ({
      ...prev,
      [studentId]: {
        status: prev[studentId]?.status,
        remark,
      },
    }));
    setDirty(true);
  };

  const handleMarkAllPresent = () => {
    if (!isEditable) return;
    setDraft((prev) => {
      const next: Record<string, DraftEntry> = {};
      classStudents.forEach((s) => {
        next[s.id] = {
          status: 'present',
          remark: prev[s.id]?.remark || '',
        };
      });
      return next;
    });
    setDirty(true);
    toast({
      variant: 'info',
      title: `Marked all ${classStudents.length} students Present`,
      description: 'Adjust any Absent, Leave, or Late entries then tap Save Attendance.',
    });
  };

  const handleSave = () => {
    if (!isEditable) return;
    const unmarked = classStudents.filter((s) => !draft[s.id]?.status);
    if (unmarked.length > 0) {
      toast({
        variant: 'warning',
        title: `${unmarked.length} student${unmarked.length > 1 ? 's' : ''} still unmarked`,
        description: 'Mark every student (or tap Mark All Present) before saving.',
      });
      setFilterMode('unmarked');
      return;
    }

    const entries = classStudents.map((s) => ({
      studentId: s.id,
      status: draft[s.id].status!,
      remark: draft[s.id].remark,
    }));

    const res = saveClassAttendance(selectedClassId, selectedDate, entries);
    if (!res.ok) {
      toast({ variant: 'error', title: 'Could not save attendance', description: res.error });
      return;
    }

    setDirty(false);
    toast({
      variant: 'success',
      title: 'Attendance saved & synced',
      description: `${res.savedCount} students updated for ${selectedClass?.name}. Immediately visible in Student & Admin portals.`,
    });

    if (res.queuedAlerts.length > 0) {
      setModalAlerts(res.queuedAlerts);
      setAlertModalOpen(true);
    }
  };

  const todayClassAlerts = useMemo(
    () =>
      scoped.absentAlerts.filter(
        (a) => a.classId === selectedClassId && a.date === selectedDate
      ),
    [scoped.absentAlerts, selectedClassId, selectedDate]
  );

  const markedCount = classStudents.length - counts.unmarked;
  const progressPct =
    classStudents.length > 0 ? Math.round((markedCount / classStudents.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Daily Attendance Register
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            One-tap Present / Absent / Leave / Late marking with same-day editing and automatic WhatsApp absent alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {todayClassAlerts.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setModalAlerts(todayClassAlerts);
                setAlertModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Absent Alerts ({todayClassAlerts.length})</span>
            </button>
          )}

          {isEditable && (
            <>
              <button
                type="button"
                onClick={handleMarkAllPresent}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <CheckCheck className="w-4 h-4 text-emerald-500" />
                <span>Mark All Present</span>
              </button>

              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-sm shadow-cyan-600/25 transition-colors whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                <span>{dirty ? 'Save Attendance*' : 'Save Attendance'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Controls Bar: Class Tabs + Date Picker */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {myClasses.map((cls) => {
              const isSelected = cls.id === selectedClassId;
              const isMarkedToday = scoped.attendance.some(
                (r) => r.classId === cls.id && r.date === selectedDate
              );
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => handleClassChange(cls.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-cyan-600 text-white border-cyan-500 shadow-xs'
                      : 'border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {cls.name} ({cls.section})
                  {isMarkedToday && (
                    <span
                      className={`ml-1.5 text-[10px] ${
                        isSelected ? 'text-cyan-100' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="att-date" className="text-xs text-slate-500 dark:text-slate-400">
              Date
            </label>
            <input
              id="att-date"
              type="date"
              max={today}
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 text-xs font-mono text-slate-900 dark:text-slate-100 outline-none focus:border-cyan-500"
            />
            {selectedDate !== today && (
              <button
                type="button"
                onClick={() => setSelectedDate(today)}
                className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline whitespace-nowrap"
              >
                Today
              </button>
            )}
          </div>
        </div>

        {/* Same-day edit lock banner */}
        {!isEditable && (
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              Viewing locked register for <strong>{formatDisplayDate(selectedDate)}</strong>. Teachers can edit attendance on the same day only; contact Admin for past corrections.
            </span>
          </div>
        )}

        {/* Completion Progress + Live Counters */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-semibold text-slate-900 dark:text-white">
                {markedCount}/{classStudents.length} marked ({progressPct}%)
              </span>
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                {counts.present} Present
              </span>
              <span className="text-rose-600 dark:text-rose-400 font-medium">
                {counts.absent} Absent
              </span>
              <span className="text-sky-600 dark:text-sky-400 font-medium">
                {counts.leave} Leave
              </span>
              <span className="text-amber-600 dark:text-amber-400 font-medium">
                {counts.late} Late
              </span>
            </div>
            {lastSavedMeta && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Last saved {formatTimeShort(lastSavedMeta.updatedAt)} by {lastSavedMeta.markedByName}
              </span>
            )}
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
            {classStudents.length > 0 && (
              <>
                <div
                  className="bg-emerald-500 transition-all duration-200"
                  style={{ width: `${(counts.present / classStudents.length) * 100}%` }}
                />
                <div
                  className="bg-amber-500 transition-all duration-200"
                  style={{ width: `${(counts.late / classStudents.length) * 100}%` }}
                />
                <div
                  className="bg-sky-500 transition-all duration-200"
                  style={{ width: `${(counts.leave / classStudents.length) * 100}%` }}
                />
                <div
                  className="bg-rose-500 transition-all duration-200"
                  style={{ width: `${(counts.absent / classStudents.length) * 100}%` }}
                />
              </>
            )}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student or roll no…"
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] text-xs outline-none focus:border-cyan-500"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'unmarked', label: `Unmarked (${counts.unmarked})` },
              { key: 'present', label: 'Present' },
              { key: 'absent', label: 'Absent' },
              { key: 'leave', label: 'Leave' },
              { key: 'late', label: 'Late' },
            ] as Array<{ key: FilterMode; label: string }>
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterMode(tab.key)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filterMode === tab.key
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Student Register List */}
      {filteredStudents.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="No students match this filter"
          description="Clear your search query or switch back to All students."
          action={
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setFilterMode('all');
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyan-600 text-white hover:bg-cyan-500"
            >
              Show all students
            </button>
          }
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80">
          {filteredStudents.map((stu) => {
            const entry = draft[stu.id] || { remark: '' };
            const approvedLeave = scoped.leaveRequests.find(
              (l) =>
                l.studentId === stu.id &&
                l.status === 'approved' &&
                selectedDate >= l.fromDate &&
                selectedDate <= l.toDate
            );

            return (
              <div
                key={stu.id}
                className="p-4 sm:px-6 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/25 transition-colors"
              >
                {/* Student Info */}
                <div className="flex items-center gap-3.5 min-w-0 lg:w-72 shrink-0">
                  <span
                    className={`w-10 h-10 rounded-full border flex items-center justify-center text-xs font-semibold shrink-0 ${stu.avatarTone}`}
                  >
                    {stu.avatarInitials}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {stu.name}
                      </p>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        {stu.rollNo}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                      {stu.parentName} · {stu.parentPhone}
                    </p>
                    {approvedLeave && (
                      <p className="text-[11px] text-sky-600 dark:text-sky-400 font-medium mt-0.5">
                        Approved leave on file
                      </p>
                    )}
                  </div>
                </div>

                {/* One-Tap Status Buttons */}
                <div className="flex items-center gap-1.5 sm:gap-2">
                  {isEditable ? (
                    STATUS_ORDER.map((status) => {
                      const meta = STATUS_META[status];
                      const active = entry.status === status;
                      return (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setStudentStatus(stu.id, status)}
                          aria-pressed={active}
                          className={`flex-1 sm:flex-none min-h-[40px] sm:min-w-[82px] px-3 py-2 rounded-xl border text-xs font-semibold transition-all whitespace-nowrap ${
                            active
                              ? meta.chipActiveClass
                              : 'border-slate-200 dark:border-slate-700/90 bg-slate-50 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                          }`}
                        >
                          <span className="sm:hidden">{meta.short}</span>
                          <span className="hidden sm:inline">{meta.label}</span>
                        </button>
                      );
                    })
                  ) : (
                    <div className="min-w-[110px]">
                      <StatusText status={entry.status || 'unmarked'} />
                    </div>
                  )}
                </div>

                {/* Optional Remark */}
                <div className="lg:flex-1 lg:max-w-[240px]">
                  <input
                    type="text"
                    disabled={!isEditable}
                    value={entry.remark}
                    onChange={(e) => setStudentRemark(stu.id, e.target.value)}
                    placeholder={isEditable ? 'Optional note (e.g. van late)…' : 'No remark'}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 outline-none focus:border-cyan-500 disabled:opacity-60"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sticky save reminder when dirty */}
      {isEditable && dirty && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-cyan-500/40 bg-cyan-500/10 px-5 py-3.5">
          <p className="text-xs font-medium text-cyan-900 dark:text-cyan-200">
            You have unsaved changes for <strong>{selectedClass?.name}</strong> ({counts.absent} absent will auto-queue WhatsApp parent alerts).
          </p>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            Save Attendance
          </button>
        </div>
      )}

      <WhatsAppAlertModal
        open={alertModalOpen}
        onClose={() => setAlertModalOpen(false)}
        alerts={modalAlerts}
      />
    </div>
  );
}
