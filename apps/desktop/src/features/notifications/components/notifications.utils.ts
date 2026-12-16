import type { INotification } from '@jrs/client-core';
import type { TranslateFn } from '../../../shared/dates';

export interface NotificationGroup {
  label: string;
  items: INotification[];
}

export function groupNotificationsByDate(
  items: INotification[],
  t: TranslateFn,
): NotificationGroup[] {
  const today: INotification[] = [];
  const yesterday: INotification[] = [];
  const thisWeek: INotification[] = [];
  const older: INotification[] = [];

  const now = new Date();
  const todayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
  const weekStart = todayStart - 6 * 24 * 60 * 60 * 1000;

  for (const item of items) {
    const time = new Date(item.createdAt).getTime();
    if (time >= todayStart) {
      today.push(item);
    } else if (time >= yesterdayStart) {
      yesterday.push(item);
    } else if (time >= weekStart) {
      thisWeek.push(item);
    } else {
      older.push(item);
    }
  }

  return [
    { label: t('notifications:today'), items: today },
    { label: t('notifications:yesterday'), items: yesterday },
    {
      label: t('notifications:earlierThisWeek'),
      items: thisWeek,
    },
    { label: t('notifications:older'), items: older },
  ].filter((group) => group.items.length > 0);
}
