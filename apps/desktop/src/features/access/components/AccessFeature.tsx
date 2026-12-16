import {
  useAuth,
  useMemberStatsQuery,
  useMembersQuery,
  useTownContext,
  useTownsQuery,
} from '@jrs/client-core';
import { type IUser, UserRole } from '@jrs/shared';
import type React from 'react';
import { useState } from 'react';
import { QueryErrorNotice } from '../../../components/QueryErrorNotice';
import { AccountStateFilter } from '../../../constants/enums';
import { useFilterState } from '../../../shared/filtering';
import { MemberDetailPage } from '../../members/components/MemberDetailPage';
import { useMemberActions } from '../../members/hooks/use-member-actions';
import { AccessFilterToolbar } from './AccessFilterToolbar';
import { AccessStatsOverview } from './AccessStatsOverview';
import { AccountsDirectoryTable } from './AccountsDirectoryTable';
import { BatchInviteModal } from './BatchInviteModal';
import { ChangeTownPcModal } from './ChangeTownPcModal';
import { TownScopeModal } from './TownScopeModal';

export const AccessFeature: React.FC = () => {
  const { user } = useAuth();
  const { activeTownId, canWrite } = useTownContext();

  // Navigation State
  const [selectedMemberDetailId, setSelectedMemberDetailId] = useState<
    string | null
  >(null);

  // Filters State
  const selectedTownId = activeTownId || null;
  const {
    search,
    searchQuery,
    setSearch,
    filters,
    setFilter,
    page,
    setPage,
    reset: handleClearFilters,
    isFilterActive,
  } = useFilterState<{ stateFilter: AccountStateFilter; roleFilter: string }>({
    filters: {
      stateFilter: AccountStateFilter.All,
      roleFilter: 'ALL',
    },
  });
  const { stateFilter, roleFilter } = filters;
  const limit = 10;

  const hasActiveFilters = Boolean(
    search.trim() ||
      isFilterActive('roleFilter') ||
      isFilterActive('stateFilter'),
  );

  // Modals State
  const { actions, dialogs } = useMemberActions();
  const [scopeMember, setScopeMember] = useState<IUser | null>(null);
  const [isBatchInviteOpen, setIsBatchInviteOpen] = useState(false);
  const [isChangePcOpen, setIsChangePcOpen] = useState(false);
  const [outgoingPc, setOutgoingPc] = useState<IUser>();

  // Towns Query
  const { data: availableTowns = [] } = useTownsQuery();

  // Members Query (Only members with platform app access)
  const queryParams = {
    townId: selectedTownId || undefined,
    role: roleFilter !== 'ALL' ? (roleFilter as UserRole) : undefined,
    search: searchQuery,
    hasAppAccess: true,
    isAccessRevoked:
      stateFilter === AccountStateFilter.All
        ? undefined
        : stateFilter === AccountStateFilter.Revoked,
    isTemporaryPassword:
      stateFilter === AccountStateFilter.All ||
      stateFilter === AccountStateFilter.Revoked
        ? undefined
        : stateFilter === AccountStateFilter.Pending,
    page,
    limit,
  };

  const {
    data: membersResponse,
    isLoading: isMembersLoading,
    isError,
    refetch,
  } = useMembersQuery(queryParams);
  const { data: statsData, isLoading: isStatsLoading } = useMemberStatsQuery(
    selectedTownId || undefined,
  );

  const rawMembers = membersResponse?.items ?? [];

  // If viewing member profile in detail
  if (selectedMemberDetailId) {
    return (
      <MemberDetailPage
        memberId={selectedMemberDetailId}
        onBack={() => setSelectedMemberDetailId(null)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-200">
      {isError && <QueryErrorNotice onRetry={() => refetch()} />}

      {/* 2. Top Security & KPI Cards */}
      <AccessStatsOverview
        stats={statsData}
        totalMembersCount={
          statsData?.totalMembers ?? membersResponse?.total ?? rawMembers.length
        }
        activeAccountsCount={statsData?.activeAccountCount ?? 0}
        pendingSetupCount={statsData?.pendingSetupCount ?? 0}
        suspendedCount={statsData?.suspendedAccountCount ?? 0}
        isLoading={isStatsLoading}
      />

      {/* 3. Filters Toolbar */}
      <AccessFilterToolbar
        search={search}
        onSearchChange={setSearch}
        stateFilter={stateFilter}
        onStateFilterChange={(st) => setFilter('stateFilter', st)}
        roleFilter={roleFilter}
        onRoleFilterChange={(rf) => setFilter('roleFilter', rf)}
        onOpenBatchInvite={() => setIsBatchInviteOpen(true)}
        onOpenChangePc={() => {
          setOutgoingPc(undefined);
          setIsChangePcOpen(true);
        }}
        canManageTownPc={user?.role === UserRole.AP}
        isPrivileged={canWrite}
      />

      {/* 4. Accounts Directory View */}
      <AccountsDirectoryTable
        members={rawMembers}
        isLoading={isMembersLoading}
        total={membersResponse?.total ?? rawMembers.length}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onOpenManageAccess={actions.manageAccess}
        onOpenScopeModal={setScopeMember}
        onOpenChangePc={(pc) => {
          setOutgoingPc(pc);
          setIsChangePcOpen(true);
        }}
        onViewMemberDetail={setSelectedMemberDetailId}
        availableTowns={availableTowns}
        actor={user}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleClearFilters}
      />

      {/* 5. Modals */}
      {dialogs}
      {scopeMember && (
        <TownScopeModal
          member={scopeMember}
          availableTowns={availableTowns}
          onClose={() => setScopeMember(null)}
        />
      )}
      {canWrite && isBatchInviteOpen && (
        <BatchInviteModal
          townId={selectedTownId || undefined}
          onClose={() => setIsBatchInviteOpen(false)}
        />
      )}
      {isChangePcOpen && (
        <ChangeTownPcModal
          townId={outgoingPc?.homeTownId || selectedTownId || undefined}
          outgoingPc={outgoingPc}
          onClose={() => setIsChangePcOpen(false)}
        />
      )}
    </div>
  );
};
