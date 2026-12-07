import {
  useActivitiesQuery,
  useActivityDetailQuery,
  useActivityStatsQuery,
  useAuth,
  useCreateActivityMutation,
  useDeleteActivityMutation,
  useTownContext,
  useTownsQuery,
  useTranslation,
  useUpdateActivityMutation,
} from '@jrs/client-core';
import { ActivityStatus, ActivityType, type IActivity } from '@jrs/shared';
import { CircleNotch } from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityDetailTab,
  ActivitySubTab,
  ActivitySubView,
  ViewMode,
} from '../../../constants/enums';
import { ActivityAttendanceRoster } from './ActivityAttendanceRoster';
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
  initialSubTab?: ActivitySubTab;
}

export const ActivitiesFeature: React.FC<ActivitiesFeatureProps> = ({
  initialActivityId,
  initialSubTab,
}) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { activeTown, activeTownId } = useTownContext();

  // Navigation State
  const [subView, setSubView] = useState<ActivitySubView>(ActivitySubView.List);
  const [selectedActivity, setSelectedActivity] = useState<IActivity | null>(
    null,
  );
  const [detailTab, setDetailTab] = useState<ActivityDetailTab>(
    initialSubTab === ActivitySubTab.History ||
      initialSubTab === ActivitySubTab.AuditLog
      ? ActivityDetailTab.History
      : initialSubTab === ActivitySubTab.Attendance
        ? ActivityDetailTab.Attendance
        : initialSubTab === ActivitySubTab.Report
          ? ActivityDetailTab.Report
          : ActivityDetailTab.Overview,
  );

  // Filter & View State
  const [search, setSearch] = useState('');
  const [year, setYear] = useState<number | undefined>(2026);
  const [month, setMonth] = useState<number | undefined>(undefined);
  const [activityTypeFilter, setActivityTypeFilter] = useState<
    ActivityType | 'all'
  >('all');
  const [statusFilter, setStatusFilter] = useState<ActivityStatus | 'all'>(
    'all',
  );
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.Table);
  const [page, setPage] = useState(1);
  const limit = viewMode === ViewMode.Grid ? 12 : 10;

  // Modals State
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<IActivity | null>(
    null,
  );
  const [deletingActivity, setDeletingActivity] = useState<IActivity | null>(
    null,
  );

  const { data: townsData } = useTownsQuery();
  const towns = townsData || [];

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
    search: search.trim() ? search.trim() : undefined,
    page: viewMode === ViewMode.Calendar ? 1 : page,
    limit: viewMode === ViewMode.Calendar ? 100 : limit,
  };

  const { data: activitiesData, isLoading: isActivitiesLoading } =
    useActivitiesQuery(queryParams);

  // Directly fetch activity by ID when navigated from a notification or deep link
  const { data: directActivity, isLoading: isDirectActivityLoading } =
    useActivityDetailQuery(initialActivityId || '');

  useEffect(() => {
    if (!initialActivityId) {
      setSubView(ActivitySubView.List);
      setSelectedActivity(null);
    }
  }, [initialActivityId]);

  useEffect(() => {
    if (!initialActivityId) return;

    const targetActivity =
      directActivity ||
      activitiesData?.items?.find((a) => a.id === initialActivityId);

    if (targetActivity) {
      setSelectedActivity(targetActivity);
      if (initialSubTab === ActivitySubTab.Attendance) {
        setSubView(ActivitySubView.Attendance);
      } else {
        setSubView(ActivitySubView.Details);
        if (
          initialSubTab === ActivitySubTab.AuditLog ||
          initialSubTab === ActivitySubTab.History
        ) {
          setDetailTab(ActivityDetailTab.History);
        } else if (initialSubTab === ActivitySubTab.Report) {
          setDetailTab(ActivityDetailTab.Report);
        } else {
          setDetailTab(ActivityDetailTab.Overview);
        }
      }
    }
  }, [initialActivityId, directActivity, activitiesData, initialSubTab]);

  // Mutations
  const createActivityMutation = useCreateActivityMutation();
  const updateActivityMutation = useUpdateActivityMutation();
  const deleteActivityMutation = useDeleteActivityMutation();

  const isPrivileged = user?.role === 'AP' || user?.role === 'PC';

  // Navigation Handlers
  const handleViewDetails = (activity: IActivity) => {
    setSelectedActivity(activity);
    setDetailTab(ActivityDetailTab.Overview);
    setSubView(ActivitySubView.Details);
  };

  const handleTrackAttendance = (activity: IActivity) => {
    setSelectedActivity(activity);
    setSubView(ActivitySubView.Attendance);
  };

  const handleViewHistory = (activity: IActivity) => {
    setSelectedActivity(activity);
    setDetailTab(ActivityDetailTab.History);
    setSubView(ActivitySubView.Details);
  };

  const handleEditActivity = (activity: IActivity) => {
    if (activity.status === ActivityStatus.COMPLETED) {
      return;
    }
    setEditingActivity(activity);
    setIsFormModalOpen(true);
  };

  const handleOpenCreateModal = () => {
    setEditingActivity(null);
    setIsFormModalOpen(true);
  };

  const handleFormSubmit = async (formData: any) => {
    if (editingActivity) {
      await updateActivityMutation.mutateAsync({
        id: editingActivity.id,
        dto: formData,
      });
      // If we are currently in audit-log view or attendance view, update selectedActivity
      if (selectedActivity?.id === editingActivity.id) {
        setSelectedActivity({ ...selectedActivity, ...formData });
      }
    } else {
      const { status: _status, changeReason: _cr, ...createPayload } = formData;
      await createActivityMutation.mutateAsync({
        ...createPayload,
        townId: createPayload.townId || activeTownId,
      });
    }
  };

  const handleConfirmDelete = async (id: string) => {
    await deleteActivityMutation.mutateAsync(id);
    if (selectedActivity?.id === id) {
      setSelectedActivity(null);
      setSubView(ActivitySubView.List);
    }
  };

  const handleClearFilters = () => {
    setSearch('');
    setYear(2026);
    setMonth(undefined);
    setActivityTypeFilter('all');
    setStatusFilter('all');
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    search.trim() ||
      activityTypeFilter !== 'all' ||
      statusFilter !== 'all' ||
      month !== undefined,
  );

  const rawActivities: IActivity[] = activitiesData?.items || [];
  const activities = useMemo<IActivity[]>(() => {
    if (statusFilter === 'all') return rawActivities;
    return rawActivities.filter((a) => a.status === statusFilter);
  }, [rawActivities, statusFilter]);
  const total = activitiesData?.total || 0;

  const currentActivity = selectedActivity
    ? activities.find((a) => a.id === selectedActivity.id) || selectedActivity
    : null;

  const hubName = activeTown?.name || 'Cameroon';

  return (
    <div className="w-full flex flex-col gap-6 animate-in fade-in duration-200">
      {/* 0. Direct Activity Loading State (when opening from notification) */}
      {initialActivityId && isDirectActivityLoading && !currentActivity ? (
        <div className="w-full min-h-[420px] rounded-2xl bg-white border border-surface-container-highest p-12 flex flex-col items-center justify-center gap-3 shadow-xs">
          <CircleNotch
            size={32}
            className="animate-spin text-primary-container"
          />
          <p className="text-xs font-bold text-on-surface-variant">
            {t('common:loading') || 'Loading activity details...'}
          </p>
        </div>
      ) : subView === ActivitySubView.Details && currentActivity ? (
        /* 1. Activity Detail Screen View (with tabs) */
        <ActivityDetailPage
          activity={currentActivity}
          onBack={() => {
            setSelectedActivity(null);
            setSubView(ActivitySubView.List);
          }}
          onTrackAttendance={handleTrackAttendance}
          onEditActivity={handleEditActivity}
          onDeleteActivity={(act) => setDeletingActivity(act)}
          isPrivileged={isPrivileged}
          initialTab={detailTab}
        />
      ) : subView === ActivitySubView.Attendance && selectedActivity ? (
        /* 2. Attendance Roster View */
        <ActivityAttendanceRoster
          activity={selectedActivity}
          onBack={() => setSubView(ActivitySubView.Details)}
        />
      ) : (
        /* 3. Main Activities Hub View */
        <>
          {/* 1. Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-surface-container">
            <div className="flex flex-col gap-0.5">
              <h1 className="text-xl sm:text-2xl font-bold text-on-surface tracking-tight">
                {t('activities:title', 'Activities Management')}
              </h1>
              <p className="text-xs text-outline">
                {t(
                  'activities:subtitle',
                  'Schedule, track, and monitor church gatherings and reports',
                )}
              </p>
            </div>
          </div>

          {/* KPI Overview Metrics */}
          <ActivityStatsOverview
            stats={statsData}
            isLoading={isStatsLoading}
            hubName={hubName}
          />

          {/* Filter & Navigation Toolbar */}
          <ActivityFilterToolbar
            search={search}
            onSearchChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            year={year}
            onYearChange={(v) => {
              setYear(v);
              setPage(1);
            }}
            month={month}
            onMonthChange={(v) => {
              setMonth(v);
              setPage(1);
            }}
            activityType={activityTypeFilter}
            onActivityTypeChange={(v) => {
              setActivityTypeFilter(v);
              setPage(1);
            }}
            status={statusFilter}
            onStatusChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            viewMode={viewMode}
            onViewModeChange={(mode) => {
              setViewMode(mode);
              setPage(1);
            }}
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
              onEditActivity={handleEditActivity}
              onViewHistory={handleViewHistory}
              onDeleteActivity={(act) => setDeletingActivity(act)}
              isPrivileged={isPrivileged}
              hasActiveFilters={hasActiveFilters}
              onClearFilters={handleClearFilters}
              onPlanActivity={handleOpenCreateModal}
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
              onEditActivity={handleEditActivity}
              onViewHistory={handleViewHistory}
              onDeleteActivity={(act) => setDeletingActivity(act)}
              isPrivileged={isPrivileged}
              hasActiveFilters={hasActiveFilters}
              onClearFilters={handleClearFilters}
              onPlanActivity={handleOpenCreateModal}
            />
          ) : (
            <ActivityCalendarView
              activities={activities}
              isLoading={isActivitiesLoading}
              selectedYear={calendarActiveYear}
              selectedMonth={calendarActiveMonth}
              onMonthChange={(newYear, newMonth) => {
                setYear(newYear);
                setMonth(newMonth);
              }}
              onViewDetails={handleViewDetails}
              onEditActivity={handleEditActivity}
            />
          )}
        </>
      )}

      {/* Modals */}
      <ActivityFormModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        initialActivity={editingActivity}
        towns={towns}
        activeTownId={activeTownId || undefined}
        onSubmit={handleFormSubmit}
        isSubmitting={
          createActivityMutation.isPending || updateActivityMutation.isPending
        }
      />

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
