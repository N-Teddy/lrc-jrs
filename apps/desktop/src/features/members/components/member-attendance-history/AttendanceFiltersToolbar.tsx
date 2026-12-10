import { useTranslation } from '@jrs/client-core';
import { AttendanceStatus } from '@jrs/shared';
import { ArrowCounterClockwise } from '@phosphor-icons/react';
import type React from 'react';
import {
  CustomSelect,
  DatePeriodFilter,
  SearchInput,
  type SelectOption,
} from '../../../../components';
import { Button } from '../../../../components/Button';
import { AttendanceScopeFilter } from '../../../../constants/enums';

interface AttendanceFiltersToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: 'ALL' | AttendanceStatus;
  onStatusChange: (value: 'ALL' | AttendanceStatus) => void;
  statusOptions: SelectOption<string>[];
  scopeFilter: AttendanceScopeFilter;
  onScopeChange: (value: AttendanceScopeFilter) => void;
  scopeOptions: SelectOption<string>[];
  filterYear: number | undefined;
  filterMonth: number | undefined;
  availableYears: number[];
  onPeriodChange: (year: number | undefined, month: number | undefined) => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

export const AttendanceFiltersToolbar: React.FC<
  AttendanceFiltersToolbarProps
> = ({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
  statusOptions,
  scopeFilter,
  onScopeChange,
  scopeOptions,
  filterYear,
  filterMonth,
  availableYears,
  onPeriodChange,
  hasActiveFilters,
  onClearFilters,
}) => {
  const { t } = useTranslation('members');

  return (
    <div className="bg-white rounded-sm border border-surface-container-highest p-4 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
      {/* Search input */}
      <SearchInput
        value={searchQuery}
        onChange={onSearchChange}
        placeholder={t(
          'members:attendance.searchPlaceholder',
          'Search gathering by title, venue...',
        )}
      />

      {/* Filter controls */}
      <div className="flex flex-wrap items-center gap-2.5 justify-start lg:justify-end">
        {/* Status CustomSelect Filter */}
        <CustomSelect<string>
          value={statusFilter}
          onChange={(val) => onStatusChange(val as 'ALL' | AttendanceStatus)}
          options={statusOptions}
          size="md"
          className="w-36"
        />

        {/* Scope CustomSelect Filter */}
        <CustomSelect<string>
          value={scopeFilter}
          onChange={(val) => onScopeChange(val as AttendanceScopeFilter)}
          options={scopeOptions}
          size="md"
          className="w-36"
        />

        {/* Unified DatePeriodFilter */}
        <DatePeriodFilter
          year={filterYear}
          month={filterMonth}
          onPeriodChange={onPeriodChange}
          availableYears={availableYears}
          size="md"
          align="right"
        />

        {/* Reset button if active */}
        {hasActiveFilters && (
          <Button
            variant="custom"
            type="button"
            onClick={onClearFilters}
            className="h-10 px-3.5 bg-surface-container-low hover:bg-surface-container rounded-sm border border-surface-container-highest text-outline hover:text-error text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowCounterClockwise size={14} weight="bold" />
            <span>{t('common:clearFilters', 'Clear Filters')}</span>
          </Button>
        )}
      </div>
    </div>
  );
};
