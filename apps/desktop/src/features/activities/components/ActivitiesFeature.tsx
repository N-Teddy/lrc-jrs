import {
  useActivitiesQuery,
  useActivityDetailQuery,
  useActivityStatsQuery,
  useDeleteActivityMutation,
  useTownContext,
  useTranslation,
} from '@jrs/client-core';
import { ActivityStatus, type ActivityType, type IActivity } from '@jrs/shared';
import { ArrowLeft, CircleNotch } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { Button } from '../../../components/Button';
import { PageHeader } from '../../../components/PageHeader';
import { QueryErrorNotice } from '../../../components/QueryErrorNotice';
import { ActivityDetailTab, ViewMode } from '../../../constants/enums';
import { useFilterState } from '../../../shared/filtering';
import { ActivityCalendarView } from './ActivityCalendarView';
import { ActivityCardGridView } from './ActivityCardGridView';
import { ActivityDetailPage } from './ActivityDetailPage';
import { ActivityFilterToolbar } from './ActivityFilterToolbar';
import { ActivityFormModal } from './ActivityFormModal';
import { ActivityStatsOverview } from './ActivityStatsOverview';
import { ActivityTableView } from './ActivityTableView';
import { DeleteActivityDialog } from './DeleteActivityDialog';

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
  const [editingActivity, setEditingActivity] = useState<IActivity | null>(
    null,
  );
  const [deletingActivity, setDeletingActivity] = useState<IActivity | null>(
    null,
  );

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

  const { data: activitiesData, isLoading: isActivitiesLoading } =
    useActivitiesQuery(queryParams);

  const activities = activitiesData?.items ?? [];
  const total = activitiesData?.total ?? 0;

  const openedQuery = useActivityDetailQuery(opened?.id ?? '');
  const openedActivity =
    openedQuery.data ??
    activities.find((activity) => activity.id === opened?.id);

  const deleteActivityMutation = useDeleteActivityMutation();

  const handleViewDetails = (activity: IActivity) =>
    setOpened({ id: activity.id, tab: ActivityDetailTab.Overview });

  const handleViewHistory = (activity: IActivity) =>
    setOpened({ id: activity.id, tab: ActivityDetailTab.History });

  const handleCloseActivity = () => {
    setOpened(null);
    onClearInitialActivityId?.();
  };

  const handleOpenCreateModal = () => setIsCreating(true);

  const handleConfirmDelete = async (id: string) => {
    await deleteActivityMutation.mutateAsync(id);
    if (opened?.id === id) handleCloseActivity();
  };

  const hasActiveFilters = Boolean(
    search.trim() ||
      isFilterActive('activityTypeFilter') ||
      isFilterActive('statusFilter') ||
      isFilterActive('month'),
  );

  const hubName = activeTown?.name || 'Cameroon';

  return (
    <div className="w-full flex flex-col gap-6 animate-in fade-in duration-200">
      {opened ? (
        openedActivity ? (
          <ActivityDetailPage
            key={`${opened.id}-${opened.tab}`}
            activity={openedActivity}
            onBack={handleCloseActivity}
            onEditActivity={setEditingActivity}
            onDeleteActivity={setDeletingActivity}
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
            title={t('activities:title', 'Activities Management')}
            subtitle={t(
              'activities:subtitle',
              'Schedule, track, and monitor church gatherings and reports',
            )}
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
            onClearFilters={handleClearFilters}
          />

          {/* Multi-View Content */}
          {viewMode === ViewMode.Table ? (
            <ActivityTableView
              activities={activities}
              isLoading={isActivitiesLoading}
              total={total}
              page={page}
              limit={limit}
              onPageChange={setPage}
              onViewDetails={handleViewDetails}
              onEditActivity={setEditingActivity}
              onViewHistory={handleViewHistory}
              onDeleteActivity={setDeletingActivity}
              hasActiveFilters={hasActiveFilters}
              onClearFilters={handleClearFilters}
              onPlanActivity={canWrite ? handleOpenCreateModal : undefined}
            />
          ) : viewMode === ViewMode.Grid ? (
            <ActivityCardGridView
              activities={activities}
              isLoading={isActivitiesLoading}
              total={total}
              page={page}
              limit={limit}
              onPageChange={setPage}
              onViewDetails={handleViewDetails}
              onEditActivity={setEditingActivity}
              onViewHistory={handleViewHistory}
              onDeleteActivity={setDeletingActivity}
              hasActiveFilters={hasActiveFilters}
              onClearFilters={handleClearFilters}
              onPlanActivity={canWrite ? handleOpenCreateModal : undefined}
            />
          ) : (
            <ActivityCalendarView
              activities={activities}
              isLoading={isActivitiesLoading}
              selectedYear={calendarActiveYear}
              selectedMonth={calendarActiveMonth}
              onMonthChange={(newYear, newMonth) => {
                setFilters({ year: newYear, month: newMonth });
              }}
              onViewDetails={handleViewDetails}
              onEditActivity={setEditingActivity}
            />
          )}
        </>
      )}

      {/* Modals */}
      {isCreating && <ActivityFormModal onClose={() => setIsCreating(false)} />}
      {editingActivity && (
        <ActivityFormModal
          activity={editingActivity}
          onClose={() => setEditingActivity(null)}
        />
      )}

      <DeleteActivityDialog
        isOpen={Boolean(deletingActivity)}
        onClose={() => setDeletingActivity(null)}
        activity={deletingActivity}
        onConfirmDelete={handleConfirmDelete}
        isDeleting={deleteActivityMutation.isPending}
      />
    </div>
  );
};
