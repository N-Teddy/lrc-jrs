import { i18n } from '@jrs/client-core';
import type { DateInput } from './parse';
import { toDate } from './parse';

/** Every date is written in the app's language, like the texts around it. */
function currentLocale(): string {
  return i18n.language?.startsWith('fr') ? 'fr-FR' : 'en-GB';
}

interface FormatFallback {
  /** Returned when the input cannot be parsed. Defaults to ''. */
  fallback?: string;
}

export type FormatOptions = Intl.DateTimeFormatOptions & FormatFallback;

/** e.g. "12/12/2025" without options. */
export function formatDate(
  input: DateInput,
  { fallback = '', ...options }: FormatOptions = {},
): string {
  return (
    toDate(input)?.toLocaleDateString(currentLocale(), options) ?? fallback
  );
}

/** e.g. "12 Dec 2025, 14:30" without options. */
export function formatDateTime(
  input: DateInput,
  { fallback = '', ...options }: FormatOptions = {
    dateStyle: 'medium',
    timeStyle: 'short',
  },
): string {
  return toDate(input)?.toLocaleString(currentLocale(), options) ?? fallback;
}

/** e.g. "14:30" */
export function formatShortTime(
  input: DateInput,
  { fallback = '' }: FormatFallback = {},
): string {
  return (
    toDate(input)?.toLocaleTimeString(currentLocale(), {
      hour: '2-digit',
      minute: '2-digit',
    }) ?? fallback
  );
}

/** e.g. "12 Dec 2025" */
export function formatShortDate(
  input: DateInput,
  options?: FormatFallback,
): string {
  return formatDate(input, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...options,
  });
}

/** e.g. "12 December 2025" */
export function formatLongDate(
  input: DateInput,
  options?: FormatFallback,
): string {
  return formatDate(input, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...options,
  });
}

/** e.g. "December 2025" */
export function formatMonthYear(
  input: DateInput,
  options?: FormatFallback,
): string {
  return formatDate(input, { month: 'long', year: 'numeric', ...options });
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The twelve months, January first, with a capital for use on their own. */
export function getMonthNames(style: 'long' | 'short'): string[] {
  return Array.from({ length: 12 }, (_, month) =>
    capitalize(formatDate(new Date(2000, month, 1), { month: style })),
  );
}

/** Two letters for each day, Monday first. */
export function getWeekdayNames(): string[] {
  // 3 January 2000 was a Monday.
  return Array.from({ length: 7 }, (_, day) =>
    capitalize(
      formatDate(new Date(2000, 0, 3 + day), { weekday: 'short' }),
    ).slice(0, 2),
  );
}
