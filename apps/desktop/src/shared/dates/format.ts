import type { DateInput } from './parse';
import { toDate } from './parse';

/**
 * Locale used when a call site does not specify one.
 * `undefined` defers to the runtime default locale (navigator.language),
 * matching the previous `toLocaleDateString()` behavior.
 */
export type DateLocale = string | undefined;

export interface FormatOptions extends Intl.DateTimeFormatOptions {
  /** BCP-47 locale (e.g. 'en-GB', 'fr-FR'). Defaults to runtime locale. */
  locale?: DateLocale;
  /** Returned when the input cannot be parsed. Defaults to ''. */
  fallback?: string;
}

function pickLocale(options?: FormatOptions): DateLocale {
  return options?.locale;
}

/** `date.toLocaleDateString(locale, options)` with safe parsing. */
export function formatDate(input: DateInput, options?: FormatOptions): string {
  const d = toDate(input);
  if (!d) return options?.fallback ?? '';
  const { locale, fallback: _fallback, ...formatOptions } = options ?? {};
  return d.toLocaleDateString(pickLocale(options), formatOptions);
}

/** `date.toLocaleTimeString(locale, options)` with safe parsing. */
export function formatTime(input: DateInput, options?: FormatOptions): string {
  const d = toDate(input);
  if (!d) return options?.fallback ?? '';
  const { locale, fallback: _fallback, ...formatOptions } = options ?? {};
  return d.toLocaleTimeString(pickLocale(options), formatOptions);
}

/** `date.toLocaleString(locale, options)` with safe parsing. */
export function formatDateTime(
  input: DateInput,
  options?: FormatOptions,
): string {
  const d = toDate(input);
  if (!d) return options?.fallback ?? '';
  const { locale, fallback: _fallback, ...formatOptions } = options ?? {};
  return d.toLocaleString(pickLocale(options), formatOptions);
}

/* ------------------------------------------------------------------ */
/* Named presets for the format shapes repeated across features.       */
/* ------------------------------------------------------------------ */

/** e.g. "12 Dec 2025" — `{ day: 'numeric', month: 'short', year: 'numeric' }` */
export function formatShortDate(
  input: DateInput,
  options?: { locale?: DateLocale; fallback?: string },
): string {
  return formatDate(input, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...options,
  });
}

/** e.g. "12 Dec 2025" — `{ day: '2-digit', month: 'short', year: 'numeric' }` */
export function formatCompactDate(
  input: DateInput,
  options?: { locale?: DateLocale; fallback?: string },
): string {
  return formatDate(input, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...options,
  });
}

/** e.g. "12 December 2025" — `{ day: 'numeric', month: 'long', year: 'numeric' }` */
export function formatLongDate(
  input: DateInput,
  options?: { locale?: DateLocale; fallback?: string },
): string {
  return formatDate(input, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...options,
  });
}

/** e.g. "December 2025" — `{ month: 'long', year: 'numeric' }` */
export function formatMonthYear(
  input: DateInput,
  options?: { locale?: DateLocale; fallback?: string },
): string {
  return formatDate(input, {
    month: 'long',
    year: 'numeric',
    ...options,
  });
}

/** Localized month name ("December" / "décembre") for a month index 0-11. */
export function formatMonthName(
  monthIndex: number,
  options?: { locale?: DateLocale; year?: number },
): string {
  const year = options?.year ?? 2000;
  return formatDate(new Date(year, monthIndex, 1), {
    month: 'long',
    locale: options?.locale,
  });
}

/** e.g. "14:30" — `{ hour: '2-digit', minute: '2-digit' }` */
export function formatShortTime(
  input: DateInput,
  options?: { locale?: DateLocale; hour12?: boolean; fallback?: string },
): string {
  return formatTime(input, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: options?.hour12,
    locale: options?.locale,
    fallback: options?.fallback,
  });
}
