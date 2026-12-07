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
import { StatsOverviewSkeleton } from '../../../components';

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

  if (isLoading) {
    return <StatsOverviewSkeleton />;
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Total Gatherings */}
      <div className="bg-white p-5 rounded-lg border border-surface-container-highest shadow-xs flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-bold text-outline uppercase tracking-wider">
              {t('activities:stats.totalActivities')}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-on-surface tracking-tight">
                {totalActivities}
              </span>
              <span className="text-xs font-semibold text-outline">
                {hubName}
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-on-primary-container border border-peach-container flex items-center justify-center text-primary-container">
            <CalendarBlank size={22} weight="duotone" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-on-surface-variant">
          <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />
          <span>Recorded community cycle</span>
        </div>
      </div>

      {/* 2. Upcoming Gatherings */}
      <div className="bg-white p-5 rounded-lg border border-surface-container-highest shadow-xs flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-bold text-outline uppercase tracking-wider">
              {t('activities:stats.upcomingActivities')}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-on-surface tracking-tight">
                {upcomingCount}
              </span>
              <span className="text-xs font-semibold text-brand-secondary">
                Scheduled
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-brand-secondary-subtle border border-secondary-container flex items-center justify-center text-brand-secondary">
            <FlagBanner size={22} weight="duotone" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-brand-secondary">
          <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary animate-pulse" />
          <span>Next scheduled sessions active</span>
        </div>
      </div>

      {/* 3. Completed Sessions */}
      <div className="bg-white p-5 rounded-lg border border-surface-container-highest shadow-xs flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-bold text-outline uppercase tracking-wider">
              {t('activities:stats.completedActivities')}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-on-surface tracking-tight">
                {completedCount}
              </span>
              <span className="text-xs font-semibold text-outline">
                Sessions
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-surface-container-low border border-surface-container-highest flex items-center justify-center text-on-surface">
            <CalendarCheck size={22} weight="duotone" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-outline">
          <CheckCircle
            size={14}
            weight="fill"
            className="text-brand-secondary"
          />
          <span>Archived & audited logs</span>
        </div>
      </div>

      {/* 4. Average Attendance Turnout / Guests */}
      <div className="bg-white p-5 rounded-lg border border-surface-container-highest shadow-xs flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-bold text-outline uppercase tracking-wider">
              {t('activities:stats.avgAttendance')}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-on-surface tracking-tight">
                {avgAttendanceRate > 0
                  ? `${avgAttendanceRate}%`
                  : `${totalGuestsReached}`}
              </span>
              <span className="text-xs font-semibold text-outline">
                {avgAttendanceRate > 0 ? 'Turnout Rate' : 'Guests reached'}
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-on-primary-container border border-peach-container flex items-center justify-center text-primary-container">
            <Users size={22} weight="duotone" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-brand-secondary">
          <TrendUp size={14} weight="bold" />
          <span>Turnout tracked across community</span>
        </div>
      </div>
    </div>
  );
};
