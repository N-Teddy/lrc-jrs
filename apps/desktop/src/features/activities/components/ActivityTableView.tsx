import {
  useTownContext,
  useTranslation,
  useUpdateActivityMutation,
} from '@jrs/client-core';
import { ActivityStatus, type IActivity } from '@jrs/shared';
import {
  ArrowCounterClockwise,
  Bell,
  Buildings,
  CalendarBlank,
  Clock,
  Plus,
} from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import emptyActivitiesImg from '../../../assets/illustrations/empty-activities.jpg';
import {
  EmptyState,
  PaginationControl,
  TableSkeleton,
} from '../../../components';
import { Button } from '../../../components/Button';
import {
  formatActivityDateRange,
  getActivityStatusConfig,
  getActivityTypeConfig,
} from '../utils/activity-ui.utils';
import { ActivityActionMenu } from './ActivityActionMenu';
import { CancelActivityModal } from './CancelActivityModal';

interface ActivityTableViewProps {
  activities: IActivity[];
  isLoading: boolean;
  total: number;
  page: number;
  limit: number;
  onPageChange: (page: number) => void;
  onViewDetails: (activity: IActivity) => void;
  onEditActivity: (activity: IActivity) => void;
  onViewHistory: (activity: IActivity) => void;
  onDeleteActivity?: (activity: IActivity) => void;
  isPrivileged: boolean;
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
  onEditActivity,
  onViewHistory,
  onDeleteActivity,
  isPrivileged,
  hasActiveFilters = false,
  onClearFilters,
  onPlanActivity,
}) => {
  const { t } = useTranslation();
  const { activeTownId } = useTownContext();
  const updateActivityMutation = useUpdateActivityMutation();
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [activityToCancel, setActivityToCancel] = useState<IActivity | null>(
    null,
  );

  const totalPages = Math.ceil(total / limit) || 1;

  const handleCancelActivity = (activity: IActivity) => {
    setActivityToCancel(activity);
  };

  const handleConfirmCancel = async () => {
    if (!activityToCancel) return;
    await updateActivityMutation.mutateAsync({
      id: activityToCancel.id,
      dto: {
        status: ActivityStatus.CANCELLED,
        changeReason: t(
          'activities:detail.cancelReason',
          'Activity cancelled by coordinator',
        ),
      },
    });
    setActivityToCancel(null);
  };

  const handleUndoCancel = async (activity: IActivity) => {
    await updateActivityMutation.mutateAsync({
      id: activity.id,
      dto: {
        status: ActivityStatus.SCHEDULED,
        changeReason: t(
          'activities:detail.restoreReason',
          'Activity cancellation reversed and restored',
        ),
      },
    });
  };

  if (isLoading) {
    return (
      <TableSkeleton
        columns={[
          t('activities:table.activity', 'Activity Title'),
          t('activities:table.schedule', 'Date & Venue'),
          t('activities:table.status', 'Status'),
          t('common:actions', 'Actions'),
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
          imageAlt="No activities match filters"
          title={t(
            'activities:filters.noMatchesTitle',
            'No activities match your filters',
          )}
          description={t(
            'activities:filters.noMatchesDescShort',
            'Try adjusting your search terms or filters.',
          )}
          primaryAction={
            onClearFilters
              ? {
                  label: t('common:clearFilters', 'Clear all filters'),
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
        imageAlt="No activities"
        title={t('activities:table.empty', 'No activities scheduled yet')}
        description={t(
          'activities:table.emptyDescShort',
          'No scheduled activities in this hub yet.',
        )}
        primaryAction={
          isPrivileged && onPlanActivity
            ? {
                label: t(
                  'activities:actions.newActivity',
                  'Plan First Activity',
                ),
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
            {activities.map((activity, index) => {
              const typeConfig = getActivityTypeConfig(
                activity.activityType,
                t,
              );
              const statusConfig = getActivityStatusConfig(activity.status, t);
              const dateInfo = formatActivityDateRange(
                activity.startDate,
                activity.endDate,
              );
              const TypeIcon = typeConfig.icon;
              const isHostTown =
                !activeTownId ||
                activeTownId === (activity.hostTownId || activity.townId);
              const isParticipating = Boolean(
                activeTownId &&
                  !isHostTown &&
                  activity.includedTownIds?.includes(activeTownId),
              );

              return (
                <tr
                  key={activity.id}
                  className={`hover:bg-surface-container-low/60 transition-colors group ${
                    openMenuId === activity.id ? 'relative z-30' : ''
                  }`}
                >
                  {/* Activity & Agenda */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-md bg-surface-container-low border border-surface-container-highest flex items-center justify-center text-primary-container shrink-0 shadow-2xs">
                        <TypeIcon size={18} weight="duotone" />
                      </div>
                      <div className="flex flex-col justify-center min-w-0 max-w-sm">
                        <Button
                          variant="custom"
                          type="button"
                          onClick={() => onViewDetails(activity)}
                          className="font-bold text-sm text-on-surface group-hover:text-primary-container transition-colors leading-snug truncate text-left cursor-pointer"
                        >
                          {activity.title}
                        </Button>
                        {isParticipating && (
                          <div className="flex items-center mt-1">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[10px] font-bold border bg-brand-secondary-subtle text-brand-secondary border-secondary-container">
                              <Buildings size={11} weight="bold" />
                              <span>
                                {t(
                                  'activities:detail.interTownHost',
                                  'Inter-Town · Host: {{host}}',
                                  {
                                    host:
                                      activity.hostTown?.name ||
                                      activity.town?.name ||
                                      t('activities:detail.otherHost', 'Other'),
                                  },
                                )}
                              </span>
                            </span>
                          </div>
                        )}
                        {!isParticipating &&
                          (activity.includedTownIds?.length ?? 0) > 0 && (
                            <div className="flex items-center mt-1">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[10px] font-medium border bg-surface-container-low text-primary-container border-surface-container-highest">
                                <Buildings size={11} weight="duotone" />
                                <span>
                                  +{activity.includedTownIds?.length}{' '}
                                  {activity.includedTownIds?.length === 1
                                    ? t(
                                        'activities:interTown.singleTown',
                                        'participating city',
                                      )
                                    : t(
                                        'activities:interTown.multipleTowns',
                                        'participating cities',
                                      )}
                                </span>
                              </span>
                            </div>
                          )}
                      </div>
                    </div>
                  </td>

                  {/* Type */}
                  <td className="py-3.5 px-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-sm text-[10px] font-bold border ${typeConfig.badgeBg} ${typeConfig.badgeText} ${typeConfig.badgeBorder}`}
                    >
                      {typeConfig.label}
                    </span>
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
                            {t('activities:table.multiDay', 'Multi-Day')}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Status & Milestones */}
                  <td className="py-3.5 px-3">
                    <div className="flex flex-col gap-1 items-start">
                      <span
                        className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-sm text-[10px] font-semibold border ${statusConfig.badgeBg} ${statusConfig.badgeText} ${statusConfig.badgeBorder}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${statusConfig.dotColor} ${
                            statusConfig.isPulse ? 'animate-pulse' : ''
                          }`}
                        />
                        {statusConfig.label}
                      </span>

                      {activity.remindersSent?.includes('1_WEEK') ? (
                        <span
                          title={t(
                            'activities:reminders.d7Title',
                            '7-Day Final Call (D-7)',
                          )}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[9px] font-bold bg-brand-secondary-subtle text-brand-secondary border border-secondary-container"
                        >
                          <Bell size={10} weight="fill" />
                          <span>
                            {t('activities:reminders.d7Pill', 'D-7 Sent')}
                          </span>
                        </span>
                      ) : activity.remindersSent?.includes('2_WEEKS') ? (
                        <span
                          title={t(
                            'activities:reminders.d14Title',
                            '14-Day Advance Notice (D-14)',
                          )}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[9px] font-bold bg-[#fff0eb] text-primary-container border border-peach-subtle"
                        >
                          <Bell size={10} weight="fill" />
                          <span>
                            {t('activities:reminders.d14Pill', 'D-14 Sent')}
                          </span>
                        </span>
                      ) : null}
                    </div>
                  </td>

                  {/* Actions */}
                  <td
                    className="py-3.5 px-4 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <ActivityActionMenu
                      activity={activity}
                      isOpen={openMenuId === activity.id}
                      onToggle={() =>
                        setOpenMenuId(
                          openMenuId === activity.id ? null : activity.id,
                        )
                      }
                      onClose={() => setOpenMenuId(null)}
                      onViewDetails={onViewDetails}
                      onEditActivity={onEditActivity}
                      onViewHistory={onViewHistory}
                      onCancelActivity={handleCancelActivity}
                      onUndoCancelActivity={handleUndoCancel}
                      onDeleteActivity={onDeleteActivity}
                      isPrivileged={isPrivileged}
                      openUpwards={
                        activities.length > 1 &&
                        index >=
                          Math.max(
                            1,
                            activities.length -
                              (activities.length >= 5 ? 3 : 2),
                          )
                      }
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
            }) ||
              `Showing ${(page - 1) * limit + 1} - ${Math.min(page * limit, total)} of ${total} activities`}
          </span>

          <PaginationControl
            page={page}
            totalPages={totalPages}
            onPageChange={onPageChange}
            variant="white"
          />
        </div>
      )}

      {/* Cancel Activity Confirmation Modal */}
      <CancelActivityModal
        isOpen={Boolean(activityToCancel)}
        onClose={() => setActivityToCancel(null)}
        onConfirm={handleConfirmCancel}
        activityTitle={activityToCancel?.title}
        isLoading={updateActivityMutation.isPending}
      />
    </div>
  );
};
