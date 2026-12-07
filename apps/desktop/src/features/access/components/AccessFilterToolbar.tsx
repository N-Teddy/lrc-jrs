import { useTranslation } from '@jrs/client-core';
import {
  Crown,
  MagnifyingGlass,
  PaperPlaneTilt,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { useMemo } from 'react';
import { CustomSelect, type SelectOption } from '../../../components';
import { AccountStateFilter } from '../../../constants/enums';

interface AccessFilterToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  stateFilter: AccountStateFilter;
  onStateFilterChange: (state: AccountStateFilter) => void;
  roleFilter: string;
  onRoleFilterChange: (role: string) => void;
  onOpenBatchInvite: () => void;
  onOpenChangePc?: () => void;
  isPrivileged: boolean;
}

export const AccessFilterToolbar: React.FC<AccessFilterToolbarProps> = ({
  search,
  onSearchChange,
  stateFilter,
  onStateFilterChange,
  roleFilter,
  onRoleFilterChange,
  onOpenBatchInvite,
  onOpenChangePc,
  isPrivileged,
}) => {
  const { t } = useTranslation(['access', 'common']);

  // Account state options
  const stateOptions: SelectOption<AccountStateFilter>[] = useMemo(
    () => [
      {
        value: AccountStateFilter.All,
        label: t('access:filters.allStates') || 'All App Accounts',
      },
      {
        value: AccountStateFilter.Active,
        label: t('access:filters.active') || 'Active Accounts',
      },
      {
        value: AccountStateFilter.Pending,
        label: t('access:filters.pending') || 'Pending First Login',
      },
      {
        value: AccountStateFilter.Revoked,
        label: t('access:filters.suspended') || 'Suspended Access',
      },
    ],
    [t],
  );

  // Role options
  const roleOptions: SelectOption<string>[] = useMemo(
    () => [
      {
        value: 'ALL',
        label: t('access:filters.allRoles') || 'All Roles',
      },
      {
        value: 'AP',
        label: 'AP',
      },
      {
        value: 'PC',
        label: 'PC',
      },
      {
        value: 'MEMBER',
        label: 'Youth Member',
      },
    ],
    [t],
  );

  return (
    <div className="bg-white rounded-sm border border-surface-container-highest p-4 shadow-xs flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
      {/* Search Input */}
      <div className="relative flex items-center gap-2.5 px-3.5 h-10 rounded-md bg-surface-container-low border border-surface-container-highest focus-within:ring-2 focus-within:ring-primary-container/20 focus-within:border-primary-container focus-within:bg-white transition-all w-full sm:w-80 md:w-96 flex-initial">
        <MagnifyingGlass
          size={16}
          weight="bold"
          className="text-outline shrink-0"
        />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={
            t('access:filters.searchPlaceholder') ||
            'Search by name, phone (+237...), email, or identifier...'
          }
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

      <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-start xl:justify-end">
        {/* Account State Select */}
        <CustomSelect<AccountStateFilter>
          value={stateFilter}
          onChange={onStateFilterChange}
          options={stateOptions}
          size="md"
          className="w-44"
        />

        {/* Role Select */}
        <CustomSelect<string>
          value={roleFilter}
          onChange={onRoleFilterChange}
          options={roleOptions}
          size="md"
          className="w-40"
        />

        {/* Change Town PC Button (AP or PC) */}
        {isPrivileged && onOpenChangePc && (
          <button
            type="button"
            onClick={onOpenChangePc}
            className="h-10 px-4 rounded-md bg-surface-container-low hover:bg-on-primary-container border border-peach-container text-primary-container text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"
          >
            <Crown size={16} weight="bold" />
            <span>Change Town PC</span>
          </button>
        )}

        {/* Batch Invite Button (AP or PC) */}
        {isPrivileged && (
          <button
            type="button"
            onClick={onOpenBatchInvite}
            className="h-10 px-4 rounded-md bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"
          >
            <PaperPlaneTilt size={16} weight="bold" />
            <span>{t('access:filters.batchInvite') || 'Batch Invite'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
