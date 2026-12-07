import type { DateInput } from './parse';
import { toDate } from './parse';

/** Local midnight (00:00:00.000) of the given date's day. */
export function startOfDay(input: DateInput): Date | null {
  const d = toDate(input);
  if (!d) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** True when both inputs fall on the same calendar day (local time). */
export function isSameDay(a: DateInput, b: DateInput): boolean {
  const da = startOfDay(a);
  const db = startOfDay(b);
  return da !== null && db !== null && da.getTime() === db.getTime();
}

export function isToday(input: DateInput): boolean {
  return isSameDay(input, new Date());
}

export function isPast(input: DateInput): boolean {
  const day = startOfDay(input);
  const today = startOfDay(new Date());
  if (!day || !today) return false;
  return day.getTime() < today.getTime();
}

export function isFuture(input: DateInput): boolean {
  const day = startOfDay(input);
  const today = startOfDay(new Date());
  if (!day || !today) return false;
  return day.getTime() > today.getTime();
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: DateInput, to: DateInput): number | null {
  const a = startOfDay(from);
  const b = startOfDay(to);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/** Whole days from today until `input` (negative when past). */
export function daysUntil(input: DateInput): number | null {
  return daysBetween(new Date(), input);
}
