export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getTodayISO(): string {
  return toISODate(new Date());
}

export function getCurrentMonthISO(): string {
  return getTodayISO().slice(0, 7); // YYYY-MM
}

export function addDaysISO(iso: string, delta: number): string {
  const dt = parseISODate(iso);
  dt.setDate(dt.getDate() + delta);
  return toISODate(dt);
}

export function getDateRangeISO(fromISO: string, toISO: string): string[] {
  const result: string[] = [];
  if (!fromISO || !toISO || fromISO > toISO) return result;
  let cur = fromISO;
  let guard = 0;
  while (cur <= toISO && guard < 45) {
    result.push(cur);
    cur = addDaysISO(cur, 1);
    guard += 1;
  }
  return result;
}

export function isSundayISO(iso: string): boolean {
  return parseISODate(iso).getDay() === 0;
}

export function formatDisplayDate(iso: string): string {
  const dt = parseISODate(iso);
  return dt.toLocaleDateString('en-PK', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(iso: string): string {
  const dt = parseISODate(iso);
  return dt.toLocaleDateString('en-PK', {
    day: '2-digit',
    month: 'short',
  });
}

export function formatMonthLabel(monthISO: string): string {
  const [y, m] = monthISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, 1);
  return dt.toLocaleDateString('en-PK', {
    month: 'long',
    year: 'numeric',
  });
}

export function shiftMonthISO(monthISO: string, delta: number): string {
  const [y, m] = monthISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function getDaysInMonthISO(monthISO: string): string[] {
  const [y, m] = monthISO.split('-').map(Number);
  const total = new Date(y, m, 0).getDate();
  const list: string[] = [];
  for (let d = 1; d <= total; d++) {
    list.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }
  return list;
}

export function getMonthCalendarCells(monthISO: string): Array<string | null> {
  const [y, m] = monthISO.split('-').map(Number);
  const firstDay = new Date(y, m - 1, 1).getDay(); // 0=Sun..6=Sat
  // Monday-first grid looks cleaner for Pakistani Mon-Sat academies
  const leadingBlanks = firstDay === 0 ? 6 : firstDay - 1;
  const days = getDaysInMonthISO(monthISO);
  const cells: Array<string | null> = Array(leadingBlanks).fill(null);
  days.forEach((d) => cells.push(d));
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export function formatTimeShort(isoTimestamp: string): string {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return isoTimestamp;
  return dt.toLocaleTimeString('en-PK', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeTime(isoTimestamp: string): string {
  const diffMs = Date.now() - new Date(isoTimestamp).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatShortDate(isoTimestamp.slice(0, 10));
}

export function formatPKR(amount: number): string {
  return `PKR ${amount.toLocaleString('en-PK')}`;
}
