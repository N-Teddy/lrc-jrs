import { useTranslation } from '@jrs/client-core';
import type { IRecentActivitySummary } from '@jrs/shared';
import { CalendarCheck, CheckCircle, Clock } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';
import { formatShortDate } from '../../../shared/dates';
import { getActivityTypeConfig } from '../../activities/utils/activity-ui.utils';
import { DashboardCard } from './DashboardCard';

interface RecentActivitiesListCardProps {
  activities: IRecentActivitySummary[];
  onSelectActivity: (id: string) => void;
  onViewAll: () => void;
}

export const RecentActivitiesListCard: React.FC<
  RecentActivitiesListCardProps
> = ({ activities, onSelectActivity, onViewAll }) => {
  const { t } = useTranslation();

  return (
    <DashboardCard
      icon={CalendarCheck}
      iconTone="success"
      title={t('dashboard:recentActivities.title')}
      subtitle={t('dashboard:recentActivities.subtitle')}
      action={
        <Button variant="link" onClick={onViewAll}>
          {t('dashboard:recentActivities.viewAll')}
        </Button>
      }
    >
      {activities.length === 0 ? (
        <p className="py-10 text-center text-xs text-outline">
          {t('dashboard:recentActivities.empty')}
        </p>
      ) : (
        <div className="flex flex-col gap-2 flex-1">
          {activities.map((activity) => {
            const type = getActivityTypeConfig(activity.activityType, t);
            const isLocked = activity.isAttendanceLocked;
            const StatusIcon = isLocked ? CheckCircle : Clock;
            return (
              <Button
                variant="custom"
                key={activity.id}
                onClick={() => onSelectActivity(activity.id)}
                className="group w-full p-3 rounded-sm border border-surface-container-highest bg-surface-container-low/40 hover:bg-surface-container-low flex items-center gap-3 text-left cursor-pointer transition-colors"
              >
                <span
                  className="w-10 h-10 rounded-sm flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: type.color }}
                >
                  <type.icon size={18} weight="bold" />
                </span>

                <span className="flex flex-col gap-0.5 min-w-0 flex-1">
                  <span
                    className="font-bold text-xs text-on-surface truncate group-hover:text-primary-container transition-colors"
                    title={activity.title}
                  >
                    {activity.title}
                  </span>
                  <span className="text-[10px] text-outline font-medium">
                    {formatShortDate(activity.startDate)} • {type.label}
                  </span>
                </span>

                <span className="flex flex-col items-end shrink-0 gap-0.5 text-[10px] font-bold">
                  <span className="text-xs font-black text-on-surface">
                    {t('dashboard:recentActivities.participants', {
                      count: activity.totalPresent,
                    })}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-0.5 px-1.5 rounded-sm ${
                        isLocked
                          ? 'bg-brand-secondary-subtle text-brand-secondary'
                          : 'bg-warning-subtle text-on-peach-container'
                      }`}
                    >
                      <StatusIcon size={10} weight="bold" />
                      {isLocked
                        ? t('dashboard:recentActivities.sealed')
                        : t('dashboard:recentActivities.pending')}
                    </span>
                    <span className="text-outline">
                      ({activity.turnoutRate}%)
                    </span>
                  </span>
                </span>
              </Button>
            );
          })}
        </div>
      )}
    </DashboardCard>
  );
};
