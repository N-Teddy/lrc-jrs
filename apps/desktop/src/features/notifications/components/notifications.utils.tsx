import type { INotification, useTranslation } from '@jrs/client-core';
import {
  ArrowsLeftRight,
  CalendarCheck,
  CheckCircle,
  ShieldCheck,
  Sparkle,
  UserPlus,
  Warning,
  WarningCircle,
} from '@phosphor-icons/react';
import type { ReactNode } from 'react';

export type TranslateFn = ReturnType<typeof useTranslation>['t'];

export interface NotificationVisualConfig {
  icon: ReactNode;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  categoryLabel: string;
}

export function getVisualConfig(
  notification: INotification,
  t: TranslateFn,
): NotificationVisualConfig {
  const entityType = notification.resource?.entityType?.toUpperCase();
  const action = notification.action?.toUpperCase();

  if (entityType === 'ACTIVITY' || action?.includes('ACTIVITY')) {
    return {
      icon: <CalendarCheck size={18} weight="fill" />,
      badgeBg: 'bg-[#fff5f0]',
      badgeText: 'text-primary-container',
      badgeBorder: 'border-peach-subtle',
      categoryLabel: t('notifications:categories.activity', 'Activity'),
    };
  }

  if (entityType === 'ATTENDANCE' || action?.includes('ATTENDANCE')) {
    return {
      icon: <CheckCircle size={18} weight="fill" />,
      badgeBg: 'bg-brand-secondary-subtle',
      badgeText: 'text-success-text',
      badgeBorder: 'border-secondary-container',
      categoryLabel: t('notifications:categories.attendance', 'Attendance'),
    };
  }

  if (
    entityType === 'MEMBER' ||
    entityType === 'INTAKE' ||
    action?.includes('MEMBER') ||
    action?.includes('INTAKE')
  ) {
    return {
      icon: <UserPlus size={18} weight="fill" />,
      badgeBg: 'bg-[#eff6ff]',
      badgeText: 'text-[#1d4ed8]',
      badgeBorder: 'border-[#bfdbfe]',
      categoryLabel: t('notifications:categories.member', 'Member'),
    };
  }

  if (entityType === 'TOWN_TRANSFER' || action?.includes('TRANSFER')) {
    return {
      icon: <ArrowsLeftRight size={18} weight="bold" />,
      badgeBg: 'bg-[#faf5ff]',
      badgeText: 'text-[#6b21a8]',
      badgeBorder: 'border-[#e9d5ff]',
      categoryLabel: t('notifications:categories.transfer', 'Transfer'),
    };
  }

  if (
    entityType === 'ACCESS' ||
    action?.includes('PASSWORD') ||
    action?.includes('SETUP')
  ) {
    return {
      icon: <ShieldCheck size={18} weight="fill" />,
      badgeBg: 'bg-[#fff8ea]',
      badgeText: 'text-[#9a6400]',
      badgeBorder: 'border-[#ffecbf]',
      categoryLabel: t('notifications:categories.security', 'Security'),
    };
  }

  switch (notification.level) {
    case 'WARNING':
      return {
        icon: <Warning size={18} weight="fill" />,
        badgeBg: 'bg-[#fff8ea]',
        badgeText: 'text-[#9a6400]',
        badgeBorder: 'border-[#ffecbf]',
        categoryLabel: t('notifications:categories.notice', 'Notice'),
      };
    case 'ERROR':
      return {
        icon: <WarningCircle size={18} weight="fill" />,
        badgeBg: 'bg-on-primary-container',
        badgeText: 'text-error',
        badgeBorder: 'border-error-container',
        categoryLabel: t('notifications:categories.alert', 'Alert'),
      };
    default:
      return {
        icon: <Sparkle size={18} weight="fill" />,
        badgeBg: 'bg-surface-container-low',
        badgeText: 'text-on-surface-variant',
        badgeBorder: 'border-surface-container-highest',
        categoryLabel: t('notifications:categories.system', 'System'),
      };
  }
}

export function formatRelativeTime(dateStr: string, t: TranslateFn): string {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const diffMins = Math.floor(diffMs / (60 * 1000));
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

  return new Date(dateStr).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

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
    { label: t('notifications:today', 'Today'), items: today },
    { label: t('notifications:yesterday', 'Yesterday'), items: yesterday },
    {
      label: t('notifications:earlierThisWeek', 'Earlier this week'),
      items: thisWeek,
    },
    { label: t('notifications:older', 'Older'), items: older },
  ].filter((group) => group.items.length > 0);
}
