import { AttendanceStatus, type MemberEngagementLevel } from '@jrs/shared';
import { CheckCircle, XCircle } from '@phosphor-icons/react';

export const ATTENDANCE_HISTORY_PAGE_SIZE = 10;

export function getEngagementConfig(level: MemberEngagementLevel) {
  switch (level) {
    case 'COMMITTED':
      return {
        label: 'Committed Fellow',
        badgeBg: 'bg-secondary-container',
        badgeText: 'text-success-text',
        borderColor: 'border-success-border',
        description: 'Consistent participant attending ≥70% of gatherings.',
      };
    case 'OCCASIONAL':
      return {
        label: 'Occasional Attendee',
        badgeBg: 'bg-peach-container',
        badgeText: 'text-on-peach-container',
        borderColor: 'border-peach-border-strong',
        description: 'Active participant attending between 40% and 70%.',
      };
    case 'IRREGULAR':
      return {
        label: 'Irregular Attendance',
        badgeBg: 'bg-surface-container-low',
        badgeText: 'text-on-surface-variant',
        borderColor: 'border-surface-container-highest',
        description:
          'Turnout below 40%. May benefit from community re-engagement.',
      };
    case 'NEEDS_FOLLOW_UP':
      return {
        label: 'Needs Follow-Up',
        badgeBg: 'bg-error-container',
        badgeText: 'text-error',
        borderColor: 'border-peach-border',
        description:
          'Missed 2 or more consecutive gatherings. Immediate follow-up advised.',
      };
    case 'NEW':
      return {
        label: 'New Participant',
        badgeBg: 'bg-surface-container-low',
        badgeText: 'text-outline',
        borderColor: 'border-surface-container-highest',
        description:
          'Recently enrolled in registry with initial gathering records.',
      };
    default:
      return {
        label: 'New Participant',
        badgeBg: 'bg-surface-container-low',
        badgeText: 'text-outline',
        borderColor: 'border-surface-container-highest',
        description:
          'Recently enrolled in registry with initial gathering records.',
      };
  }
}

export function getAttendanceStatusBadge(status: AttendanceStatus) {
  switch (status) {
    case AttendanceStatus.PRESENT:
      return {
        label: 'Present',
        bg: 'bg-secondary-container',
        text: 'text-success-text',
        border: 'border-success-border',
        icon: CheckCircle,
      };
    case AttendanceStatus.ABSENT:
      return {
        label: 'Absent',
        bg: 'bg-error-container',
        text: 'text-error',
        border: 'border-peach-border',
        icon: XCircle,
      };
    default:
      return {
        label: 'Absent',
        bg: 'bg-error-container',
        text: 'text-error',
        border: 'border-peach-border',
        icon: XCircle,
      };
  }
}

export function getFilterLabel(
  t: (key: string) => string,
  key: string,
  fallback: string,
): string {
  const val = t(key);
  if (!val || val === key || val.includes(':')) {
    return fallback;
  }
  return val;
}
