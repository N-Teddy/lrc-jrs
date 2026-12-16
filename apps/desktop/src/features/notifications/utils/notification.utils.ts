import type { INotification } from '@jrs/client-core';
import type { TranslateFn } from '../../../shared/dates';

/** The notification's texts in the current language. */
export function getNotificationText(
  notification: INotification,
  t: TranslateFn,
): { title: string; body: string } {
  return {
    title: t(notification.titleKey, { ...notification.titleParams }),
    body: t(notification.bodyKey, { ...notification.bodyParams }),
  };
}

/** Sections of the page, newest first. Empty ones are left out. */
export function groupNotificationsByDate(
  items: INotification[],
  t: TranslateFn,
): { label: string; items: INotification[] }[] {
  const daysAgo = (days: number) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - days);
    return date.getTime();
  };
  const groups = [
    { label: t('notifications:today'), since: daysAgo(0) },
    { label: t('notifications:yesterday'), since: daysAgo(1) },
    { label: t('notifications:earlierThisWeek'), since: daysAgo(6) },
    { label: t('notifications:older'), since: 0 },
  ].map((group) => ({ ...group, items: [] as INotification[] }));

  for (const item of items) {
    const time = new Date(item.createdAt).getTime();
    groups.find((group) => time >= group.since)?.items.push(item);
  }
  return groups.filter((group) => group.items.length > 0);
}
