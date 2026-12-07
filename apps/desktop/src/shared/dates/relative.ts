import type { useTranslation } from '@jrs/client-core';
import { formatDateTime } from './format';

export type TranslateFn = ReturnType<typeof useTranslation>['t'];

const MINUTE_MS = 60 * 1000;

/**
 * Compact relative timestamp ("Just now", "5m ago", "2h ago", "3d ago").
 * Older than a week falls back to an absolute date; pass
 * `includeTime: true` to append the time of day (used by the
 * notifications feature feed; the bell panel shows date only).
 */
export function formatRelativeTime(
  dateStr: string,
  t: TranslateFn,
  options?: { includeTime?: boolean },
): string {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const diffMins = Math.floor(diffMs / MINUTE_MS);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return t('notifications:justNow', 'Just now');
  if (diffMins < 60)
    return (
      t('notifications:minutesAgo', { count: diffMins }) || `${diffMins}m ago`
    );
  if (diffHours < 24)
    return (
      t('notifications:hoursAgo', { count: diffHours }) || `${diffHours}h ago`
    );
  if (diffDays < 7)
    return (
      t('notifications:daysAgo', { count: diffDays }) || `${diffDays}d ago`
    );

  return formatDateTime(dateStr, {
    month: 'short',
    day: 'numeric',
    ...(options?.includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    fallback: dateStr,
  });
}
