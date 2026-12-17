/** Accepted date inputs across the desktop app (ISO strings, timestamps, Date). */
export type DateInput = string | number | Date | null | undefined;

const MONTH_YEAR = /^(0[1-9]|1[0-2])-(\d{4})$/;

/**
 * Safely parse a DateInput into a Date.
 * Returns null for nullish input or unparseable values (NaN time).
 */
export function toDate(input: DateInput): Date | null {
  if (input === null || input === undefined || input === '') return null;
  // A month written MM-YYYY (older integration dates) is its first day.
  const month =
    typeof input === 'string' ? MONTH_YEAR.exec(input.trim()) : null;
  if (month) return new Date(Number(month[2]), Number(month[1]) - 1, 1);
  const d = input instanceof Date ? input : new Date(input);
  return Number.isNaN(d.getTime()) ? null : d;
}
