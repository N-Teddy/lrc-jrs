import { useTranslation } from '@jrs/client-core';
import type { IDashboardKpis } from '@jrs/shared';
import {
  CalendarBlank,
  ChartLineUp,
  Sparkle,
  Users,
} from '@phosphor-icons/react';
import type React from 'react';
import { StatsCard, StatsNote, StatsOverviewGrid } from '../../../components';
import { colors } from '../../../constants/colors';
import { percentOf, RingGauge, SplitBar } from './charts';

interface DashboardKpiBannerProps {
  kpis: IDashboardKpis;
}

export const DashboardKpiBanner: React.FC<DashboardKpiBannerProps> = ({
  kpis,
}) => {
  const { t } = useTranslation();
  const jrPercent = percentOf(kpis.activeJrCount, kpis.totalMembers);
  const pcPercent = percentOf(kpis.activePcCount, kpis.totalMembers);
  const rate = kpis.averageAttendanceRate;

  return (
    <StatsOverviewGrid>
      <StatsCard
        label={t('dashboard:kpis.communityMembers')}
        value={kpis.totalMembers}
        unit={t('dashboard:kpis.registered')}
        icon={Users}
        footer={
          <SplitFigures
            left={`${kpis.activeJrCount} JR (${jrPercent}%)`}
            right={`${kpis.activePcCount} PC (${pcPercent}%)`}
            parts={[
              {
                key: 'jr',
                percent: jrPercent,
                color: colors.primary,
                title: t('dashboard:kpis.jrTooltip', {
                  count: kpis.activeJrCount,
                }),
              },
              {
                key: 'pc',
                percent: pcPercent,
                color: colors.onSurfaceVariant,
                title: t('dashboard:kpis.pcTooltip', {
                  count: kpis.activePcCount,
                }),
              },
            ]}
          />
        }
      />

      <StatsCard
        label={t('dashboard:kpis.attendanceRate')}
        value={`${rate}%`}
        valueClassName="text-brand-secondary"
        topRight={
          <RingGauge
            percent={rate}
            color={colors.secondary}
            trackColor={colors.secondarySubtle}
            icon={ChartLineUp}
          />
        }
        footer={
          <StatsNote className="text-brand-secondary">
            {rate >= 75
              ? t('dashboard:kpis.attendanceExcellent')
              : rate >= 50
                ? t('dashboard:kpis.attendanceRegular')
                : t('dashboard:kpis.attendanceLow')}
          </StatsNote>
        }
      />

      <StatsCard
        label={t('dashboard:kpis.outreachGuests')}
        value={kpis.totalGuestsReached}
        unit={t('dashboard:kpis.guests')}
        valueClassName="text-primary-container"
        topRight={
          <RingGauge
            percent={kpis.guestAttendanceRate}
            color={colors.primary}
            trackColor={colors.primarySubtle}
            icon={Sparkle}
          />
        }
        footer={
          <StatsNote className="text-primary-container">
            {t('dashboard:kpis.audienceShare', {
              rate: kpis.guestAttendanceRate,
            })}
          </StatsNote>
        }
      />

      <StatsCard
        label={t('dashboard:kpis.plannedActivities')}
        value={kpis.upcomingActivitiesCount}
        unit={t('dashboard:kpis.upcoming')}
        icon={CalendarBlank}
        iconTone="neutral"
        footer={
          <SplitFigures
            left={t('dashboard:kpis.completedCount', {
              count: kpis.completedActivitiesCount,
            })}
            right={t('dashboard:kpis.pendingCount', {
              count: kpis.upcomingActivitiesCount,
            })}
            parts={[
              {
                key: 'completed',
                percent: percentOf(
                  kpis.completedActivitiesCount,
                  kpis.completedActivitiesCount + kpis.upcomingActivitiesCount,
                ),
                color: colors.secondary,
              },
            ]}
          />
        }
      />
    </StatsOverviewGrid>
  );
};

interface SplitFiguresProps extends React.ComponentProps<typeof SplitBar> {
  left: string;
  right: string;
}

function SplitFigures({ left, right, parts }: SplitFiguresProps) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-[10px] font-semibold text-on-surface-variant">
        <span>{left}</span>
        <span>{right}</span>
      </div>
      <SplitBar parts={parts} />
    </div>
  );
}
