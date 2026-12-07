import { useTranslation } from '@jrs/client-core';
import type { IActivityStats } from '@jrs/shared';
import {
  CalendarBlank,
  CalendarCheck,
  CheckCircle,
  FlagBanner,
  TrendUp,
  Users,
} from '@phosphor-icons/react';
import type React from 'react';
import { StatsCard, StatsOverviewGrid } from '../../../components';

interface ActivityStatsOverviewProps {
  stats: IActivityStats | undefined;
  isLoading: boolean;
  hubName: string;
}

export const ActivityStatsOverview: React.FC<ActivityStatsOverviewProps> = ({
  stats,
  isLoading,
  hubName,
}) => {
  const { t } = useTranslation();

  const totalActivities = stats?.totalActivities ?? 0;
  const upcomingCount = stats?.upcomingCount ?? 0;
  const completedCount = stats?.completedCount ?? 0;
  const avgAttendanceRate = stats?.avgAttendanceRate ?? 0;
  const totalGuestsReached = stats?.totalGuestsReached ?? 0;

  return (
    <StatsOverviewGrid
      isLoading={isLoading}
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      skeletonClassName="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
    >
      {/* 1. Total Gatherings */}
      <StatsCard
        label={t('activities:stats.totalActivities')}
        value={totalActivities}
        unit={hubName}
        icon={CalendarBlank}
        footer={
          <div className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-on-surface-variant">
            <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />
            <span>
              {t('activities:stats.descTotal', 'Recorded community cycle')}
            </span>
          </div>
        }
      />

      {/* 2. Upcoming Gatherings */}
      <StatsCard
        label={t('activities:stats.upcomingActivities')}
        value={upcomingCount}
        unit="Scheduled"
        unitClassName="text-xs font-semibold text-brand-secondary"
        icon={FlagBanner}
        iconClassName="w-10 h-10 rounded-lg bg-brand-secondary-subtle border border-secondary-container flex items-center justify-center text-brand-secondary"
        footer={
          <div className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-brand-secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary animate-pulse" />
            <span>
              {t(
                'activities:stats.descUpcoming',
                'Next scheduled sessions active',
              )}
            </span>
          </div>
        }
      />

      {/* 3. Completed Sessions */}
      <StatsCard
        label={t('activities:stats.completedActivities')}
        value={completedCount}
        unit="Sessions"
        icon={CalendarCheck}
        iconClassName="w-10 h-10 rounded-lg bg-surface-container-low border border-surface-container-highest flex items-center justify-center text-on-surface"
        footer={
          <div className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-outline">
            <CheckCircle
              size={14}
              weight="fill"
              className="text-brand-secondary"
            />
            <span>
              {t('activities:stats.descCompleted', 'Archived & audited logs')}
            </span>
          </div>
        }
      />

      {/* 4. Average Attendance Turnout / Guests */}
      <StatsCard
        label={t('activities:stats.avgAttendance')}
        value={
          avgAttendanceRate > 0
            ? `${avgAttendanceRate}%`
            : `${totalGuestsReached}`
        }
        unit={
          avgAttendanceRate > 0
            ? t('activities:stats.unitTurnout', 'Turnout Rate')
            : t('activities:stats.unitGuests', 'Guests reached')
        }
        icon={Users}
        footer={
          <div className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-brand-secondary">
            <TrendUp size={14} weight="bold" />
            <span>
              {t(
                'activities:stats.descAvg',
                'Turnout tracked across community',
              )}
            </span>
          </div>
        }
      />
    </StatsOverviewGrid>
  );
};
