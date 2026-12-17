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
  /** The last load failed. Known figures stay; unknown ones show "—". */
  isError?: boolean;
  onRetry?: () => void;
  hubName: string;
}

const UNKNOWN = '—';

export const ActivityStatsOverview: React.FC<ActivityStatsOverviewProps> = ({
  stats,
  isLoading,
  isError = false,
  onRetry,
  hubName,
}) => {
  const { t } = useTranslation();
  // Without figures, a failed load must not read as "0 activities".
  const isUnknown = !stats && isError;

  const totalActivities = stats?.totalActivities ?? 0;
  const upcomingCount = stats?.upcomingCount ?? 0;
  const completedCount = stats?.completedCount ?? 0;
  const averageAttendees = stats?.averageAttendees ?? 0;

  return (
    <StatsOverviewGrid
      isLoading={isLoading}
      onRetry={isError && onRetry ? onRetry : undefined}
    >
      <StatsCard
        label={t('activities:stats.totalActivities')}
        value={isUnknown ? UNKNOWN : totalActivities}
        unit={hubName}
        icon={CalendarBlank}
        footer={<StatsNote>{t('activities:stats.descTotal')}</StatsNote>}
      />

      <StatsCard
        label={t('activities:stats.upcomingActivities')}
        value={isUnknown ? UNKNOWN : upcomingCount}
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
        value={isUnknown ? UNKNOWN : completedCount}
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
        value={completedCount > 0 ? averageAttendees : UNKNOWN}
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
