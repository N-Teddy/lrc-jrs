import { useTranslation } from '@jrs/client-core';
import { Crown, PaperPlaneTilt } from '@phosphor-icons/react';
import type React from 'react';
import { useMemo } from 'react';
import {
  CustomSelect,
  SearchInput,
  type SelectOption,
} from '../../../components';
import { Button } from '../../../components/Button';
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
  canManageTownPc: boolean;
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
  canManageTownPc,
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
      <SearchInput
        value={search}
        onChange={onSearchChange}
        placeholder={
          t('access:filters.searchPlaceholder') ||
          'Search by name, phone (+237...), email, or identifier...'
        }
      />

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
        {canManageTownPc && onOpenChangePc && (
          <Button
            variant="secondary"
            size="md"
            type="button"
            onClick={onOpenChangePc}
          >
            <Crown size={16} weight="bold" />
            <span>{t('access:changeTownPc', 'Change Town PC')}</span>
          </Button>
        )}

        {/* Batch Invite Button (AP or PC) */}
        {isPrivileged && (
          <Button
            variant="primary"
            size="md"
            type="button"
            onClick={onOpenBatchInvite}
          >
            <PaperPlaneTilt size={16} weight="bold" />
            <span>{t('access:filters.batchInvite') || 'Batch Invite'}</span>
          </Button>
        )}
      </div>
    </div>
  );
};
