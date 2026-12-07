import type { TFunction } from '@jrs/client-core';
import { ActivityStatus, ActivityType, type IActivity } from '@jrs/shared';
import {
  CalendarBlank,
  ChatCircleText,
  Clock,
  Confetti,
  GraduationCap,
  HandHeart,
  type Icon,
  Megaphone,
  UsersThree,
} from '@phosphor-icons/react';

export interface ActivityTypeConfig {
  label: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  icon: Icon;
}

export interface ActivityStatusConfig {
  label: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  dotColor: string;
  isPulse?: boolean;
}

export function getActivityTypeConfig(
  type: ActivityType,
  t?: TFunction,
): ActivityTypeConfig {
  switch (type) {
    case ActivityType.MONTHLY_MEETING:
      return {
        label: t ? t('activities:types.MONTHLY_MEETING') : 'Monthly Meeting',
        badgeBg: 'bg-peach-container/50',
        badgeText: 'text-on-peach-container',
        badgeBorder: 'border-peach-border-strong/50',
        icon: CalendarBlank,
      };
    case ActivityType.SERVICE:
      return {
        label: t ? t('activities:types.SERVICE') : 'Service',
        badgeBg: 'bg-brand-secondary-subtle',
        badgeText: 'text-brand-secondary',
        badgeBorder: 'border-secondary-container',
        icon: HandHeart,
      };
    case ActivityType.CONFERENCE:
      return {
        label: t ? t('activities:types.CONFERENCE') : 'Conference',
        badgeBg: 'bg-surface-container-low',
        badgeText: 'text-primary-container',
        badgeBorder: 'border-surface-container-highest',
        icon: GraduationCap,
      };
    case ActivityType.RECREATIONAL:
      return {
        label: t ? t('activities:types.RECREATIONAL') : 'Recreational',
        badgeBg: 'bg-surface-container',
        badgeText: 'text-on-surface-variant',
        badgeBorder: 'border-surface-container-highest',
        icon: Confetti,
      };
    case ActivityType.CAUSERIE:
      return {
        label: t ? t('activities:types.CAUSERIE') : 'Causerie',
        badgeBg: 'bg-tertiary-fixed/40',
        badgeText: 'text-tertiary',
        badgeBorder: 'border-peach-border/50',
        icon: ChatCircleText,
      };
    case ActivityType.JPO:
      return {
        label: t ? t('activities:types.JPO') : 'JPO (Portes Ouvertes)',
        badgeBg: 'bg-surface-container-low',
        badgeText: 'text-on-surface',
        badgeBorder: 'border-surface-container-highest',
        icon: Megaphone,
      };
    case ActivityType.AG:
      return {
        label: t ? t('activities:types.AG') : 'Assemblée Générale (AG)',
        badgeBg: 'bg-tertiary-fixed/60',
        badgeText: 'text-[#8c1d18]',
        badgeBorder: 'border-peach-border',
        icon: UsersThree,
      };
    default:
      return {
        label: type,
        badgeBg: 'bg-surface-container-low',
        badgeText: 'text-on-surface-variant',
        badgeBorder: 'border-surface-container-highest',
        icon: Clock,
      };
  }
}

export function getActivityStatusConfig(
  status: ActivityStatus,
  t?: TFunction,
): ActivityStatusConfig {
  switch (status) {
    case ActivityStatus.SCHEDULED:
      return {
        label: t ? t('activities:statuses.SCHEDULED') : 'Scheduled',
        badgeBg: 'bg-surface-container-low',
        badgeText: 'text-primary-container',
        badgeBorder: 'border-peach-container',
        dotColor: 'bg-primary-container',
      };
    case ActivityStatus.IN_PROGRESS:
      return {
        label: t ? t('activities:statuses.IN_PROGRESS') : 'In Progress / Live',
        badgeBg: 'bg-brand-secondary-subtle',
        badgeText: 'text-brand-secondary',
        badgeBorder: 'border-secondary-container',
        dotColor: 'bg-brand-secondary',
        isPulse: true,
      };
    case ActivityStatus.COMPLETED:
      return {
        label: t ? t('activities:statuses.COMPLETED') : 'Completed',
        badgeBg: 'bg-brand-secondary-subtle',
        badgeText: 'text-brand-secondary',
        badgeBorder: 'border-secondary-container',
        dotColor: 'bg-brand-secondary',
      };
    case ActivityStatus.CANCELLED:
      return {
        label: t ? t('activities:statuses.CANCELLED') : 'Cancelled',
        badgeBg: 'bg-error-container/50',
        badgeText: 'text-error',
        badgeBorder: 'border-peach-border',
        dotColor: 'bg-error',
      };
    default:
      return {
        label: status,
        badgeBg: 'bg-surface-container-low',
        badgeText: 'text-on-surface-variant',
        badgeBorder: 'border-surface-container-highest',
        dotColor: 'bg-outline',
      };
  }
}

