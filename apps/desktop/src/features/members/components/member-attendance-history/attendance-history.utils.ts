import type { TFunction } from '@jrs/client-core';
import { AttendanceStatus, type MemberEngagementLevel } from '@jrs/shared';
import { CheckCircle, XCircle } from '@phosphor-icons/react';

export const ATTENDANCE_HISTORY_PAGE_SIZE = 10;

const ENGAGEMENT_STYLES: Record<
  MemberEngagementLevel,
  { badgeBg: string; badgeText: string; borderColor: string }
> = {
  COMMITTED: {
    badgeBg: 'bg-secondary-container',
    badgeText: 'text-success-text',
    borderColor: 'border-success-border',
  },
  OCCASIONAL: {
    badgeBg: 'bg-peach-container',
    badgeText: 'text-on-peach-container',
    borderColor: 'border-peach-border-strong',
  },
  IRREGULAR: {
    badgeBg: 'bg-surface-container-low',
    badgeText: 'text-on-surface-variant',
    borderColor: 'border-surface-container-highest',
  },
  NEEDS_FOLLOW_UP: {
    badgeBg: 'bg-error-container',
    badgeText: 'text-error',
    borderColor: 'border-peach-border',
  },
  NEW: {
    badgeBg: 'bg-surface-container-low',
    badgeText: 'text-outline',
    borderColor: 'border-surface-container-highest',
  },
};

export function getEngagementConfig(
  level: MemberEngagementLevel,
  t: TFunction,
) {
  return {
    ...ENGAGEMENT_STYLES[level],
    label: t(`members:engagement.${level}`),
  };
}

export function getAttendanceStatusBadge(
  status: AttendanceStatus,
  t: TFunction,
) {
  return status === AttendanceStatus.PRESENT
    ? {
        label: t('members:filters.present'),
        bg: 'bg-secondary-container',
        text: 'text-success-text',
        border: 'border-success-border',
        icon: CheckCircle,
      }
    : {
        label: t('members:filters.absent'),
        bg: 'bg-error-container',
        text: 'text-error',
        border: 'border-peach-border',
        icon: XCircle,
      };
}
