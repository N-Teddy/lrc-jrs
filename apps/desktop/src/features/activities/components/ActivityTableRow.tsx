import { useTranslation } from '@jrs/client-core';
import { type IActivity } from '@jrs/shared';
import { CalendarBlank, Clock } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';
import type { ActivityActions } from '../hooks/use-activity-actions';
import {
  formatActivityDateRange,
  getActivityTypeConfig,
} from '../utils/activity-ui.utils';
import { ActivityActionMenu } from './ActivityActionMenu';
import {
  ActivityStatusBadge,
  ActivityTypeBadge,
  InterTownBadge,
} from './ActivityBadges';

interface ActivityTableRowProps {
  activity: IActivity;
  actions: ActivityActions;
  onViewDetails: (activity: IActivity) => void;
  onViewHistory: (activity: IActivity) => void;
}

export function ActivityTableRow({
  activity,
  actions,
  onViewDetails,
  onViewHistory,
}: ActivityTableRowProps): React.ReactElement {
  const { t } = useTranslation();

  const TypeIcon = getActivityTypeConfig(activity.activityType, t).icon;
  const dateInfo = formatActivityDateRange(
    activity.startDate,
    activity.endDate,
  );

  return (
    <tr className="hover:bg-surface-container-low/60 transition-colors group">
      {/* Activity & Agenda */}
      <td className="py-3.5 px-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-md bg-surface-container-low border border-surface-container-highest flex items-center justify-center text-primary-container shrink-0 shadow-2xs">
            <TypeIcon size={18} weight="duotone" />
          </div>
          <div className="flex flex-col justify-center gap-1 min-w-0 max-w-sm">
            <Button
              variant="custom"
              onClick={() => onViewDetails(activity)}
              className="font-bold text-sm text-on-surface group-hover:text-primary-container transition-colors leading-snug truncate text-left cursor-pointer"
            >
              {activity.title}
            </Button>
            <InterTownBadge activity={activity} />
          </div>
        </div>
      </td>

      {/* Type */}
      <td className="py-3.5 px-3">
        <ActivityTypeBadge type={activity.activityType} showIcon={false} />
      </td>

      {/* Date & Time */}
      <td className="py-3.5 px-3">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 font-semibold text-on-surface">
            <CalendarBlank
              size={14}
              weight="bold"
              className="text-primary-container"
            />
            <span>{dateInfo.dateRange}</span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-outline">
            <Clock size={13} className="text-outline shrink-0" />
            <span>{dateInfo.timeRange}</span>
            {dateInfo.isMultiDay && (
              <span className="px-1.5 py-0.2 rounded-sm bg-surface-container-low border border-surface-container-highest text-[10px] font-bold uppercase text-on-surface-variant">
                {t('activities:table.multiDay')}
              </span>
            )}
          </div>
        </div>
      </td>

      {/* Status & Milestones */}
      <td className="py-3.5 px-3">
        <ActivityStatusBadge status={activity.status} />
      </td>

      {/* Actions */}
      <td className="py-3.5 px-4 text-right">
        <ActivityActionMenu
          activity={activity}
          actions={actions}
          onViewDetails={onViewDetails}
          onViewHistory={onViewHistory}
        />
      </td>
    </tr>
  );
}
