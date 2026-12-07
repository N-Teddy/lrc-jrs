/** Accepted date inputs across the desktop app (ISO strings, timestamps, Date). */
export type DateInput = string | number | Date | null | undefined;

/**
 * Safely parse a DateInput into a Date.
 * Returns null for nullish input or unparseable values (NaN time).
 */
export function toDate(input: DateInput): Date | null {
  if (input === null || input === undefined || input === '') return null;
  const d = input instanceof Date ? input : new Date(input);
  return Number.isNaN(d.getTime()) ? null : d;
}
