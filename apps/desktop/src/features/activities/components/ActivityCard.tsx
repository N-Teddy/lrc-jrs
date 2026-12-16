import { useTranslation } from '@jrs/client-core';
import { type IActivity } from '@jrs/shared';
import {
  ArrowRight,
  CalendarBlank,
  Clock,
  PencilSimple,
  UserCheck,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';
import type { ActivityActions } from '../hooks/use-activity-actions';
import {
  formatActivityDateRange,
  getActivityTurnoutStats,
} from '../utils/activity-ui.utils';
import { ActivityActionMenu } from './ActivityActionMenu';
import {
  ActivityStatusBadge,
  ActivityTypeBadge,
  InterTownBadge,
} from './ActivityBadges';

interface ActivityCardProps {
  activity: IActivity;
  actions: ActivityActions;
  onViewDetails: (activity: IActivity) => void;
  onViewHistory: (activity: IActivity) => void;
}

export function ActivityCard({
  activity,
  actions,
  onViewDetails,
  onViewHistory,
}: ActivityCardProps): React.ReactElement {
  const { t } = useTranslation();

  const dateInfo = formatActivityDateRange(
    activity.startDate,
    activity.endDate,
  );
  const turnoutStats = getActivityTurnoutStats(activity);

  return (
    <div
      onClick={() => onViewDetails(activity)}
      className="bg-white rounded-md border border-surface-container-highest hover:border-primary-container/40 hover:shadow-md transition-all duration-200 p-4 flex flex-col justify-between gap-3 group cursor-pointer"
    >
      {/* Header: Type, Status & Dropdown */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <ActivityTypeBadge type={activity.activityType} />
          <ActivityStatusBadge status={activity.status} />
        </div>

        <ActivityActionMenu
          activity={activity}
          actions={actions}
          onViewDetails={onViewDetails}
          onViewHistory={onViewHistory}
        />
      </div>

      {/* Metadata */}
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-bold text-on-surface line-clamp-2 group-hover:text-primary-container transition-colors">
          {activity.title}
        </h3>
        <InterTownBadge activity={activity} />

        <div className="flex items-center gap-1.5 text-xs text-on-surface-variant">
          <CalendarBlank
            size={14}
            weight="bold"
            className="text-primary-container shrink-0"
          />
          <span className="font-semibold text-on-surface">
            {dateInfo.dateRange}
          </span>
          <span className="text-[#d8cfca]">·</span>
          <Clock size={13} className="text-outline shrink-0" />
          <span className="text-outline">{dateInfo.timeRange}</span>
        </div>
      </div>

      {/* Bottom Actions Footer */}
      <div className="flex items-center justify-between pt-2.5 border-t border-surface-container mt-auto gap-2">
        <div className="flex items-center gap-1.5 text-xs min-w-0">
          <UserCheck
            size={15}
            weight="bold"
            className={
              turnoutStats.total > 0
                ? 'text-brand-secondary shrink-0'
                : 'text-outline shrink-0'
            }
          />
          {turnoutStats.total > 0 ? (
            <span className="text-[11px] font-medium text-on-surface truncate">
              <span className="font-bold">{turnoutStats.total}</span>{' '}
              {turnoutStats.total === 1
                ? t('activities:card.attendee')
                : t('activities:card.attendees')}{' '}
              <span className="text-outline font-normal">
                {t('activities:card.attendanceBreakdown', {
                  members: turnoutStats.members,
                  guests: turnoutStats.guests,
                })}
              </span>
            </span>
          ) : (
            <span className="text-[11px] text-outline truncate">
              {t('activities:card.attendancePending')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {actions.permissionsFor(activity).canEdit && (
            <Button
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                actions.edit(activity);
              }}
              title={t('common:edit')}
            >
              <PencilSimple size={14} weight="bold" />
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails(activity);
            }}
          >
            <span>{t('activities:card.details')}</span>
            <ArrowRight size={12} weight="bold" />
          </Button>
        </div>
      </div>
    </div>
  );
}
