import { useTownContext, useTranslation } from '@jrs/client-core';
import { ActivityStatus, ActivityType } from '@jrs/shared';
import {
  ArrowCounterClockwise,
  Calendar,
  GridFour,
  Table,
} from '@phosphor-icons/react';
import type React from 'react';
import { useMemo } from 'react';
import {
  CustomSelect,
  DatePeriodFilter,
  SearchInput,
  type SelectOption,
  ViewModeSwitcher,
} from '../../../components';
import { ViewMode } from '../../../constants/enums/view-mode';

interface ActivityFilterToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  year: number | undefined;
  onYearChange: (year: number | undefined) => void;
  month: number | undefined;
  onMonthChange: (month: number | undefined) => void;
  activityType: ActivityType | 'all';
  onActivityTypeChange: (type: ActivityType | 'all') => void;
  status: ActivityStatus | 'all';
  onStatusChange: (status: ActivityStatus | 'all') => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onOpenCreateModal: () => void;
  onClearFilters: () => void;
}

export const ActivityFilterToolbar: React.FC<ActivityFilterToolbarProps> = ({
  search,
  onSearchChange,
  year,
  onYearChange,
  month,
  onMonthChange,
  activityType,
  onActivityTypeChange,
  status,
  onStatusChange,
  viewMode,
  onViewModeChange,
  onOpenCreateModal,
  onClearFilters,
}) => {
  const { t } = useTranslation();
  const { canWrite } = useTownContext();

  const typeOptions: SelectOption[] = useMemo(
    () => [
      { value: 'all', label: t('activities:filters.allTypes') },
      {
        value: ActivityType.MONTHLY_MEETING,
        label: t('activities:types.MONTHLY_MEETING'),
      },
      { value: ActivityType.SERVICE, label: t('activities:types.SERVICE') },
      {
        value: ActivityType.CONFERENCE,
        label: t('activities:types.CONFERENCE'),
      },
      {
        value: ActivityType.RECREATIONAL,
        label: t('activities:types.RECREATIONAL'),
      },
      { value: ActivityType.CAUSERIE, label: t('activities:types.CAUSERIE') },
      { value: ActivityType.JPO, label: t('activities:types.JPO') },
      { value: ActivityType.AG, label: t('activities:types.AG') },
    ],
    [t],
  );

  const statusOptions: SelectOption[] = useMemo(
    () => [
      { value: 'all', label: t('activities:filters.allStatuses') },
      {
        value: ActivityStatus.SCHEDULED,
        label: t('activities:statuses.SCHEDULED'),
      },
      {
        value: ActivityStatus.IN_PROGRESS,
        label: t('activities:statuses.IN_PROGRESS'),
      },
      {
        value: ActivityStatus.COMPLETED,
        label: t('activities:statuses.COMPLETED'),
      },
      {
        value: ActivityStatus.CANCELLED,
        label: t('activities:statuses.CANCELLED'),
      },
    ],
    [t],
  );

  const hasActiveFilters =
    Boolean(search) ||
    year !== undefined ||
    month !== undefined ||
    activityType !== 'all' ||
    status !== 'all';

  return (
    <div className="bg-white rounded-sm border border-surface-container-highest shadow-xs p-4 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
      {/* Left Filter Controls */}
      <div className="flex flex-wrap items-center gap-2.5 flex-1">
        {/* Search Input */}
        <SearchInput
          value={search}
          onChange={onSearchChange}
          placeholder={t('activities:filters.searchPlaceholder')}
        />

        {/* Unified DatePeriodFilter */}
        <DatePeriodFilter
          year={year}
          month={month}
          onPeriodChange={(y, m) => {
            onYearChange(y);
            onMonthChange(m);
          }}
          availableYears={[2026, 2025, 2024]}
          size="md"
        />

        {/* Activity Type Custom Select */}
        <CustomSelect
          value={activityType}
          onChange={(val) => onActivityTypeChange(val as ActivityType | 'all')}
          options={typeOptions}
          size="md"
        />

        {/* Status Custom Select */}
        <CustomSelect
          value={status}
          onChange={(val) => onStatusChange(val as ActivityStatus | 'all')}
          options={statusOptions}
          size="md"
        />

        {/* Clear Filters Button */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="h-10 px-3.5 bg-surface-container-low hover:bg-surface-container rounded-md border border-surface-container-highest text-outline hover:text-primary-container text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowCounterClockwise size={14} weight="bold" />
            <span>{t('activities:filters.clear')}</span>
          </button>
        )}
      </div>

      {/* Right Controls: View Switcher (Icon Only) & Primary Action Button */}
      <div className="flex items-center gap-2.5 self-end xl:self-auto shrink-0">
        {/* View Mode Segmented Controls - Icon Only */}
        <ViewModeSwitcher<ViewMode>
          value={viewMode}
          onChange={onViewModeChange}
          activeClassName="bg-white text-primary-container shadow-xs"
          inactiveClassName="text-on-surface-variant hover:text-on-surface"
          activeIconWeight="fill"
          inactiveIconWeight="bold"
          options={[
            {
              mode: ViewMode.Table,
              icon: Table,
              label: t('activities:views.table'),
            },
            {
              mode: ViewMode.Grid,
              icon: GridFour,
              label: t('activities:views.grid'),
            },
            {
              mode: ViewMode.Calendar,
              icon: Calendar,
              label: t('activities:views.calendar'),
            },
          ]}
        />

        {/* Planifier une activité / Create Activity Button (Only when write access exists) */}
        {canWrite && (
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="h-10 flex items-center gap-2 px-4 bg-primary-container hover:bg-brand-primary-hover text-white rounded-md text-xs font-bold shadow-xs active:scale-[0.98] transition-all cursor-pointer"
          >
            <Calendar size={18} weight="bold" />
            <span>{t('activities:createActivity')}</span>
          </button>
        )}
      </div>
    </div>
  );
};
