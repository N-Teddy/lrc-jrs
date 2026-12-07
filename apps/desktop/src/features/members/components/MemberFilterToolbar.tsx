import { useTownContext, useTranslation } from '@jrs/client-core';
import {
  Check,
  GridFour,
  MagnifyingGlass,
  ShieldCheck,
  Table,
  UserPlus,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { CustomSelect, type SelectOption } from '../../../components';
import {
  TableGridViewMode,
  ViewMode,
} from '../../../constants/enums/view-mode';

interface MemberFilterToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  roleFilter: string;
  onRoleFilterChange: (role: string) => void;

  isJrOnly: boolean;
  onToggleJrOnly: () => void;
  viewMode: TableGridViewMode;
  onViewModeChange: (mode: TableGridViewMode) => void;
  onOpenRegisterModal: () => void;
  pendingReviewsCount?: number;
  onOpenPendingReviewsModal?: () => void;
}

export const MemberFilterToolbar: React.FC<MemberFilterToolbarProps> = ({
  search,
  onSearchChange,
  roleFilter,
  onRoleFilterChange,

  isJrOnly,
  onToggleJrOnly,
  viewMode,
  onViewModeChange,
  onOpenRegisterModal,
  pendingReviewsCount = 0,
  onOpenPendingReviewsModal,
}) => {
  const { t } = useTranslation();
  const { canWrite } = useTownContext();

  const roleOptions: SelectOption[] = [
    { value: 'all', label: t('members:filters.allRoles') },
    { value: 'MEMBER', label: t('roles:member') },
    { value: 'PC', label: t('roles:pc') },
    { value: 'AP', label: t('roles:ap') },
  ];

  return (
    <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs p-4 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
      {/* Left Filter Controls */}
      <div className="flex flex-wrap items-center gap-2.5 flex-1">
        {/* Search Input */}
        <div className="relative flex items-center gap-2.5 px-3.5 h-10 rounded-md bg-surface-container-low border border-surface-container-highest focus-within:ring-2 focus-within:ring-primary-container/20 focus-within:border-primary-container focus-within:bg-white transition-all w-full sm:w-80 md:w-96 flex-initial">
          <MagnifyingGlass
            size={16}
            className="text-outline shrink-0"
            weight="bold"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('members:filters.searchPlaceholder')}
            className="bg-transparent text-xs text-on-surface placeholder:text-outline outline-none w-full pr-6"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 text-outline hover:text-on-surface p-0.5 cursor-pointer"
              title="Clear search"
            >
              <X size={14} weight="bold" />
            </button>
          )}
        </div>

        {/* Role Filter Custom Select */}
        <CustomSelect
          value={roleFilter}
          onChange={onRoleFilterChange}
          options={roleOptions}
          size="md"
        />

        {/* 18–30 JR Toggle Pill */}
        <button
          type="button"
          onClick={onToggleJrOnly}
          className={`h-10 flex items-center gap-1.5 px-3.5 rounded-md text-xs font-bold transition-all cursor-pointer border ${
            isJrOnly
              ? 'bg-secondary-container text-success-text border-success-border shadow-xs'
              : 'bg-surface-container-low text-on-surface-variant border-surface-container-highest hover:bg-surface-container'
          }`}
        >
          {isJrOnly && <Check size={14} weight="bold" />}
          <span>{t('members:filters.jrEligibleOnly')}</span>
        </button>
      </div>

      {/* Right Controls: View Switcher & Primary Action */}
      <div className="flex items-center gap-2.5 self-end xl:self-auto shrink-0">
        {/* View Switcher */}
        <div className="h-10 flex items-center gap-1 p-1 bg-surface-container-low rounded-md border border-surface-container-highest">
          <button
            type="button"
            onClick={() => onViewModeChange(ViewMode.Table)}
            title={t('members:filters.tableView')}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-all cursor-pointer ${
              viewMode === ViewMode.Table
                ? 'bg-white text-primary-container shadow-xs font-bold'
                : 'text-outline hover:text-on-surface'
            }`}
          >
            <Table
              size={18}
              weight={viewMode === 'table' ? 'bold' : 'regular'}
            />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange(ViewMode.Grid)}
            title={t('members:filters.gridView')}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-all cursor-pointer ${
              viewMode === ViewMode.Grid
                ? 'bg-white text-primary-container shadow-xs font-bold'
                : 'text-outline hover:text-on-surface'
            }`}
          >
            <GridFour
              size={18}
              weight={viewMode === 'grid' ? 'bold' : 'regular'}
            />
          </button>
        </div>

        {/* Register & Intake Actions (Only when write access exists) */}
        {canWrite && (
          <div className="flex items-center gap-2">
            {/* Reviews Queue Button if any pending */}
            {pendingReviewsCount > 0 && onOpenPendingReviewsModal && (
              <button
                type="button"
                onClick={onOpenPendingReviewsModal}
                className="h-10 flex items-center gap-1.5 px-3 bg-on-primary-container hover:bg-[#ffe5dc] text-primary-container border border-peach-container rounded-md text-xs font-bold transition-all cursor-pointer shadow-2xs"
                title={`${pendingReviewsCount} submissions awaiting review`}
              >
                <ShieldCheck size={17} weight="bold" />
                <span>Reviews</span>
                <span className="w-5 h-5 rounded-full bg-primary-container text-white text-[10px] flex items-center justify-center font-bold">
                  {pendingReviewsCount}
                </span>
              </button>
            )}

            {/* Direct Member Registration Modal */}
            <button
              type="button"
              onClick={onOpenRegisterModal}
              className="h-10 flex items-center gap-2 px-4 bg-primary-container hover:bg-brand-primary-hover text-white rounded-md text-xs font-bold shadow-xs active:scale-[0.98] transition-all cursor-pointer"
            >
              <UserPlus size={18} weight="bold" />
              <span>{t('members:registerMember')}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
