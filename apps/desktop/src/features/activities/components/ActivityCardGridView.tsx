import { useTranslation } from '@jrs/client-core';
import { type IActivity } from '@jrs/shared';
import {
  ArrowCounterClockwise,
  ArrowRight,
  CalendarBlank,
  Clock,
  PencilSimple,
  Plus,
  UserCheck,
} from '@phosphor-icons/react';
import type React from 'react';
import emptyActivitiesImg from '../../../assets/illustrations/empty-activities.jpg';
import {
  CardGridSkeleton,
  EmptyState,
  PaginationControl,
} from '../../../components';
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

interface ActivityCardGridViewProps {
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

export const ActivityCardGridView: React.FC<ActivityCardGridViewProps> = ({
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
    return <CardGridSkeleton cardCount={Math.min(limit, 8)} />;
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
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {activities.map((activity) => {
          const dateInfo = formatActivityDateRange(
            activity.startDate,
            activity.endDate,
          );
          const turnoutStats = getActivityTurnoutStats(activity);

          return (
            <div
              key={activity.id}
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
                      variant="custom"
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        actions.edit(activity);
                      }}
                      className="w-7 h-7 rounded text-outline hover:text-primary-container hover:bg-[#eddcd5] flex items-center justify-center transition-colors cursor-pointer"
                      title={t('common:edit')}
                    >
                      <PencilSimple size={14} weight="bold" />
                    </Button>
                  )}
                  <Button
                    variant="custom"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewDetails(activity);
                    }}
                    className="h-7 px-2.5 rounded bg-surface-container-low hover:bg-primary-container text-primary-container hover:text-white border border-[#e8d5cc] font-semibold text-xs transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>{t('activities:card.details')}</span>
                    <ArrowRight size={12} weight="bold" />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="bg-white rounded-md border border-surface-container-highest shadow-xs py-3 px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-outline">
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
          />
        </div>
      )}
    </div>
  );
};
