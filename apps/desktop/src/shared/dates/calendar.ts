import type { DateInput } from './parse';
import { toDate } from './parse';

/** Local date key "YYYY-MM-DD" — safe for grouping/comparison maps. */
export function toDateKey(input: DateInput): string | null {
  const d = toDate(input);
  if (!d) return null;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Number of days in a month. `monthIndex` is 0-based (JS convention). */
export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export type WeekStart = 0 | 1; // 0 = Sunday, 1 = Monday

/**
 * Index of the first day of the month within its week.
 * Returned normalized to the requested week start (0 = first column).
 */
export function firstWeekdayIndex(
  year: number,
  monthIndex: number,
  weekStartsOn: WeekStart = 1,
): number {
  const day = new Date(year, monthIndex, 1).getDay(); // 0=Sun..6=Sat
  return (day - weekStartsOn + 7) % 7;
}

export interface CalendarDay {
  date: Date;
  isCurrentMonth: boolean;
  dayNumber: number;
  dateKey: string;
}

/**
 * Build a full calendar grid for a month: previous-month padding,
 * current-month days, and next-month padding to complete whole weeks.
 */
export function buildMonthGrid(
  year: number,
  monthIndex: number,
  options?: { weekStartsOn?: WeekStart },
): CalendarDay[] {
  const weekStartsOn = options?.weekStartsOn ?? 1;
  const firstIndex = firstWeekdayIndex(year, monthIndex, weekStartsOn);
  const totalDays = daysInMonth(year, monthIndex);
  const prevMonthYear = monthIndex === 0 ? year - 1 : year;
  const prevMonthIndex = monthIndex === 0 ? 11 : monthIndex - 1;
  const prevMonthDays = daysInMonth(prevMonthYear, prevMonthIndex);

  const days: CalendarDay[] = [];

  for (let i = firstIndex - 1; i >= 0; i--) {
    const d = new Date(prevMonthYear, prevMonthIndex, prevMonthDays - i);
    days.push({
      date: d,
      isCurrentMonth: false,
      dayNumber: prevMonthDays - i,
      dateKey: toDateKey(d) ?? '',
    });
  }

  for (let i = 1; i <= totalDays; i++) {
    const d = new Date(year, monthIndex, i);
    days.push({
      date: d,
      isCurrentMonth: true,
      dayNumber: i,
      dateKey: toDateKey(d) ?? '',
    });
  }

  const remaining = (7 - (days.length % 7)) % 7;
  for (let i = 1; i <= remaining; i++) {
    const d = new Date(
      monthIndex === 11 ? year + 1 : year,
      monthIndex === 11 ? 0 : monthIndex + 1,
      i,
    );
    days.push({
      date: d,
      isCurrentMonth: false,
      dayNumber: i,
      dateKey: toDateKey(d) ?? '',
    });
  }

  return days;
}
