import {
  useActivitiesQuery,
  useActivityDetailQuery,
  useActivityStatsQuery,
  useTownContext,
  useTranslation,
} from '@jrs/client-core';
import { ActivityStatus, type ActivityType, type IActivity } from '@jrs/shared';
import { ArrowLeft, CircleNotch, Plus } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import emptyActivitiesImg from '../../../assets/illustrations/empty-activities.jpg';
import { Button } from '../../../components/Button';
import { PageHeader } from '../../../components/PageHeader';
import { QueryErrorNotice } from '../../../components/QueryErrorNotice';
import { RecordList } from '../../../components/RecordList';
import { ActivityDetailTab, ViewMode } from '../../../constants/enums';
import { useFilterState } from '../../../shared/filtering';
import { useActivityActions } from '../hooks/use-activity-actions';
import { ActivityCalendarView } from './ActivityCalendarView';
import { ActivityCard } from './ActivityCard';
import { ActivityDetailPage } from './ActivityDetailPage';
import { ActivityFilterToolbar } from './ActivityFilterToolbar';
import { ActivityFormModal } from './ActivityFormModal';
import { ActivityStatsOverview } from './ActivityStatsOverview';
import { ActivityTableRow } from './ActivityTableRow';

export interface ActivitiesFeatureProps {
  initialActivityId?: string | null;
  initialTab?: ActivityDetailTab;
  onClearInitialActivityId?: () => void;
}

