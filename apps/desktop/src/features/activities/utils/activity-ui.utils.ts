import type { TFunction } from '@jrs/client-core';
import { ActivityStatus, ActivityType, type IActivity } from '@jrs/shared';
import {
  CalendarBlank,
  ChatCircleText,
  Confetti,
  GraduationCap,
  HandHeart,
  type Icon,
  Megaphone,
  UsersThree,
} from '@phosphor-icons/react';
import { chartColors, colors } from '../../../constants/colors';
import {
  formatDate,
  formatShortDate,
  formatShortTime,
  isSameDay,
} from '../../../shared/dates';

interface BadgeStyle {
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
}

interface TypeStyle extends BadgeStyle {
  icon: Icon;
  /** For charts. */
  color: string;
}

interface StatusStyle extends BadgeStyle {
  dotColor: string;
  isPulse?: boolean;
}

export type ActivityTypeConfig = TypeStyle & { label: string };
export type ActivityStatusConfig = StatusStyle & { label: string };

const TYPE_STYLES: Record<ActivityType, TypeStyle> = {
  [ActivityType.MONTHLY_MEETING]: {
    color: colors.primary,
    badgeBg: 'bg-peach-container/50',
    badgeText: 'text-on-peach-container',
    badgeBorder: 'border-peach-border-strong/50',
    icon: CalendarBlank,
  },
  [ActivityType.SERVICE]: {
    color: colors.secondary,
    badgeBg: 'bg-brand-secondary-subtle',
    badgeText: 'text-brand-secondary',
    badgeBorder: 'border-secondary-container',
    icon: HandHeart,
  },
  [ActivityType.CONFERENCE]: {
    color: chartColors.purple,
    badgeBg: 'bg-surface-container-low',
    badgeText: 'text-primary-container',
    badgeBorder: 'border-surface-container-highest',
    icon: GraduationCap,
  },
  [ActivityType.RECREATIONAL]: {
    color: chartColors.sky,
    badgeBg: 'bg-surface-container',
    badgeText: 'text-on-surface-variant',
    badgeBorder: 'border-surface-container-highest',
    icon: Confetti,
  },
  [ActivityType.CAUSERIE]: {
    color: chartColors.deepOrange,
    badgeBg: 'bg-tertiary-fixed/40',
    badgeText: 'text-tertiary',
    badgeBorder: 'border-peach-border/50',
    icon: ChatCircleText,
  },
  [ActivityType.JPO]: {
    color: chartColors.rose,
    badgeBg: 'bg-surface-container-low',
    badgeText: 'text-on-surface',
    badgeBorder: 'border-surface-container-highest',
    icon: Megaphone,
  },
  [ActivityType.AG]: {
    color: colors.onSurfaceVariant,
    badgeBg: 'bg-tertiary-fixed/60',
    badgeText: 'text-[#8c1d18]',
    badgeBorder: 'border-peach-border',
    icon: UsersThree,
  },
};

const STATUS_STYLES: Record<ActivityStatus, StatusStyle> = {
  [ActivityStatus.SCHEDULED]: {
    badgeBg: 'bg-surface-container-low',
    badgeText: 'text-primary-container',
    badgeBorder: 'border-peach-container',
    dotColor: 'bg-primary-container',
  },
  [ActivityStatus.IN_PROGRESS]: {
    badgeBg: 'bg-brand-secondary-subtle',
    badgeText: 'text-brand-secondary',
    badgeBorder: 'border-secondary-container',
    dotColor: 'bg-brand-secondary',
    isPulse: true,
  },
  [ActivityStatus.COMPLETED]: {
    badgeBg: 'bg-brand-secondary-subtle',
    badgeText: 'text-brand-secondary',
    badgeBorder: 'border-secondary-container',
    dotColor: 'bg-brand-secondary',
  },
  [ActivityStatus.CANCELLED]: {
    badgeBg: 'bg-error-container/50',
    badgeText: 'text-error',
    badgeBorder: 'border-peach-border',
    dotColor: 'bg-error',
  },
};

export function getActivityTypeConfig(
  type: ActivityType,
  t: TFunction,
): ActivityTypeConfig {
  return { ...TYPE_STYLES[type], label: t(`activities:types.${type}`) };
}

export function getActivityStatusConfig(
  status: ActivityStatus,
  t: TFunction,
): ActivityStatusConfig {
  return {
    ...STATUS_STYLES[status],
    label: t(`activities:statuses.${status}`),
  };
}

export function formatActivityDateRange(
  startDate: string,
  endDate: string,
): { dateRange: string; timeRange: string; isMultiDay: boolean } {
  const isMultiDay = !isSameDay(startDate, endDate);
  const lastDay = formatShortDate(endDate);
  return {
    dateRange: isMultiDay
      ? `${formatDate(startDate, { day: 'numeric', month: 'short' })} – ${lastDay}`
      : lastDay,
    timeRange: `${formatShortTime(startDate)} – ${formatShortTime(endDate)}`,
    isMultiDay,
  };
}

export function isActivityStarted(startDate: string): boolean {
  return new Date() >= new Date(startDate);
}

export function getActivityTurnoutStats({ attendanceCount }: IActivity) {
  const members = attendanceCount?.members ?? 0;
  const guests = attendanceCount?.guests ?? 0;
  return { members, guests, total: attendanceCount?.total ?? members + guests };
}
