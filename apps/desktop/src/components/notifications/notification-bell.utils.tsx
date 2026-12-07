import { type INotification, useTranslation } from '@jrs/client-core';
import {
  ArrowsLeftRight,
  CalendarCheck,
  CheckCircle,
  FileText,
  ShieldCheck,
  Sparkle,
  UserPlus,
  Warning,
  WarningCircle,
} from '@phosphor-icons/react';
import type React from 'react';

// Safe native desktop notification trigger for Tauri
export async function triggerNativeDesktopNotification(
  title: string,
  body: string,
) {
  try {
    const tauriNotification = await import('@tauri-apps/plugin-notification');
    tauriNotification.sendNotification({ title, body });
    return;
  } catch (err) {
    console.error('Failed to trigger native desktop notification:', err);
  }

  try {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification(title, { body });
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then((perm) => {
          if (perm === 'granted') {
            new Notification(title, { body });
          }
        });
      }
    }
  } catch (err) {
    console.error('Fallback notification error:', err);
  }
}

export type TranslateFn = ReturnType<typeof useTranslation>['t'];

export interface NotificationVisualConfig {
  icon: React.ReactNode;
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
    action?.includes('SETUP') ||
    action?.includes('SCOPE')
  ) {
    return {
      icon: <ShieldCheck size={18} weight="fill" />,
      badgeBg: 'bg-[#fff8ea]',
      badgeText: 'text-[#9a6400]',
      badgeBorder: 'border-[#ffecbf]',
      categoryLabel: t('notifications:categories.security', 'Security'),
    };
  }

  if (
    entityType === 'REPORT' ||
    entityType === 'DRIVE_FILE' ||
    action?.includes('REPORT') ||
    action?.includes('DRIVE')
  ) {
    return {
      icon: <FileText size={18} weight="fill" />,
      badgeBg: 'bg-[#f0f9ff]',
      badgeText: 'text-[#0369a1]',
      badgeBorder: 'border-[#bae6fd]',
      categoryLabel: t('notifications:categories.report', 'Reports'),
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
  });
}
