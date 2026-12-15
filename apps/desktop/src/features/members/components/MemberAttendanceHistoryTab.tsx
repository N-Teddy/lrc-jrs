import {
  useMemberAttendanceHistoryQuery,
  useTranslation,
} from '@jrs/client-core';
import {
  AttendanceStatus,
  type IMemberAttendanceHistoryItem,
  type IUser,
} from '@jrs/shared';
import { WarningCircle } from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo } from 'react';
import type { SelectOption } from '../../../components';
import { Button } from '../../../components/Button';
import { AttendanceScopeFilter } from '../../../constants/enums';
import { getRecentYears } from '../../../shared/dates';
import { matchesSearch, useFilterState } from '../../../shared/filtering';
import { getCleanDigitsForWhatsApp } from '../../../shared/formatting';
import { AttendanceFiltersToolbar } from './member-attendance-history/AttendanceFiltersToolbar';
import { AttendanceHistoryTable } from './member-attendance-history/AttendanceHistoryTable';
import { AttendanceKpiGrid } from './member-attendance-history/AttendanceKpiGrid';
import {
  ATTENDANCE_HISTORY_PAGE_SIZE,
  getEngagementConfig,
  getFilterLabel,
} from './member-attendance-history/attendance-history.utils';
import { FollowUpAlertBanner } from './member-attendance-history/FollowUpAlertBanner';

interface MemberAttendanceHistoryTabProps {
  member: IUser;
}

export const MemberAttendanceHistoryTab: React.FC<
  MemberAttendanceHistoryTabProps
