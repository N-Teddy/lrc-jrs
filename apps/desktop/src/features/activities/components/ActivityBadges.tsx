import { useTownContext, useTranslation } from '@jrs/client-core';
import type { ActivityStatus, ActivityType, IActivity } from '@jrs/shared';
import { Buildings } from '@phosphor-icons/react';
import type React from 'react';
import {
  getActivityStatusConfig,
  getActivityTypeConfig,
} from '../utils/activity-ui.utils';

const BASE =
  'inline-flex items-center gap-1 w-fit rounded-sm border font-bold whitespace-nowrap';
const SIZES = {
  sm: 'px-2 py-0.5 text-[10px]',
  md: 'px-2.5 py-1 text-xs',
};

interface BadgeProps {
  size?: keyof typeof SIZES;
}

export function ActivityTypeBadge({
  type,
  showIcon = true,
  size = 'sm',
}: BadgeProps & {
  type: ActivityType;
  showIcon?: boolean;
}): React.ReactElement {
  const { t } = useTranslation();
  const config = getActivityTypeConfig(type, t);
  return (
    <span
      className={`${BASE} ${SIZES[size]} ${config.badgeBg} ${config.badgeText} ${config.badgeBorder}`}
    >
      {showIcon && <config.icon size={size === 'sm' ? 12 : 14} weight="bold" />}
      {config.label}
    </span>
  );
}

export function ActivityStatusBadge({
  status,
  size = 'sm',
}: BadgeProps & { status: ActivityStatus }): React.ReactElement {
  const { t } = useTranslation();
  const config = getActivityStatusConfig(status, t);
  return (
    <span
      className={`${BASE} ${SIZES[size]} ${config.badgeBg} ${config.badgeText} ${config.badgeBorder}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${config.dotColor} ${config.isPulse ? 'animate-pulse' : ''}`}
      />
      {config.label}
    </span>
  );
}

/** Names the host to a town that was invited, and counts the guest towns for the others. */
export function InterTownBadge({
  activity,
  size = 'sm',
}: BadgeProps & { activity: IActivity }): React.ReactElement | null {
  const { t } = useTranslation();
  const { activeTownId } = useTownContext();
  const guestTownIds = activity.includedTownIds ?? [];
  if (guestTownIds.length === 0) return null;

  const isGuest =
    activeTownId &&
    activeTownId !== (activity.hostTownId || activity.townId) &&
    guestTownIds.includes(activeTownId);

  return (
    <span
      className={`${BASE} ${SIZES[size]} ${
        isGuest
          ? 'bg-brand-secondary-subtle text-brand-secondary border-secondary-container'
          : 'bg-surface-container-low text-primary-container border-surface-container-highest'
      }`}
    >
      <Buildings size={size === 'sm' ? 11 : 13} weight="bold" />
      {isGuest
        ? t('activities:detail.interTownHost', {
            host:
              activity.hostTown?.name ||
              activity.town?.name ||
              t('activities:detail.otherHost'),
          })
        : `+${guestTownIds.length} ${t(
            guestTownIds.length === 1
              ? 'activities:interTown.singleTown'
              : 'activities:interTown.multipleTowns',
          )}`}
    </span>
  );
}
