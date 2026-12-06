import React, { useMemo, useState } from 'react';
import { BookOpen, Clock, Plus, Trash2, Users } from 'lucide-react';
import { useAcademy } from '../../context/AcademyContext';
import { useToast } from '../../context/ToastContext';
import { formatPKR } from '../../lib/dateUtils';
import { EmptyState } from '../../components/ui/Primitives';

const DAYS = [
  { id: 1, label: 'Monday', short: 'Mon' },
  { id: 2, label: 'Tuesday', short: 'Tue' },
  { id: 3, label: 'Wednesday', short: 'Wed' },
  { id: 4, label: 'Thursday', short: 'Thu' },
  { id: 5, label: 'Friday', short: 'Fri' },
  { id: 6, label: 'Saturday', short: 'Sat' },
];

export function AdminClassesPage() {
  const {
    scoped,
    upsertClass,
    addSubject,
    upsertTimetableSlot,
    deleteTimetableSlot,
  } = useAcademy();
  const { toast } = useToast();

  const [tab, setTab] = useState<'classes' | 'timetable'>('classes');
  const [selectedClassId, setSelectedClassId] = useState<string>(scoped.classes[0]?.id || '');

  // Class form
  const [editingClassId, setEditingClassId] = useState<string | undefined>(undefined);
  const [clsName, setClsName] = useState('');
  const [clsSection, setClsSection] = useState('Morning Alpha');
  const [clsRoom, setClsRoom] = useState('Room 101');
  const [clsShift, setClsShift] = useState('Morning');
  const [clsTiming, setClsTiming] = useState('08:00 AM – 01:00 PM');
  const [clsFee, setClsFee] = useState(6500);
  const [clsInchargeId, setClsInchargeId] = useState(scoped.teachers[0]?.id || '');
  const [clsSubjects, setClsSubjects] = useState<string[]>(
    scoped.subjects.slice(0, 3).map((s) => s.id)
  );

  // Subject form
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');

  // Timetable slot form
  const [slotDay, setSlotDay] = useState<number>(1);
  const [slotSubjectId, setSlotSubjectId] = useState(scoped.subjects[0]?.id || '');
  const [slotTeacherId, setSlotTeacherId] = useState(scoped.teachers[0]?.id || '');
  const [slotStart, setSlotStart] = useState('08:00');
  const [slotEnd, setSlotEnd] = useState('09:00');
  const [slotRoom, setSlotRoom] = useState('Room 104');

  const activeClassId = selectedClassId || scoped.classes[0]?.id || '';

  const classSlots = useMemo(
    () =>
      scoped.timetable
        .filter((s) => s.classId === activeClassId)
        .sort((a, b) => (a.dayOfWeek !== b.dayOfWeek ? a.dayOfWeek - b.dayOfWeek : a.startTime < b.startTime ? -1 : 1)),
    [scoped.timetable, activeClassId]
  );

  const handleSaveClass = (e: React.FormEvent) => {
    e.preventDefault();
    const res = upsertClass({
      id: editingClassId,
      name: clsName,
      section: clsSection,
      room: clsRoom,
      shift: clsShift,
      timing: clsTiming,
      inchargeTeacherId: clsInchargeId || scoped.teachers[0]?.id || '',
      subjectIds: clsSubjects,
      monthlyFeePKR: clsFee,
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Could not save class', description: res.error });
      return;
    }
    toast({
      variant: 'success',
      title: editingClassId ? 'Class updated' : 'New class created',
      description: `${clsName} (${clsSection}) saved cleanly.`,
    });
    setEditingClassId(undefined);
    setClsName('');
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addSubject(subName, subCode);
    if (!res.ok) {
      toast({ variant: 'error', title: 'Invalid subject', description: res.error });
      return;
    }
    toast({ variant: 'success', title: `Subject added: ${res.subject?.name}` });
    setSubName('');
    setSubCode('');
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClassId || !slotSubjectId || !slotTeacherId) {
      toast({ variant: 'error', title: 'Select class, subject, and teacher first.' });
      return;
    }
    const res = upsertTimetableSlot({
      classId: activeClassId,
      subjectId: slotSubjectId,
      teacherId: slotTeacherId,
      dayOfWeek: slotDay,
      startTime: slotStart,
      endTime: slotEnd,
      room: slotRoom,
    });
    if (!res.ok) {
      toast({ variant: 'error', title: 'Schedule conflict', description: res.error });
      return;
    }
    toast({ variant: 'success', title: 'Lecture slot added to timetable' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Classes, Sections & Timetable
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Manage academy batches, subjects, and weekly Mon–Sat schedules synced to Teacher & Student portals.
          </p>
        </div>
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1">
          <button
            type="button"
            onClick={() => setTab('classes')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'classes'
                ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Classes & Subjects ({scoped.classes.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('timetable')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'timetable'
                ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Weekly Timetable ({scoped.timetable.length})
          </button>
        </div>
      </div>

      {tab === 'classes' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Class List */}
          <div className="lg:col-span-7 space-y-4">
            {scoped.classes.length === 0 ? (
              <EmptyState
                icon={<BookOpen className="w-5 h-5" />}
                title="No classes configured yet"
                description="Create your first Matric, FSc, ICS, or O-Level batch using the form."
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {scoped.classes.map((cls) => {
                  const incharge = scoped.teachers.find((t) => t.id === cls.inchargeTeacherId);
                  const stuCount = scoped.students.filter(
                    (s) => s.classId === cls.id && s.status === 'active'
                  ).length;
                  return (
                    <div
                      key={cls.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                            {cls.name}
                          </h2>
                          <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                            {cls.section} · {cls.shift}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClassId(cls.id);
                            setClsName(cls.name);
                            setClsSection(cls.section);
                            setClsRoom(cls.room);
                            setClsShift(cls.shift);
                            setClsTiming(cls.timing);
                            setClsFee(cls.monthlyFeePKR);
                            setClsInchargeId(cls.inchargeTeacherId);
                            setClsSubjects(cls.subjectIds);
                          }}
                          className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-500"
                        >
                          Edit
                        </button>
                      </div>

                      <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1 tabular-nums">
                        <p className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {cls.timing} · {cls.room}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          {stuCount} students · Incharge: {incharge?.name || 'Unassigned'}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                        <span className="text-slate-500">
                          {cls.subjectIds.length} subject{cls.subjectIds.length === 1 ? '' : 's'}
                        </span>
                        <span className="font-mono font-semibold text-slate-950 dark:text-white tabular-nums">
                          {formatPKR(cls.monthlyFeePKR)}/mo
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Subjects Directory */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                  Subjects Catalog ({scoped.subjects.length})
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {scoped.subjects.map((sub) => (
                  <span
                    key={sub.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    <span className="font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
                      {sub.code}
                    </span>
                    {sub.name}
                  </span>
                ))}
              </div>
              <form onSubmit={handleAddSubject} className="flex flex-wrap gap-2 pt-2">
                <input
                  type="text"
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="Subject name (e.g. Biology)"
                  className="flex-1 min-w-[160px] h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  value={subCode}
                  onChange={(e) => setSubCode(e.target.value)}
                  placeholder="Code (BIO)"
                  className="w-24 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-mono uppercase outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  className="h-9 px-3.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold whitespace-nowrap"
                >
                  + Add Subject
                </button>
              </form>
            </div>
          </div>

          {/* Create / Edit Class Form */}
          <form
            onSubmit={handleSaveClass}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                {editingClassId ? 'Edit Class Details' : 'Create New Class / Batch'}
              </h2>
              {editingClassId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingClassId(undefined);
                    setClsName('');
                  }}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Class Name
                </label>
                <input
                  type="text"
                  required
                  value={clsName}
                  onChange={(e) => setClsName(e.target.value)}
                  placeholder="e.g. O-Level Year II"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Section
                </label>
                <input
                  type="text"
                  required
                  value={clsSection}
                  onChange={(e) => setClsSection(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Room
                </label>
                <input
                  type="text"
                  value={clsRoom}
                  onChange={(e) => setClsRoom(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Shift
                </label>
                <select
                  value={clsShift}
                  onChange={(e) => setClsShift(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none focus:border-indigo-500"
                >
                  <option value="Morning">Morning</option>
                  <option value="Afternoon">Afternoon</option>
                  <option value="Evening Coaching">Evening Coaching</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Monthly Fee (PKR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={clsFee}
                  onChange={(e) => setClsFee(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none focus:border-indigo-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Timing
                </label>
                <input
                  type="text"
                  value={clsTiming}
                  onChange={(e) => setClsTiming(e.target.value)}
                  placeholder="08:00 AM – 01:00 PM"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none focus:border-indigo-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Class Incharge
                </label>
                <select
                  value={clsInchargeId}
                  onChange={(e) => setClsInchargeId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none focus:border-indigo-500"
                >
                  <option value="">Select Teacher</option>
                  {scoped.teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.employeeCode})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                Subjects Taught
              </p>
              <div className="flex flex-wrap gap-2">
                {scoped.subjects.map((sub) => {
                  const checked = clsSubjects.includes(sub.id);
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() =>
                        setClsSubjects((prev) =>
                          prev.includes(sub.id) ? prev.filter((id) => id !== sub.id) : [...prev, sub.id]
                        )
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs border transition-colors ${
                        checked
                          ? 'bg-indigo-600 border-indigo-500 text-white font-semibold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sub.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              {editingClassId ? 'Save Class Changes' : 'Create Class Batch'}
            </button>
          </form>
        </div>
      ) : (
        /* Timetable Builder */
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Class Timetable:
                </label>
                <select
                  value={activeClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-semibold outline-none focus:border-indigo-500"
                >
                  {scoped.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.section})
                    </option>
                  ))}
                </select>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {classSlots.length} scheduled lecture slot(s)
              </span>
            </div>

            <form
              onSubmit={handleAddSlot}
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs"
            >
              <select
                value={slotDay}
                onChange={(e) => setSlotDay(Number(e.target.value))}
                className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              >
                {DAYS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
              <select
                value={slotSubjectId}
                onChange={(e) => setSlotSubjectId(e.target.value)}
                className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              >
                {scoped.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={slotTeacherId}
                onChange={(e) => setSlotTeacherId(e.target.value)}
                className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              >
                {scoped.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <input
                type="time"
                value={slotStart}
                onChange={(e) => setSlotStart(e.target.value)}
                className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
              />
              <input
                type="time"
                value={slotEnd}
                onChange={(e) => setSlotEnd(e.target.value)}
                className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono outline-none"
              />
              <input
                type="text"
                value={slotRoom}
                onChange={(e) => setSlotRoom(e.target.value)}
                placeholder="Room"
                className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 outline-none"
              />
              <button
                type="submit"
                className="h-9 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold whitespace-nowrap"
              >
                + Add Slot
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {DAYS.map((day) => {
              const slots = classSlots.filter((s) => s.dayOfWeek === day.id);
              return (
                <div
                  key={day.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-950 dark:text-white">
                      {day.label}
                    </h3>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {slots.length} lecture{slots.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  {slots.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500">No lectures scheduled.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {slots.map((slot) => {
                        const sub = scoped.subjects.find((s) => s.id === slot.subjectId);
                        const tch = scoped.teachers.find((t) => t.id === slot.teacherId);
                        return (
                          <li
                            key={slot.id}
                            className="p-3.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 dark:text-white truncate">
                                {sub?.name || 'Subject'}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {tch?.name || 'Teacher'} · {slot.room}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 tabular-nums">
                                {slot.startTime}–{slot.endTime}
                              </span>
                              <button
                                type="button"
                                onClick={() => deleteTimetableSlot(slot.id)}
                                aria-label="Remove slot"
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
