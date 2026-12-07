import {
  useMemberAttendanceHistoryQuery,
  useTranslation,
} from '@jrs/client-core';
import {
  ActivityType,
  AttendanceStatus,
  type IMemberAttendanceHistoryItem,
  type IUser,
  type MemberEngagementLevel,
} from '@jrs/shared';
import {
  ArrowCounterClockwise,
  CalendarCheck,
  ChatCircleText,
  CheckCircle,
  Clock,
  Fire,
  GlobeHemisphereWest,
  MagnifyingGlass,
  MapPin,
  Warning,
  WarningCircle,
  X,
  XCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import emptyAttendanceSvg from '../../../assets/illustrations/empty-attendance.svg';
import {
  CustomSelect,
  DatePeriodFilter,
  EmptyState,
  PaginationControl,
  type SelectOption,
} from '../../../components';
import { AttendanceScopeFilter } from '../../../constants/enums';
import { getCleanDigitsForWhatsApp } from '../../../shared/formatting';
import { getActivityTypeConfig } from '../../activities/utils/activity-ui.utils';

interface MemberAttendanceHistoryTabProps {
  member: IUser;
}

const PAGE_SIZE = 10;

function getEngagementConfig(level: MemberEngagementLevel) {
  switch (level) {
    case 'COMMITTED':
      return {
        label: 'Committed Fellow',
        badgeBg: 'bg-secondary-container',
        badgeText: 'text-success-text',
        borderColor: 'border-success-border',
        description: 'Consistent participant attending ≥70% of gatherings.',
      };
    case 'OCCASIONAL':
      return {
        label: 'Occasional Attendee',
        badgeBg: 'bg-peach-container',
        badgeText: 'text-on-peach-container',
        borderColor: 'border-peach-border-strong',
        description: 'Active participant attending between 40% and 70%.',
      };
    case 'IRREGULAR':
      return {
        label: 'Irregular Attendance',
        badgeBg: 'bg-surface-container-low',
        badgeText: 'text-on-surface-variant',
        borderColor: 'border-surface-container-highest',
        description:
          'Turnout below 40%. May benefit from community re-engagement.',
      };
    case 'NEEDS_FOLLOW_UP':
      return {
        label: 'Needs Follow-Up',
        badgeBg: 'bg-error-container',
        badgeText: 'text-error',
        borderColor: 'border-peach-border',
        description:
          'Missed 2 or more consecutive gatherings. Immediate follow-up advised.',
      };
    case 'NEW':
      return {
        label: 'New Participant',
        badgeBg: 'bg-surface-container-low',
        badgeText: 'text-outline',
        borderColor: 'border-surface-container-highest',
        description:
          'Recently enrolled in registry with initial gathering records.',
      };
    default:
      return {
        label: 'New Participant',
        badgeBg: 'bg-surface-container-low',
        badgeText: 'text-outline',
        borderColor: 'border-surface-container-highest',
        description:
          'Recently enrolled in registry with initial gathering records.',
      };
  }
}

function getAttendanceStatusBadge(status: AttendanceStatus) {
  switch (status) {
    case AttendanceStatus.PRESENT:
      return {
        label: 'Present',
        bg: 'bg-secondary-container',
        text: 'text-success-text',
        border: 'border-success-border',
        icon: CheckCircle,
      };
    case AttendanceStatus.ABSENT:
      return {
        label: 'Absent',
        bg: 'bg-error-container',
        text: 'text-error',
        border: 'border-peach-border',
        icon: XCircle,
      };
    default:
      return {
        label: 'Absent',
        bg: 'bg-error-container',
        text: 'text-error',
        border: 'border-peach-border',
        icon: XCircle,
      };
  }
}

function getFilterLabel(
  t: (key: string) => string,
  key: string,
  fallback: string,
): string {
  const val = t(key);
  if (!val || val === key || val.includes(':')) {
    return fallback;
  }
  return val;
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
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AttendanceStatus>(
    'ALL',
  );
  const [scopeFilter, setScopeFilter] = useState<AttendanceScopeFilter>(
    AttendanceScopeFilter.All,
  );
  const [selectedHubFilter, setSelectedHubFilter] = useState<string | null>(
    null,
  );
  const [filterYear, setFilterYear] = useState<number | undefined>(undefined);
  const [filterMonth, setFilterMonth] = useState<number | undefined>(undefined);

  // Pagination state
  const [page, setPage] = useState(1);

  // Available years dynamically derived from history items
  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>([2026, 2025, 2024]);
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
        const matchesTitle = item.activityTitle.toLowerCase().includes(query);
        const matchesVenue = item.venue?.toLowerCase().includes(query) ?? false;
        const matchesTown =
          item.townName?.toLowerCase().includes(query) ||
          item.townCode?.toLowerCase().includes(query);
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

  const totalPages = Math.ceil(filteredItems.length / PAGE_SIZE) || 1;

  // Auto-clamp page if filter results decrease
  useEffect(() => {
    if (page > totalPages) {
      setPage(1);
    }
  }, [page, totalPages]);

  const paginatedItems = useMemo(() => {
    const startIndex = (page - 1) * PAGE_SIZE;
    return filteredItems.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredItems, page]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'ALL' ||
    scopeFilter !== AttendanceScopeFilter.All ||
    Boolean(selectedHubFilter) ||
    filterYear !== undefined ||
    filterMonth !== undefined;

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setScopeFilter(AttendanceScopeFilter.All);
    setSelectedHubFilter(null);
    setFilterYear(undefined);
    setFilterMonth(undefined);
    setPage(1);
  };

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
          Unable to Load Attendance History
        </h4>
        <p className="text-xs text-outline mb-4 max-w-md">
          Could not retrieve gathering attendance records for this member from
          the community registry.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-4 py-2 rounded-md bg-surface-container-low hover:bg-surface-container text-xs font-bold text-on-surface border border-surface-container-highest transition-colors cursor-pointer"
        >
          Try Again
        </button>
      </div>
    );
  }

  const isNeedsFollowUp =
    history.engagementLevel === 'NEEDS_FOLLOW_UP' ||
    history.consecutiveMissed >= 2;

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Top KPI Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Hub Attendance Rate & Engagement */}
        <div className="bg-white rounded-xl border border-surface-container-highest p-5 shadow-xs flex flex-col justify-between gap-3 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
              Hub Attendance Rate
            </span>
            <span className="p-1.5 rounded-md bg-surface-container-low text-primary-container">
              <CalendarCheck size={16} weight="bold" />
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-on-surface tracking-tight">
              {history.hubAttendanceRate}%
            </span>
            <span className="text-xs text-outline">
              ({history.totalAttended} /{' '}
              {history.hubActivitiesCount || history.totalAttended} held)
            </span>
          </div>

          {engagement && (
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-bold border ${engagement.badgeBg} ${engagement.badgeText} ${engagement.borderColor}`}
              >
                {engagement.label}
              </span>
            </div>
          )}
        </div>

        {/* Card 2: Attendance Breakdown */}
        <div className="bg-white rounded-xl border border-surface-container-highest p-5 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
              Gatherings Turnout
            </span>
            <span className="p-1.5 rounded-md bg-surface-container-low text-brand-secondary">
              <CheckCircle size={16} weight="bold" />
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-brand-secondary tracking-tight">
              {history.totalAttended}
            </span>
            <span className="text-xs text-outline">Gatherings Present</span>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-medium">
            <span className="inline-flex items-center gap-1 text-error bg-error-container/60 px-1.5 py-0.5 rounded-sm">
              <XCircle size={12} weight="bold" />
              <span>{history.totalAbsent} Absent</span>
            </span>
          </div>
        </div>

        {/* Card 3: Momentum & Consecutive Streak */}
        <div className="bg-white rounded-xl border border-surface-container-highest p-5 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
              Current Streak
            </span>
            <span className="p-1.5 rounded-md bg-surface-container-low text-primary-container">
              <Fire size={16} weight="fill" />
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            {history.consecutiveAttended > 0 ? (
              <>
                <span className="text-3xl font-extrabold text-primary-container tracking-tight">
                  {history.consecutiveAttended}
                </span>
                <span className="text-xs text-on-surface-variant font-medium">
                  Gatherings in a row 🔥
                </span>
              </>
            ) : history.consecutiveMissed > 0 ? (
              <>
                <span className="text-3xl font-extrabold text-error tracking-tight">
                  {history.consecutiveMissed}
                </span>
                <span className="text-xs text-error font-medium">
                  Missed in a row ⚠️
                </span>
              </>
            ) : (
              <span className="text-lg font-bold text-outline">No streak</span>
            )}
          </div>

          <div className="text-[11px] text-outline">
            Recent 5 turnout:{' '}
            <span className="font-mono font-bold text-on-surface">
              {history.recentTurnoutRatio}
            </span>
          </div>
        </div>

        {/* Card 4: Cross-Hub Mobility */}
        <div className="bg-white rounded-xl border border-surface-container-highest p-5 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
              Cross-Hub Mobility
            </span>
            <span className="p-1.5 rounded-md bg-surface-container-low text-primary-container">
              <GlobeHemisphereWest size={16} weight="bold" />
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-on-surface tracking-tight">
              {history.externalVisitsCount}
            </span>
            <span className="text-xs text-outline">External Visits</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 min-h-[22px]">
            {history.visitedHubs && history.visitedHubs.length > 0 ? (
              history.visitedHubs.map((hub) => {
                const isSelected = selectedHubFilter === hub.townId;
                return (
                  <button
                    key={hub.townId}
                    type="button"
                    onClick={() =>
                      setSelectedHubFilter(isSelected ? null : hub.townId)
                    }
                    title={`Click to filter by ${hub.townName}`}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[10px] font-mono font-bold transition-colors cursor-pointer border ${
                      isSelected
                        ? 'bg-primary-container text-white border-primary-container'
                        : 'bg-surface-container-low text-on-surface-variant border-surface-container-highest hover:bg-surface-container'
                    }`}
                  >
                    <span>{hub.townCode}</span>
                    <span className="opacity-75">({hub.visitCount})</span>
                  </button>
                );
              })
            ) : (
              <span className="text-[11px] text-outline">
                Home hub gatherings only
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 2. Follow-Up Alert Banner (When member needs follow-up) */}
      {isNeedsFollowUp && (
        <div className="bg-on-primary-container border border-peach-border-strong rounded-xl p-5 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-error-container text-error flex items-center justify-center shrink-0 mt-0.5">
              <Warning size={22} weight="bold" />
            </div>
            <div className="flex flex-col gap-1">
              <h4 className="text-xs font-bold text-on-peach-container uppercase tracking-wider">
                Follow-Up Recommended
              </h4>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {member.fullName} has missed{' '}
                <strong className="text-error">
                  {history.consecutiveMissed > 0
                    ? `${history.consecutiveMissed} consecutive gatherings`
                    : 'several recent community activities'}
                </strong>
                . A check-in is advised to provide community support.
              </p>
            </div>
          </div>

          {member.phoneNumber && (
            <a
              href={`https://wa.me/${cleanDigits}?text=${followUpMessage}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-secondary-container hover:bg-success-border text-success-text text-xs font-bold transition-all shadow-2xs shrink-0 cursor-pointer"
            >
              <ChatCircleText size={18} weight="fill" />
              <span>Send Follow-Up Check-in</span>
            </a>
          )}
        </div>
      )}

      {/* 3. Search and Filters Toolbar */}
      <div className="bg-white rounded-xl border border-surface-container-highest p-4 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Search input */}
        <div className="relative flex items-center gap-2.5 px-3.5 h-10 rounded-md bg-surface-container-low border border-surface-container-highest focus-within:ring-2 focus-within:ring-primary-container/20 focus-within:border-primary-container focus-within:bg-white transition-all w-full sm:w-80 md:w-96 flex-initial">
          <MagnifyingGlass
            size={16}
            weight="bold"
            className="text-outline shrink-0"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search gathering by title, venue..."
            className="bg-transparent text-xs text-on-surface placeholder:text-outline outline-none w-full pr-6"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setPage(1);
              }}
              className="absolute right-2.5 text-outline hover:text-on-surface p-0.5 cursor-pointer"
              title="Clear search"
            >
              <X size={14} weight="bold" />
            </button>
          )}
        </div>

        {/* Filter controls */}
        <div className="flex flex-wrap items-center gap-2.5 justify-start lg:justify-end">
          {/* Status CustomSelect Filter */}
          <CustomSelect<string>
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val as 'ALL' | AttendanceStatus);
              setPage(1);
            }}
            options={statusOptions}
            size="md"
            className="w-36"
          />

          {/* Scope CustomSelect Filter */}
          <CustomSelect<string>
            value={scopeFilter}
            onChange={(val) => {
              setScopeFilter(val as AttendanceScopeFilter);
              setPage(1);
            }}
            options={scopeOptions}
            size="md"
            className="w-36"
          />

          {/* Unified DatePeriodFilter */}
          <DatePeriodFilter
            year={filterYear}
            month={filterMonth}
            onPeriodChange={(y, m) => {
              setFilterYear(y);
              setFilterMonth(m);
              setPage(1);
            }}
            availableYears={availableYears}
            size="md"
            align="right"
          />

          {/* Reset button if active */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="h-10 px-3.5 bg-surface-container-low hover:bg-surface-container rounded-md border border-surface-container-highest text-outline hover:text-error text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowCounterClockwise size={14} weight="bold" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* 4. Gatherings Chronological History Table */}
      <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-surface-container-highest flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-on-surface">
              Gathering Attendance Records
            </h3>
            <span className="px-2 py-0.5 rounded-sm bg-surface-container-low text-outline text-xs font-bold font-mono">
              {filteredItems.length} of {history.items.length}
            </span>
          </div>

          {selectedHubFilter && (
            <div className="flex items-center gap-1.5 text-xs text-outline">
              <span>Filtered by visited hub:</span>
              <span className="font-bold text-primary-container font-mono">
                {selectedHubFilter}
              </span>
              <button
                type="button"
                onClick={() => setSelectedHubFilter(null)}
                className="text-error hover:underline cursor-pointer"
              >
                (Clear)
              </button>
            </div>
          )}
        </div>

        {filteredItems.length === 0 ? (
          <EmptyState
            size="md"
            imageSrc={emptyAttendanceSvg}
            imageAlt={
              hasActiveFilters
                ? 'No matching attendance records'
                : 'No attendance records'
            }
            title={
              hasActiveFilters
                ? t(
                    'members:detail.attendance.noFilterMatches',
                    'No matching attendance records',
                  )
                : t(
                    'members:detail.attendance.emptyTitle',
                    'No attendance records found',
                  )
            }
            description={
              hasActiveFilters
                ? t(
                    'members:detail.attendance.noFilterMatchesDesc',
                    'Try adjusting your search keywords or filters.',
                  )
                : t(
                    'members:detail.attendance.emptyDesc',
                    'No attendance records logged for this member yet.',
                  )
            }
            primaryAction={
              hasActiveFilters
                ? {
                    label: t('common:clearFilters', 'Clear all filters'),
                    onClick: handleClearFilters,
                  }
                : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-surface-container-low/70 text-outline font-bold uppercase tracking-wider text-[11px] border-b border-surface-container-highest">
                  <th className="py-3.5 px-6">Date & Schedule</th>
                  <th className="py-3.5 px-6">Gathering / Activity</th>
                  <th className="py-3.5 px-6">Location & Hub</th>
                  <th className="py-3.5 px-6">Check-In Time</th>
                  <th className="py-3.5 px-6 text-right">Attendance Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container">
                {paginatedItems.map((item: IMemberAttendanceHistoryItem) => {
                  const typeConfig = getActivityTypeConfig(
                    item.activityType as ActivityType,
                  );
                  const statusBadge = getAttendanceStatusBadge(item.status);
                  const StatusIcon = statusBadge.icon;
                  const TypeIcon = typeConfig.icon;

                  const formattedDate = new Date(
                    item.startDate,
                  ).toLocaleDateString('en-GB', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  });

                  const formattedStartTime = new Date(
                    item.startDate,
                  ).toLocaleTimeString('en-GB', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  const formattedEndTime = new Date(
                    item.endDate,
                  ).toLocaleTimeString('en-GB', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  const formattedCheckIn = item.checkInTime
                    ? new Date(item.checkInTime).toLocaleTimeString('en-GB', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : null;

                  return (
                    <tr
                      key={`${item.activityId}-${item.id}`}
                      className="hover:bg-surface-container-low/40 transition-colors"
                    >
                      {/* Date & Schedule */}
                      <td className="py-4 px-6 whitespace-nowrap">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-bold text-on-surface">
                            {formattedDate}
                          </span>
                          <span className="text-[11px] text-outline flex items-center gap-1 font-mono">
                            <Clock size={12} />
                            <span>
                              {formattedStartTime} - {formattedEndTime}
                            </span>
                          </span>
                        </div>
                      </td>

                      {/* Activity Title & Type */}
                      <td className="py-4 px-6">
                        <div className="flex flex-col gap-1 max-w-xs sm:max-w-md">
                          <span className="font-bold text-on-surface line-clamp-1">
                            {item.activityTitle}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold border ${typeConfig.badgeBg} ${typeConfig.badgeText} ${typeConfig.badgeBorder}`}
                            >
                              <TypeIcon size={12} weight="bold" />
                              <span>{typeConfig.label}</span>
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Location & Town */}
                      <td className="py-4 px-6">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-on-surface">
                              {item.townName || item.townCode}
                            </span>
                            {item.isExternal && (
                              <span className="px-1.5 py-0.5 rounded-sm bg-peach-container text-on-peach-container text-[9px] font-bold uppercase tracking-wider">
                                External Hub
                              </span>
                            )}
                          </div>
                          {item.venue && (
                            <span className="text-[11px] text-outline flex items-center gap-1 truncate max-w-xs">
                              <MapPin
                                size={12}
                                className="text-primary-container"
                              />
                              <span>{item.venue}</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Check-In Time */}
                      <td className="py-4 px-6 whitespace-nowrap">
                        {formattedCheckIn ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-brand-secondary bg-secondary-container/40 px-2 py-0.5 rounded-sm">
                            <CheckCircle size={12} weight="fill" />
                            <span>{formattedCheckIn}</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-outline italic">
                            —
                          </span>
                        )}
                      </td>

                      {/* Status Badge */}
                      <td className="py-4 px-6 whitespace-nowrap text-right">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-sm text-xs font-bold border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border}`}
                        >
                          <StatusIcon size={14} weight="bold" />
                          <span>{statusBadge.label}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Attendance Pagination Footer */}
        {filteredItems.length > 0 && (
          <div className="p-4 bg-surface-container-low/70 border-t border-surface-container-highest flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-outline">
            <div>
              Showing {(page - 1) * PAGE_SIZE + 1} to{' '}
              {Math.min(page * PAGE_SIZE, filteredItems.length)} of{' '}
              {filteredItems.length} records
            </div>
            <PaginationControl
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              variant="white"
            />
          </div>
        )}
      </div>
    </div>
  );
};
