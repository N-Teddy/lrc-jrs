import { useTranslation } from '@jrs/client-core';
import { type IActivity } from '@jrs/shared';
import {
  ArrowCounterClockwise,
  CalendarBlank,
  Clock,
  Plus,
} from '@phosphor-icons/react';
import type React from 'react';
import emptyActivitiesImg from '../../../assets/illustrations/empty-activities.jpg';
import {
  EmptyState,
  PaginationControl,
  TableSkeleton,
} from '../../../components';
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

interface ActivityTableViewProps {
  activities: IActivity[];
  isLoading: boolean;
  total: number;
  page: number;
  limit: number;
  onPageChange: (page: number) => void;
  onViewDetails: (activity: IActivity) => void;
  actions: ActivityActions;
  onViewHistory: (activity: IActivity) => void;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  onPlanActivity?: () => void;
}

export const ActivityTableView: React.FC<ActivityTableViewProps> = ({
  activities,
  isLoading,
  total,
  page,
  limit,
  onPageChange,
  onViewDetails,
  actions,
  onViewHistory,
  hasActiveFilters = false,
  onClearFilters,
  onPlanActivity,
}) => {
  const { t } = useTranslation();
  const totalPages = Math.ceil(total / limit) || 1;

  if (isLoading) {
    return (
      <TableSkeleton
        columns={[
          t('activities:table.activity'),
          t('activities:table.schedule'),
          t('activities:table.status'),
          t('common:actions'),
        ]}
        rowCount={Math.min(limit, 8)}
      />
    );
  }

  if (activities.length === 0) {
    if (hasActiveFilters) {
      return (
        <EmptyState
          size="lg"
          imageSrc={emptyActivitiesImg}
          title={t('activities:filters.noMatchesTitle')}
          description={t('activities:filters.noMatchesDescShort')}
          primaryAction={
            onClearFilters
              ? {
                  label: t('common:clearFilters'),
                  icon: <ArrowCounterClockwise size={15} weight="bold" />,
                  onClick: onClearFilters,
                }
              : undefined
          }
        />
      );
    }

    return (
      <EmptyState
        size="lg"
        imageSrc={emptyActivitiesImg}
        title={t('activities:table.empty')}
        description={t('activities:table.emptyDescShort')}
        primaryAction={
          onPlanActivity
            ? {
                label: t('activities:actions.newActivity'),
                icon: <Plus size={16} weight="bold" />,
                onClick: onPlanActivity,
              }
            : undefined
        }
      />
    );
  }

  return (
    <div className="bg-white rounded-sm border border-surface-container-highest shadow-xs overflow-hidden flex flex-col">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-container-low border-b border-surface-container-highest text-outline text-[11px] font-bold uppercase tracking-wider">
              <th className="py-3 px-4 font-bold min-w-[280px]">
                {t('activities:table.activity')}
              </th>
              <th className="py-3 px-3 font-bold min-w-[130px]">
                {t('activities:table.type')}
              </th>
              <th className="py-3 px-3 font-bold min-w-[190px]">
                {t('activities:table.dates')}
              </th>
              <th className="py-3 px-3 font-bold min-w-[120px]">
                {t('activities:table.status')}
              </th>
              <th className="py-3 px-4 text-right font-bold min-w-[100px]">
                {t('activities:table.actions')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-container-highest text-xs text-on-surface">
            {activities.map((activity) => {
              const TypeIcon = getActivityTypeConfig(
                activity.activityType,
                t,
              ).icon;
              const dateInfo = formatActivityDateRange(
                activity.startDate,
                activity.endDate,
              );

              return (
                <tr
                  key={activity.id}
                  className="hover:bg-surface-container-low/60 transition-colors group"
                >
                  {/* Activity & Agenda */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-md bg-surface-container-low border border-surface-container-highest flex items-center justify-center text-primary-container shrink-0 shadow-2xs">
                        <TypeIcon size={18} weight="duotone" />
                      </div>
                      <div className="flex flex-col justify-center gap-1 min-w-0 max-w-sm">
                        <Button
                          variant="custom"
                          type="button"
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
                    <ActivityTypeBadge
                      type={activity.activityType}
                      showIcon={false}
                    />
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
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="py-3 px-4 bg-surface-container-low border-t border-surface-container-highest flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-outline">
          <span>
            {t('common:showingActivities', {
              start: (page - 1) * limit + 1,
              end: Math.min(page * limit, total),
              total,
            })}
          </span>

          <PaginationControl
            page={page}
            totalPages={totalPages}
            onPageChange={onPageChange}
            variant="white"
          />
        </div>
      )}
    </div>
  );
};
