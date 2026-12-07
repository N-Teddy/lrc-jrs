import { useTranslation } from '@jrs/client-core';
import { ArrowsLeftRight, GridFour, Table } from '@phosphor-icons/react';
import type React from 'react';
import {
  CustomSelect,
  SearchInput,
  type SelectOption,
  ViewModeSwitcher,
} from '../../../components';
import {
  DirectionFilter,
  TableGridViewMode,
  ViewMode,
} from '../../../constants/enums';

interface TransferFilterToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  townFilter: string;
  onTownFilterChange: (townId: string) => void;
  directionFilter: DirectionFilter;
  onDirectionFilterChange: (direction: DirectionFilter) => void;
  townOptions: SelectOption[];
  viewMode: TableGridViewMode;
  onViewModeChange: (mode: TableGridViewMode) => void;
  onOpenTransferModal: () => void;
  canWrite: boolean;
  hubName?: string;
}

export const TransferFilterToolbar: React.FC<TransferFilterToolbarProps> = ({
  search,
  onSearchChange,
  townFilter,
  onTownFilterChange,
  directionFilter,
  onDirectionFilterChange,
  townOptions,
  viewMode,
  onViewModeChange,
  onOpenTransferModal,
  canWrite,
  hubName = 'Hub',
}) => {
  const { t } = useTranslation(['transfers', 'common']);

  const directionOptions: SelectOption[] = [
    {
      value: DirectionFilter.All,
      label: t('transfers:filters.allDirections', 'All Directions'),
    },
    {
      value: DirectionFilter.Inbound,
      label: t('transfers:filters.inbound', `Inbound (${hubName})`, {
        hub: hubName,
      }),
    },
    {
      value: DirectionFilter.Outbound,
      label: t('transfers:filters.outbound', `Outbound (${hubName})`, {
        hub: hubName,
      }),
    },
  ];

  return (
    <div className="bg-white rounded-sm border border-surface-container-highest shadow-xs p-4 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
      {/* Left Filter Controls */}
      <div className="flex flex-wrap items-center gap-2.5 flex-1">
        {/* Search Input */}
        <SearchInput
          value={search}
          onChange={onSearchChange}
          placeholder={t(
            'transfers:filters.searchPlaceholder',
            'Search by member, coordinator, city, or note...',
          )}
        />

        {/* Town Hub Custom Select */}
        <div className="min-w-[180px]">
          <CustomSelect
            value={townFilter}
            onChange={onTownFilterChange}
            options={townOptions}
            size="md"
            placeholder={t('transfers:filters.filterHub', 'Filter Hub...')}
          />
        </div>

        {/* Direction Custom Select */}
        <div className="min-w-[170px]">
          <CustomSelect
            value={directionFilter}
            onChange={(val) => onDirectionFilterChange(val as DirectionFilter)}
            options={directionOptions}
            size="md"
            placeholder={t('transfers:filters.direction', 'Direction...')}
          />
        </div>
      </div>

      {/* Right Controls: View Switcher & Primary Action */}
      <div className="flex items-center gap-2.5 self-end xl:self-auto shrink-0">
        {/* View Switcher */}
        <ViewModeSwitcher<TableGridViewMode>
          value={viewMode}
          onChange={onViewModeChange}
          options={[
            {
              mode: ViewMode.Table,
              icon: Table,
              label: t('common:tableView', 'Table View'),
            },
            {
              mode: ViewMode.Grid,
              icon: GridFour,
              label: t('common:gridView', 'Grid View'),
            },
          ]}
        />

        {/* Initiate Transfer Button (When write access exists) */}
        {canWrite && (
          <button
            type="button"
            onClick={onOpenTransferModal}
            className="h-10 flex items-center gap-2 px-4 bg-primary-container hover:bg-brand-primary-hover text-white rounded-md text-xs font-bold shadow-xs active:scale-[0.98] transition-all cursor-pointer"
          >
            <ArrowsLeftRight size={18} weight="bold" />
            <span>{t('transfers:initiateTransfer', 'Initiate Transfer')}</span>
          </button>
        )}
      </div>
    </div>
  );
};
