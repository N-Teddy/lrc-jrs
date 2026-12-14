import {
  useAuth,
  useMemberStatsQuery,
  useMembersQuery,
  useTownContext,
  useTownsQuery,
  useTranslation,
  useUpdateMemberAccessMutation,
} from '@jrs/client-core';
import type { IUpdateMemberAccessDto, IUser, UserRole } from '@jrs/shared';
import type React from 'react';
import { useMemo, useState } from 'react';
import { PageHeader } from '../../../components/PageHeader';
import { AccountStateFilter } from '../../../constants/enums';
import { useFilterState } from '../../../shared/filtering';
import { ManageAccessModal } from '../../members/components/ManageAccessModal';
import { MemberDetailPage } from '../../members/components/MemberDetailPage';
import { AccessFilterToolbar } from './AccessFilterToolbar';
import { AccessStatsOverview } from './AccessStatsOverview';
import { AccountsDirectoryTable } from './AccountsDirectoryTable';
import { BatchInviteModal } from './BatchInviteModal';
import { ChangeTownPcModal } from './ChangeTownPcModal';
import { TownScopeModal } from './TownScopeModal';

export interface AccessFeatureProps {
  showHeader?: boolean;
}

export const AccessFeature: React.FC<AccessFeatureProps> = ({
  showHeader = false,
}) => {
  const { t } = useTranslation(['access', 'common']);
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
  const [accessMember, setAccessMember] = useState<IUser | null>(null);
  const [scopeMember, setScopeMember] = useState<IUser | null>(null);
  const [isBatchInviteOpen, setIsBatchInviteOpen] = useState(false);
  const [isChangePcOpen, setIsChangePcOpen] = useState(false);
  const [changePcTargetPc, setChangePcTargetPc] = useState<IUser | null>(null);

  // Towns Query
  const { data: townsData } = useTownsQuery();
  const availableTowns = useMemo(() => townsData ?? [], [townsData]);

  // Members Query (Only members with platform app access)
  const queryParams = {
    townId: selectedTownId || undefined,
    role: roleFilter !== 'ALL' ? (roleFilter as UserRole) : undefined,
    search: search.trim() ? search.trim() : undefined,
    hasAppAccess: true,
    page,
    limit: 50, // Fetch up to 50 items so state filters can filter locally
  };

  const { data: membersResponse, isLoading: isMembersLoading } =
    useMembersQuery(queryParams);
  const { data: statsData, isLoading: isStatsLoading } = useMemberStatsQuery(
    selectedTownId || undefined,
  );

  // Offline members for batch onboarding (fetched on demand when modal opens)
  const { data: offlineMembersResponse } = useMembersQuery(
    {
      townId: selectedTownId || undefined,
      hasAppAccess: false,
      limit: 100,
    },
    { enabled: isBatchInviteOpen },
  );

  const rawMembers = membersResponse?.items ?? [];
  const offlineMembers = useMemo(() => {
    return (offlineMembersResponse?.items ?? []).filter(
      (m) => !m.account?.hasAppAccess,
    );
  }, [offlineMembersResponse]);

  // Local filter by Account Status (within members having app access)
  const filteredMembers = useMemo(() => {
    return rawMembers.filter((m) => {
      const hasAppAccess = m.account?.hasAppAccess ?? false;
      if (!hasAppAccess) return false;

      const isRevoked = m.account?.isAccessRevoked ?? false;
      const isTemp = m.isTemporaryPassword ?? false;

      if (stateFilter === AccountStateFilter.Active) {
        return !isRevoked && !isTemp;
      }
      if (stateFilter === AccountStateFilter.Pending) {
        return !isRevoked && isTemp;
      }
      if (stateFilter === AccountStateFilter.Revoked) {
        return isRevoked;
      }
      return true;
    });
  }, [rawMembers, stateFilter]);

  // Paginated slice
  const paginatedMembers = useMemo(() => {
    const startIndex = (page - 1) * limit;
    return filteredMembers.slice(startIndex, startIndex + limit);
  }, [filteredMembers, page]);

  // Calculate situational KPI counts from loaded members
  const { activeCount, pendingCount, suspendedCount } = useMemo(() => {
    let active = 0;
    let pending = 0;
    let suspended = 0;
    for (const m of rawMembers) {
      if (m.account?.hasAppAccess) {
        if (m.account.isAccessRevoked) {
          suspended += 1;
        } else if (m.isTemporaryPassword) {
          pending += 1;
        } else {
          active += 1;
        }
      }
    }
    return {
      activeCount: active,
      pendingCount: pending,
      suspendedCount: suspended,
    };
  }, [rawMembers]);

  // Mutations
  const updateAccessMutation = useUpdateMemberAccessMutation();

  const handleUpdateAccess = async (
    memberId: string,
    dto: IUpdateMemberAccessDto,
  ) => {
    if (!canWrite) return;
    await updateAccessMutation.mutateAsync({ id: memberId, dto });
  };

  const handleSaveScopes = async (
    memberId: string,
    allowedTownIds: string[],
  ) => {
    if (!canWrite) return;
    await updateAccessMutation.mutateAsync({
      id: memberId,
      dto: { allowedReadTownIds: allowedTownIds },
    });
  };

  const handleBatchInvite = async (
    memberIds: string[],
    channel: 'whatsapp' | 'email',
  ) => {
    if (!canWrite) return;
    for (const id of memberIds) {
      await updateAccessMutation.mutateAsync({
        id,
        dto: { hasAppAccess: true, channel },
      });
    }
  };

  const isCurrentUserAp = user?.role === 'AP';
  const isPrivileged = user?.role === 'AP' || user?.role === 'PC';

  // If viewing member profile in detail
  if (selectedMemberDetailId) {
    return (
      <MemberDetailPage
        memberId={selectedMemberDetailId}
        onBack={() => setSelectedMemberDetailId(null)}
        onEdit={() => {}}
        onManageAccess={(m) => setAccessMember(m)}
        isCurrentUserAp={isCurrentUserAp}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-200">
      {/* 1. Header Hero Title Strip */}
      {showHeader && (
        <PageHeader
          title={t('access:title') || 'Access & Accounts Command Center'}
          subtitle={
            t('access:subtitle') ||
            'Manage member platform onboarding, temporary passwords, security freezes, and hub jurisdictions'
          }
          className="flex flex-col gap-1"
          contentClassName="contents"
          titleClassName="text-xl sm:text-2xl font-black text-on-surface tracking-tight"
          subtitleClassName="text-xs sm:text-sm text-outline"
        />
      )}

      {/* 2. Top Security & KPI Cards */}
      <AccessStatsOverview
        stats={statsData}
        totalMembersCount={membersResponse?.total ?? rawMembers.length}
        activeAccountsCount={activeCount}
        pendingSetupCount={pendingCount}
        suspendedCount={suspendedCount}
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
          setChangePcTargetPc(null);
          setIsChangePcOpen(true);
        }}
        isPrivileged={isPrivileged && canWrite}
      />

      {/* 4. Accounts Directory View */}
      <AccountsDirectoryTable
        members={paginatedMembers}
        isLoading={isMembersLoading}
        total={filteredMembers.length}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onOpenManageAccess={(m) => setAccessMember(m)}
        onOpenScopeModal={(m) => setScopeMember(m)}
        onOpenChangePc={(pc) => {
          setChangePcTargetPc(pc);
          setIsChangePcOpen(true);
        }}
        onViewMemberDetail={(id) => setSelectedMemberDetailId(id)}
        availableTowns={availableTowns}
        isCurrentUserAp={isCurrentUserAp}
        canManageAccounts={canWrite}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleClearFilters}
      />

      {/* 5. Modals */}
      {/* Individual Access Modal */}
      <ManageAccessModal
        isOpen={canWrite && Boolean(accessMember)}
        onClose={() => setAccessMember(null)}
        member={accessMember}
        onUpdateAccess={handleUpdateAccess}
      />

      {/* Cross-Hub Scope Modal */}
      <TownScopeModal
        isOpen={canWrite && Boolean(scopeMember)}
        onClose={() => setScopeMember(null)}
        member={scopeMember}
        availableTowns={availableTowns}
        onSaveScopes={handleSaveScopes}
      />

      {/* Batch Onboard Invite Modal */}
      <BatchInviteModal
        isOpen={canWrite && isBatchInviteOpen}
        onClose={() => setIsBatchInviteOpen(false)}
        offlineMembers={offlineMembers}
        activeTownId={selectedTownId || undefined}
        onBatchInvite={handleBatchInvite}
      />

      {/* Change Town PC Modal */}
      <ChangeTownPcModal
        isOpen={canWrite && isChangePcOpen}
        onClose={() => {
          setIsChangePcOpen(false);
          setChangePcTargetPc(null);
        }}
        targetTownId={
          changePcTargetPc?.homeTownId || selectedTownId || undefined
        }
        targetOutgoingPc={changePcTargetPc}
      />
    </div>
  );
};