export const ActivitiesFeature: React.FC<ActivitiesFeatureProps> = ({
  initialActivityId,
  initialTab = ActivityDetailTab.Overview,
  onClearInitialActivityId,
}) => {
  const { t } = useTranslation();
  const { activeTown, activeTownId, canWrite } = useTownContext();

  // The open activity. Its data always comes from the server's copy.
  const [opened, setOpened] = useState(
    initialActivityId ? { id: initialActivityId, tab: initialTab } : null,
  );

  // Filter & View State
  const {
    search,
    searchQuery,
    setSearch,
    filters,
    setFilter,
    viewMode,
    setViewMode,
    page,
    setPage,
    setFilters,
    reset: handleClearFilters,
    isFilterActive,
  } = useFilterState<
    {
      year: number | undefined;
      month: number | undefined;
      activityTypeFilter: ActivityType | 'all';
      statusFilter: ActivityStatus | 'all';
    },
    ViewMode
  >({
    filters: {
      year: new Date().getFullYear(),
      month: undefined,
      activityTypeFilter: 'all',
      statusFilter: 'all',
    },
    viewMode: ViewMode.Table,
  });
  const { year, month, activityTypeFilter, statusFilter } = filters;
  const limit = viewMode === ViewMode.Grid ? 12 : 10;

  // Modals State
  const [isCreating, setIsCreating] = useState(false);
  const effectiveTownId = activeTownId || undefined;

  const { data: statsData, isLoading: isStatsLoading } = useActivityStatsQuery({
    townId: effectiveTownId,
    year,
    month,
  });

  const calendarActiveMonth = month ?? new Date().getMonth() + 1;
  const calendarActiveYear = year ?? new Date().getFullYear();

  const queryParams = {
    townId: effectiveTownId,
    year: viewMode === ViewMode.Calendar ? calendarActiveYear : year,
    month: viewMode === ViewMode.Calendar ? calendarActiveMonth : month,
    activityType: activityTypeFilter !== 'all' ? activityTypeFilter : undefined,
    status: statusFilter !== 'all' ? statusFilter : undefined,
    search: searchQuery,
    page: viewMode === ViewMode.Calendar ? 1 : page,
    limit: viewMode === ViewMode.Calendar ? 100 : limit,
  };

  const activitiesQuery = useActivitiesQuery(queryParams);
  const activities = activitiesQuery.data?.items ?? [];

  const openedQuery = useActivityDetailQuery(opened?.id ?? '');
  const openedActivity =
    openedQuery.data ??
    activities.find((activity) => activity.id === opened?.id);

  const handleViewDetails = (activity: IActivity) =>
    setOpened({ id: activity.id, tab: ActivityDetailTab.Overview });

  const handleViewHistory = (activity: IActivity) =>
    setOpened({ id: activity.id, tab: ActivityDetailTab.History });

  const handleCloseActivity = () => {
    setOpened(null);
    onClearInitialActivityId?.();
  };

  const handleOpenCreateModal = () => setIsCreating(true);

  const { actions, dialogs } = useActivityActions({
    onDeleted: (id) => {
      if (opened?.id === id) handleCloseActivity();
    },
  });

  const hasActiveFilters = Boolean(
    search.trim() ||
      isFilterActive('activityTypeFilter') ||
      isFilterActive('statusFilter') ||
      isFilterActive('year') ||
      isFilterActive('month'),
  );

  const hubName = activeTown?.name || t('common:country');

  return (
    <div className="w-full flex flex-col gap-6 animate-in fade-in duration-200">
      {opened ? (
        openedActivity ? (
          <ActivityDetailPage
            key={`${opened.id}-${opened.tab}`}
            activity={openedActivity}
            onBack={handleCloseActivity}
            actions={actions}
            initialTab={opened.tab}
          />
        ) : openedQuery.isError || openedQuery.isPaused ? (
          <div className="flex flex-col items-start gap-3">
            <Button variant="ghost" onClick={handleCloseActivity}>
              <ArrowLeft size={16} weight="bold" />
              {t('activities:detail.backToActivities')}
            </Button>
            <QueryErrorNotice onRetry={() => void openedQuery.refetch()} />
          </div>
        ) : (
          <div className="p-16 flex flex-col items-center justify-center text-center gap-3 bg-white rounded-xl border border-surface-container-highest shadow-xs">
            <CircleNotch
              size={32}
              className="animate-spin text-primary-container"
            />
            <p className="text-xs font-bold text-on-surface-variant">
              {t('common:loading')}
            </p>
          </div>
        )
      ) : (
        /* Main Activities Hub View */
        <>
          {/* 1. Header */}
          <PageHeader
            title={t('activities:title')}
            subtitle={t('activities:subtitle')}
          />

          {/* KPI Overview Metrics */}
          <ActivityStatsOverview
            stats={statsData}
            isLoading={isStatsLoading}
            hubName={hubName}
          />

          {/* Filter & Navigation Toolbar */}
          <ActivityFilterToolbar
            search={search}
            onSearchChange={setSearch}
            year={year}
            onYearChange={(v) => setFilter('year', v)}
            month={month}
            onMonthChange={(v) => setFilter('month', v)}
            activityType={activityTypeFilter}
            onActivityTypeChange={(v) => setFilter('activityTypeFilter', v)}
            status={statusFilter}
            onStatusChange={(v) => setFilter('statusFilter', v)}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onOpenCreateModal={handleOpenCreateModal}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleClearFilters}
          />

          {/* Multi-View Content */}
          {viewMode !== ViewMode.Calendar ? (
            <RecordList
              query={activitiesQuery}
              page={page}
              limit={limit}
              onPageChange={setPage}
              view={viewMode}
              columns={[
                t('activities:table.activity'),
                t('activities:table.type'),
                t('activities:table.dates'),
                t('activities:table.status'),
                t('common:actions'),
              ]}
              renderRow={(activity) => (
                <ActivityTableRow
                  activity={activity}
                  actions={actions}
                  onViewDetails={handleViewDetails}
                  onViewHistory={handleViewHistory}
                />
              )}
              renderCard={(activity) => (
                <ActivityCard
                  activity={activity}
                  actions={actions}
                  onViewDetails={handleViewDetails}
                  onViewHistory={handleViewHistory}
                />
              )}
              image={emptyActivitiesImg}
              empty={{
                title: t('activities:table.empty'),
                description: t('activities:table.emptyDescShort'),
                action: canWrite
                  ? {
                      label: t('activities:actions.newActivity'),
                      icon: <Plus size={16} weight="bold" />,
                      onClick: handleOpenCreateModal,
                    }
                  : undefined,
              }}
              noMatch={{
                title: t('activities:filters.noMatchesTitle'),
                description: t('activities:filters.noMatchesDescShort'),
              }}
              onClearFilters={hasActiveFilters ? handleClearFilters : undefined}
            />
          ) : activitiesQuery.isError ? (
            <QueryErrorNotice onRetry={() => void activitiesQuery.refetch()} />
          ) : (
            <ActivityCalendarView
              activities={activities}
              isLoading={activitiesQuery.isLoading}
              selectedYear={calendarActiveYear}
              selectedMonth={calendarActiveMonth}
              onMonthChange={(newYear, newMonth) => {
                setFilters({ year: newYear, month: newMonth });
              }}
              onViewDetails={handleViewDetails}
              actions={actions}
            />
          )}
        </>
      )}

      {/* Modals */}
      {isCreating && <ActivityFormModal onClose={() => setIsCreating(false)} />}
      {dialogs}
    </div>
  );
};
