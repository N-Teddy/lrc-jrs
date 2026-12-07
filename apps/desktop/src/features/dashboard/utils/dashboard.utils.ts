/**
 * Pure utility functions for dashboard formatting and user presentation.
 */

/**
 * Formats a Date object into a readable dashboard date (e.g. "Wed, Oct 8, 2026" or "mer. 8 oct. 2026").
 */
export function formatDashboardDate(
  date: Date = new Date(),
  locale = 'fr',
): string {
  const intlLocale = locale?.startsWith('fr') ? 'fr-FR' : 'en-US';
  return new Intl.DateTimeFormat(intlLocale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}