> = ({ member }) => {
  const {
    data: history,
    isLoading,
    error,
    refetch,
  } = useMemberAttendanceHistoryQuery(member.id);

  const { t } = useTranslation([
    'members',
    'activities',
    'attendance',
    'common',
  ]);

  // Filters state
  const {
    search: searchQuery,
    setSearch: setSearchQuery,
    filters,
    setFilter,
    setFilters,
    page,
    setPage,
    reset: handleClearFilters,
    isFilterActive,
  } = useFilterState<{
    statusFilter: 'ALL' | AttendanceStatus;
    scopeFilter: AttendanceScopeFilter;
    selectedHubFilter: string | null;
    filterYear: number | undefined;
    filterMonth: number | undefined;
  }>({
    filters: {
      statusFilter: 'ALL',
      scopeFilter: AttendanceScopeFilter.All,
      selectedHubFilter: null,
      filterYear: undefined,
      filterMonth: undefined,
    },
  });
  const {
    statusFilter,
    scopeFilter,
    selectedHubFilter,
    filterYear,
    filterMonth,
  } = filters;

  // Available years dynamically derived from history items
  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>(getRecentYears());
    if (history?.items) {
      for (const item of history.items) {
        if (item.startDate) {
          const yr = new Date(item.startDate).getFullYear();
          if (!Number.isNaN(yr)) yearsSet.add(yr);
        }
      }
    }
    return Array.from(yearsSet).sort((a, b) => b - a);
  }, [history?.items]);

  // Status options localized
  const statusOptions: SelectOption<string>[] = useMemo(
    () => [
      {
        value: 'ALL',
        label: getFilterLabel(t, 'members:filters.allStatuses', 'All Statuses'),
      },
      {
        value: AttendanceStatus.PRESENT,
        label: getFilterLabel(t, 'members:filters.present', 'Present'),
      },
      {
        value: AttendanceStatus.ABSENT,
        label: getFilterLabel(t, 'members:filters.absent', 'Absent'),
      },
    ],
    [t],
  );

  // Scope options localized
  const scopeOptions: SelectOption<string>[] = useMemo(
    () => [
      {
        value: AttendanceScopeFilter.All,
        label: getFilterLabel(t, 'members:filters.allHubs', 'All Hubs'),
      },
      {
        value: AttendanceScopeFilter.Home,
        label: getFilterLabel(t, 'members:filters.homeHub', 'Home Hub'),
      },
      {
        value: AttendanceScopeFilter.External,
        label: getFilterLabel(
          t,
          'members:filters.externalVisits',
          'External Visits',
        ),
      },
    ],
    [t],
  );

  // Filtered attendance items
  const filteredItems = useMemo(() => {
    if (!history?.items) return [];

    return history.items.filter((item: IMemberAttendanceHistoryItem) => {
      // 1. Search text filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesTitle = matchesSearch(item.activityTitle, query);
        const matchesVenue = matchesSearch(item.venue, query);
        const matchesTown =
          matchesSearch(item.townName, query) ||
          matchesSearch(item.townCode, query);
        if (!matchesTitle && !matchesVenue && !matchesTown) {
          return false;
        }
      }

      // 2. Status filter
      if (statusFilter !== 'ALL' && item.status !== statusFilter) {
        return false;
      }

      // 3. Scope filter
      if (scopeFilter === AttendanceScopeFilter.Home && item.isExternal) {
        return false;
      }
      if (scopeFilter === AttendanceScopeFilter.External && !item.isExternal) {
        return false;
      }

      // 4. Selected visited hub filter
      if (selectedHubFilter && item.townId !== selectedHubFilter) {
        return false;
      }

      // 5. Year filter
      if (filterYear !== undefined && item.startDate) {
        const itemYear = new Date(item.startDate).getFullYear();
        if (itemYear !== filterYear) {
          return false;
        }
      }

      // 6. Month filter
      if (filterMonth !== undefined && item.startDate) {
        const itemMonth = new Date(item.startDate).getMonth() + 1;
        if (itemMonth !== filterMonth) {
          return false;
        }
      }

      return true;
    });
  }, [
    history?.items,
    searchQuery,
    statusFilter,
    scopeFilter,
    selectedHubFilter,
    filterYear,
    filterMonth,
  ]);

  const totalPages =
    Math.ceil(filteredItems.length / ATTENDANCE_HISTORY_PAGE_SIZE) || 1;

  // Auto-clamp page if filter results decrease
  useEffect(() => {
    if (page > totalPages) {
      setPage(1);
    }
  }, [page, totalPages, setPage]);

  const paginatedItems = useMemo(() => {
    const startIndex = (page - 1) * ATTENDANCE_HISTORY_PAGE_SIZE;
    return filteredItems.slice(
      startIndex,
      startIndex + ATTENDANCE_HISTORY_PAGE_SIZE,
    );
  }, [filteredItems, page]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    isFilterActive('statusFilter') ||
    isFilterActive('scopeFilter') ||
    isFilterActive('selectedHubFilter') ||
    isFilterActive('filterYear') ||
    isFilterActive('filterMonth');

  const cleanDigits = getCleanDigitsForWhatsApp(member.phoneNumber);
  const engagement = history
    ? getEngagementConfig(history.engagementLevel)
    : null;

  // Hub pre-filled WhatsApp message
  const followUpMessage = encodeURIComponent(
    `Bonjour ${member.fullName}, nous avons remarqué votre absence aux récentes rencontres de la Jeunesse LRC. Nous espérons que vous vous portez bien et restons disponibles si vous avez besoin d'accompagnement ou de soutien. À très bientôt !`,
  );

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6 animate-pulse">
        {/* KPI Skeletons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl bg-white border border-surface-container-highest p-5 flex flex-col justify-between"
            >
              <div className="h-4 w-24 bg-surface-container rounded" />
              <div className="h-8 w-16 bg-surface-container rounded" />
            </div>
          ))}
        </div>
        {/* Table Skeleton */}
        <div className="h-72 rounded-xl bg-white border border-surface-container-highest" />
      </div>
    );
  }

  if (error || !history) {
    return (
      <div className="bg-white rounded-xl border border-surface-container-highest p-10 text-center flex flex-col items-center">
        <div className="w-12 h-12 rounded-xl bg-error-container text-error flex items-center justify-center mb-3">
          <WarningCircle size={24} weight="bold" />
        </div>
        <h4 className="text-sm font-bold text-on-surface mb-1">
          {t(
            'members:attendance.loadErrorTitle',
            'Unable to Load Attendance History',
          )}
        </h4>
        <p className="text-xs text-outline mb-4 max-w-md">
          {t(
            'members:attendance.loadErrorDesc',
            'Could not retrieve gathering attendance records for this member from the community registry.',
          )}
        </p>
        <Button
          variant="custom"
          type="button"
          onClick={() => refetch()}
          className="px-4 py-2 rounded-md bg-surface-container-low hover:bg-surface-container text-xs font-bold text-on-surface border border-surface-container-highest transition-colors cursor-pointer"
        >
          {t('common:tryAgain', 'Try Again')}
        </Button>
      </div>
    );
  }

  const isNeedsFollowUp =
    history.engagementLevel === 'NEEDS_FOLLOW_UP' ||
    history.consecutiveMissed >= 2;

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Top KPI Summary Grid */}
      <AttendanceKpiGrid
        history={history}
        engagement={engagement}
        selectedHubFilter={selectedHubFilter}
        onHubFilterChange={(hub) => setFilter('selectedHubFilter', hub)}
      />

      {/* 2. Follow-Up Alert Banner (When member needs follow-up) */}
      {isNeedsFollowUp && (
        <FollowUpAlertBanner
          member={member}
          consecutiveMissed={history.consecutiveMissed}
          cleanDigits={cleanDigits}
          followUpMessage={followUpMessage}
        />
      )}

      {/* 3. Search and Filters Toolbar */}
      <AttendanceFiltersToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusChange={(val) => setFilter('statusFilter', val)}
        statusOptions={statusOptions}
        scopeFilter={scopeFilter}
        onScopeChange={(val) => setFilter('scopeFilter', val)}
        scopeOptions={scopeOptions}
        filterYear={filterYear}
        filterMonth={filterMonth}
        availableYears={availableYears}
        onPeriodChange={(y, m) => setFilters({ filterYear: y, filterMonth: m })}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleClearFilters}
      />

      {/* 4. Gatherings Chronological History Table */}
      <AttendanceHistoryTable
        filteredItems={filteredItems}
        totalRecords={history.totalRecords ?? history.items.length}
        paginatedItems={paginatedItems}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        selectedHubFilter={selectedHubFilter}
        onClearHubFilter={() => setFilter('selectedHubFilter', null)}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleClearFilters}
      />
    </div>
  );
};
