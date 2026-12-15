import {
  useDashboardOverviewQuery,
  useTownContext,
  useTranslation,
} from '@jrs/client-core';
import type { IAuthUser, IUpcomingBirthday } from '@jrs/shared';
import {
  ArrowClockwise,
  ChartLineUp,
  MapPin,
  WarningCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import { useMemo, useState } from 'react';
import { Button } from '../../../components/Button';
import type { DashboardTabId } from '../hooks/use-dashboard-layout';
import { ActivityTypeBreakdownCard } from './ActivityTypeBreakdownCard';
import { AttendanceTrendCard } from './AttendanceTrendCard';
import { BirthdayCelebrationOverlay } from './BirthdayCelebrationOverlay';
import {
  DashboardDateFilter,
  type DashboardDateSelection,
} from './DashboardDateFilter';
import { DashboardKpiBanner } from './DashboardKpiBanner';
import { DemographicsDistributionCard } from './DemographicsDistributionCard';
import { OperationalAlertsFeedCard } from './OperationalAlertsFeedCard';
import { RecentActivitiesListCard } from './RecentActivitiesListCard';
import { UpcomingActivitySpotlightCard } from './UpcomingActivitySpotlightCard';
import { UpcomingBirthdaysCard } from './UpcomingBirthdaysCard';

interface DashboardOverviewProps {
  user: IAuthUser;
  onSelectTab: (tab: DashboardTabId) => void;
  onOpenActivity: (activityId: string) => void;
  onOpenIntake: () => void;
  onOpenCreateActivity?: () => void;
}

function DashboardSkeleton() {
  const { t } = useTranslation();
  return (
    <div
      className="animate-pulse space-y-4"
      role="status"
      aria-label={t('common:loadingDashboard', 'Loading dashboard')}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {['members', 'attendance', 'activities', 'guests'].map((key) => (
          <div
            key={key}
            className="h-32 rounded-sm border border-surface-container-highest bg-white"
          />
        ))}
      </div>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 h-80 rounded-sm bg-white lg:col-span-8" />
        <div className="col-span-12 h-80 rounded-sm bg-white lg:col-span-4" />
      </div>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 h-96 rounded-sm bg-white xl:col-span-7" />
        <div className="col-span-12 h-96 rounded-sm bg-white xl:col-span-5" />
      </div>
    </div>
  );
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  user,
  onSelectTab,
  onOpenActivity,
  onOpenIntake,
  onOpenCreateActivity,
}) => {
  const { t } = useTranslation();
  const { activeTown } = useTownContext();
  const now = useMemo(() => new Date(), []);
  const [dateSelection, setDateSelection] = useState<DashboardDateSelection>({
    period: 'month',
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  });
  const [celebrant, setCelebrant] = useState<IUpcomingBirthday | null>(null);

  const dashboardQuery = useDashboardOverviewQuery({
    townId: activeTown?.id,
    period: dateSelection.period,
    year: dateSelection.year,
    month: dateSelection.month,
  });

  const firstName = user.fullName?.trim().split(/\s+/)[0] || '';
  const data = dashboardQuery.data;

  return (
    <div className="w-full space-y-5">
      <section className="flex flex-col justify-between gap-4 border-b border-surface-container-highest pb-5 lg:flex-row lg:items-end">
        <div>
          <div className="mb-1.5 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-primary-container">
            <ChartLineUp size={14} weight="bold" />
            {t('dashboard:analyticsLabel', 'Community analytics')}
          </div>
          <h1 className="text-2xl font-black tracking-tight text-on-surface sm:text-3xl">
            {t('dashboard:greeting', {
              name: firstName,
              defaultValue: 'Welcome back, {{name}}',
            })}
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-outline">
            <MapPin size={13} weight="fill" />
            {activeTown?.name ?? t('dashboard:allHubs', 'All hubs')}
            <span className="text-outline/50">•</span>
            {t(
              'dashboard:overviewSubtitle',
              'Live membership, engagement and operational performance',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="custom"
            type="button"
            onClick={() => dashboardQuery.refetch()}
            disabled={dashboardQuery.isFetching}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-sm border border-surface-container-highest bg-white text-outline shadow-xs transition hover:border-peach-border hover:text-primary-container disabled:cursor-wait"
            aria-label={t('dashboard:refresh', 'Refresh dashboard')}
          >
            <ArrowClockwise
              size={17}
              weight="bold"
              className={dashboardQuery.isFetching ? 'animate-spin' : ''}
            />
          </Button>
          <DashboardDateFilter
            value={dateSelection}
            onChange={setDateSelection}
          />
        </div>
      </section>

      {dashboardQuery.isLoading ? (
        <DashboardSkeleton />
      ) : dashboardQuery.isError && !data ? (
        <div className="flex min-h-72 flex-col items-center justify-center rounded-sm border border-dashed border-peach-border bg-white px-6 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-sm bg-error-container text-error">
            <WarningCircle size={25} weight="duotone" />
          </span>
          <h2 className="mt-4 text-base font-extrabold text-on-surface">
            {t('dashboard:errorTitle', 'Dashboard data is unavailable')}
          </h2>
          <p className="mt-1 max-w-md text-xs text-outline">
            {t(
              'dashboard:errorDescription',
              'We could not load the analytics for this reporting period. Check your connection and try again.',
            )}
          </p>
          <Button
            variant="primary"
            size="sm"
            type="button"
            onClick={() => dashboardQuery.refetch()}
            className="mt-4"
          >
            <ArrowClockwise size={15} weight="bold" />
            {t('common:tryAgain', 'Try again')}
          </Button>
        </div>
      ) : (
        <>
          {dashboardQuery.isError && data && (
            <div
              role="status"
              className="rounded-md border border-warning/30 bg-warning-container px-4 py-3 text-sm text-on-surface-variant"
            >
              {t(
                'dashboard:staleDataNotice',
                'Could not refresh this dashboard. Showing the last saved data.',
              )}{' '}
              <button
                type="button"
                className="font-semibold underline"
                onClick={() => dashboardQuery.refetch()}
              >
                {t('common:tryAgain', 'Try again')}
              </button>
            </div>
          )}
          <DashboardKpiBanner kpis={data.kpis} />

          <UpcomingActivitySpotlightCard
            activity={data.upcomingActivity}
            onOpenActivity={onOpenActivity}
            onCreateActivity={onOpenCreateActivity}
          />

          <div className="grid grid-cols-12 items-stretch gap-4">
            <div className="col-span-12 lg:col-span-8 [&>div]:h-full">
              <AttendanceTrendCard trend={data.attendanceTrend} />
            </div>
            <div className="col-span-12 lg:col-span-4 [&>div]:h-full">
              <ActivityTypeBreakdownCard
                distribution={data.activityTypeDistribution}
              />
            </div>
          </div>

          <div className="grid grid-cols-12 items-stretch gap-4">
            <div className="col-span-12 xl:col-span-7 [&>div]:h-full">
              <DemographicsDistributionCard demographics={data.demographics} />
            </div>
            <div className="col-span-12 xl:col-span-5 [&>div]:h-full">
              <UpcomingBirthdaysCard
                birthdays={data.upcomingBirthdays}
                onTriggerCelebration={setCelebrant}
              />
            </div>
          </div>

          <div className="grid grid-cols-12 items-stretch gap-4">
            <div className="col-span-12 xl:col-span-7 [&>div]:h-full">
              <RecentActivitiesListCard
                activities={data.recentActivities}
                onSelectActivity={onOpenActivity}
                onViewAll={() => onSelectTab('activities')}
              />
            </div>
            <div className="col-span-12 xl:col-span-5 [&>div]:h-full">
              <OperationalAlertsFeedCard
                alerts={data.operationalAlerts}
                transfers={data.recentTransfers}
                onNavigateToIntake={onOpenIntake}
                onNavigateToTransfers={() => onSelectTab('transfers')}
              />
            </div>
          </div>
        </>
      )}

      <BirthdayCelebrationOverlay
        celebrants={celebrant ? [celebrant] : []}
        isOpen={Boolean(celebrant)}
        onClose={() => setCelebrant(null)}
      />
    </div>
  );
};
