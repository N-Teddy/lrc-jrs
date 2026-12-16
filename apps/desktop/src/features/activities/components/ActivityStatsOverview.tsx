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
import { StatsCard, StatsNote, StatsOverviewGrid } from '../../../components';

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
  const averageAttendees = stats?.averageAttendees ?? 0;

  return (
    <StatsOverviewGrid isLoading={isLoading}>
      <StatsCard
        label={t('activities:stats.totalActivities')}
        value={totalActivities}
        unit={hubName}
        icon={CalendarBlank}
        footer={<StatsNote>{t('activities:stats.descTotal')}</StatsNote>}
      />

      <StatsCard
        label={t('activities:stats.upcomingActivities')}
        value={upcomingCount}
        icon={FlagBanner}
        iconTone="success"
        footer={
          <StatsNote className="text-brand-secondary">
            {t('activities:stats.descUpcoming')}
          </StatsNote>
        }
      />

      <StatsCard
        label={t('activities:stats.completedActivities')}
        value={completedCount}
        icon={CalendarCheck}
        iconTone="neutral"
        footer={
          <StatsNote icon={CheckCircle} className="text-outline">
            {t('activities:stats.descCompleted')}
          </StatsNote>
        }
      />

      <StatsCard
        label={t('activities:stats.avgAttendance')}
        value={completedCount > 0 ? averageAttendees : '—'}
        unit={t('activities:stats.unitPerActivity')}
        icon={Users}
        footer={
          <StatsNote icon={TrendUp} className="text-brand-secondary">
            {t('activities:stats.descAvg')}
          </StatsNote>
        }
      />
    </StatsOverviewGrid>
  );
};