export function formatActivityDate(dateInput: string | Date): string {
  try {
    const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    if (Number.isNaN(d.getTime())) return String(dateInput);
    return d.toLocaleDateString(undefined, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return String(dateInput);
  }
}

export function formatActivityTime(dateString: string): string {
  try {
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return '';
  }
}

export function formatActivityDateRange(
  startDateStr: string,
  endDateStr?: string,
): { dateRange: string; timeRange: string; isMultiDay: boolean } {
  try {
    const start = new Date(startDateStr);
    const startValid = !Number.isNaN(start.getTime());

    if (!startValid) {
      return {
        dateRange: startDateStr,
        timeRange: '',
        isMultiDay: false,
      };
    }

    const startTime = formatActivityTime(startDateStr);

    if (!endDateStr) {
      return {
        dateRange: formatActivityDate(startDateStr),
        timeRange: startTime,
        isMultiDay: false,
      };
    }

    const end = new Date(endDateStr);
    const endValid = !Number.isNaN(end.getTime());

    if (!endValid) {
      return {
        dateRange: formatActivityDate(startDateStr),
        timeRange: startTime,
        isMultiDay: false,
      };
    }

    const isSameDay =
      start.getFullYear() === end.getFullYear() &&
      start.getMonth() === end.getMonth() &&
      start.getDate() === end.getDate();

    const endTime = formatActivityTime(endDateStr);

    if (isSameDay) {
      return {
        dateRange: formatActivityDate(startDateStr),
        timeRange: endTime ? `${startTime} – ${endTime}` : startTime,
        isMultiDay: false,
      };
    }

    // Multi-day
    const startDayMonth = start.toLocaleDateString(undefined, {
      day: '2-digit',
      month: 'short',
    });
    const endFormatted = formatActivityDate(endDateStr);

    return {
      dateRange: `${startDayMonth} – ${endFormatted}`,
      timeRange: `${startTime} – ${endTime}`,
      isMultiDay: true,
    };
  } catch {
    return {
      dateRange: startDateStr,
      timeRange: '',
      isMultiDay: false,
    };
  }
}

export function isActivityStarted(startDateStr: string): boolean {
  try {
    const start = new Date(startDateStr);
    if (Number.isNaN(start.getTime())) return true;
    return new Date() >= start;
  } catch {
    return true;
  }
}

// fallow-ignore-next-line unused-export
export function getTimeUntilStart(startDateStr: string): string {
  try {
    const start = new Date(startDateStr);
    const now = new Date();
    const diffMs = start.getTime() - now.getTime();

    if (diffMs <= 0) return 'Started';

    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 1) return `Starts in ${diffDays} days`;
    if (diffDays === 1) return 'Starts tomorrow';
    if (diffHours >= 1)
      return `Starts in ${diffHours} hour${diffHours > 1 ? 's' : ''}`;

    const diffMinutes = Math.max(1, Math.floor(diffMs / (1000 * 60)));
    return `Starts in ${diffMinutes} min`;
  } catch {
    return '';
  }
}

export function getActivityTurnoutStats(activity: IActivity) {
  const members = activity.attendanceCount?.members ?? 0;
  const guests = activity.attendanceCount?.guests ?? 0;
  const total = activity.attendanceCount?.total ?? members + guests;

  return {
    members,
    guests,
    total,
    turnoutLabel: `${total} attendee${total === 1 ? '' : 's'}`,
    breakdownLabel: `${members} Mbr${members === 1 ? '' : 's'} + ${guests} Gst`,
  };
}
