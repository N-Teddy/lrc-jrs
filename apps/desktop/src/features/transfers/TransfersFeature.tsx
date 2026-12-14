import {
  useAllMembersQuery,
  useAuth,
  useDeleteMemberMutation,
  useTownContext,
  useTownsQuery,
  useTranslation,
  useUpdateMemberAccessMutation,
  useUpdateMemberMutation,
  useUpdateMemberRoleMutation,
} from '@jrs/client-core';
import type {
  IUpdateMemberDto,
  IUpdateMemberRoleDto,
  IUser,
} from '@jrs/shared';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '../../components/PageHeader';
import {
  DirectionFilter,
  MemberDetailTab,
  TableGridViewMode,
  ViewMode,
} from '../../constants/enums';
import { matchesSearch, useFilterState } from '../../shared/filtering';
import {
  DeleteMemberDialog,
  EditMemberModal,
  ManageAccessModal,
  MemberDetailPage,
} from '../members';
import { InitiateTransferModal } from './components/InitiateTransferModal';
import { TransferCardGridView } from './components/TransferCardGridView';
import { TransferFilterToolbar } from './components/TransferFilterToolbar';
import {
  type TransferMetrics,
  TransferStatsOverview,
} from './components/TransferStatsOverview';
import { TransferTableView } from './components/TransferTableView';
import type { IFlattenedTransferRecord } from './utils/transfer-ui.utils';

export interface TransfersFeatureProps {
  initialSearch?: string;
}

export const TransfersFeature: React.FC<TransfersFeatureProps> = ({
  initialSearch,
}) => {
  const { t } = useTranslation(['transfers', 'common']);
  const { user } = useAuth();
  const { activeTown, canWrite } = useTownContext();
  const { data: towns = [] } = useTownsQuery();

  // Load all members to aggregate transfer history records
  const { data: membersResponse, isLoading: isMembersLoading } =
    useAllMembersQuery();

  const members: IUser[] = useMemo(() => {
    return membersResponse?.items || [];
  }, [membersResponse]);

  // Lookup map for towns by ID
  const townsMap = useMemo(() => {
    return new Map(towns.map((t) => [t.id, t]));
  }, [towns]);

  // Navigation State
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  // Filter & View State
  const {
    search,
    setSearch,
    filters,
    setFilter,
    viewMode,
    setViewMode,
    page,
    setPage,
    reset: handleClearFilters,
    isFilterActive,
  } = useFilterState<
    { townFilter: string; directionFilter: DirectionFilter },
    TableGridViewMode
  >({
    filters: { townFilter: 'ALL', directionFilter: DirectionFilter.All },
    viewMode: ViewMode.Table,
  });
  const { townFilter, directionFilter } = filters;
  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch, setSearch]);
  const limit = viewMode === ViewMode.Grid ? 12 : 10;

  const hasActiveFilters = Boolean(
    search.trim() ||
      isFilterActive('townFilter') ||
      isFilterActive('directionFilter'),
  );

  // Modals State
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<IUser | null>(null);
  const [accessMember, setAccessMember] = useState<IUser | null>(null);
  const [deletingMember, setDeletingMember] = useState<IUser | null>(null);

  const updateMemberMutation = useUpdateMemberMutation();
  const updateMemberRoleMutation = useUpdateMemberRoleMutation();
  const updateAccessMutation = useUpdateMemberAccessMutation();
  const deleteMemberMutation = useDeleteMemberMutation();

  const isCurrentUserAp = user?.role === 'AP';
  const activeTownId = activeTown?.id;

  // Aggregate all transfer records across members
  const allTransfers: IFlattenedTransferRecord[] = useMemo(() => {
    const list: IFlattenedTransferRecord[] = [];
    for (const m of members) {
      if (m.transferHistory && m.transferHistory.length > 0) {
        m.transferHistory.forEach((t, idx) => {
          list.push({
            ...t,
            id: `${m.id}-${t.transferredAt || idx}-${idx}`,
            memberId: m.id,
            memberName: m.fullName,
            memberAvatar: m.avatarUrl,
            memberPhone: m.phoneNumber,
            memberRole: m.role,
            memberIsJr: m.isJr,
            memberCurrentTownId: m.homeTownId,
          });
        });
      }
    }
    // Sort descending by transferredAt
    return list.sort((a, b) => {
      const dateA = a.transferredAt ? new Date(a.transferredAt).getTime() : 0;
      const dateB = b.transferredAt ? new Date(b.transferredAt).getTime() : 0;
      return dateB - dateA;
    });
  }, [members]);

  // Filter transfers by town, direction, and search
  const filteredTransfers = useMemo(() => {
    return allTransfers.filter((t) => {
      // 1. Town filter
      if (townFilter !== 'ALL') {
        if (t.fromTownId !== townFilter && t.toTownId !== townFilter) {
          return false;
        }
      }

      // 2. Direction filter relative to activeTown
      if (activeTownId) {
        if (directionFilter === 'INBOUND' && t.toTownId !== activeTownId) {
          return false;
        }
        if (directionFilter === 'OUTBOUND' && t.fromTownId !== activeTownId) {
          return false;
        }
      }

      // 3. Search query
      if (search.trim()) {
        const matchesName = matchesSearch(t.memberName, search);
        const matchesAuthor = matchesSearch(t.transferredBy, search);
        const matchesReason = matchesSearch(t.reason, search);
        const matchesPhone = matchesSearch(t.memberPhone, search);
        const fromName = townsMap.get(t.fromTownId)?.name;
        const toName = townsMap.get(t.toTownId)?.name;
        if (
          !matchesName &&
          !matchesAuthor &&
          !matchesReason &&
          !matchesPhone &&
          !matchesSearch(fromName, search) &&
          !matchesSearch(toName, search)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [
    allTransfers,
    townFilter,
    directionFilter,
    activeTownId,
    search,
    townsMap,
  ]);

  // Pagination slice
  const paginatedTransfers = useMemo(() => {
    const startIndex = (page - 1) * limit;
    return filteredTransfers.slice(startIndex, startIndex + limit);
  }, [filteredTransfers, page, limit]);

  // Aggregate Metrics
  const metrics: TransferMetrics = useMemo(() => {
    let inboundCount = 0;
    let outboundCount = 0;
    const uniqueMembers = new Set<string>();

    for (const t of allTransfers) {
      uniqueMembers.add(t.memberId);
      if (activeTownId) {
        if (t.toTownId === activeTownId) inboundCount++;
        if (t.fromTownId === activeTownId) outboundCount++;
      }
    }

    return {
      totalRelocations: allTransfers.length,
      inbound: inboundCount,
      outbound: outboundCount,
      transferredMembersCount: uniqueMembers.size,
    };
  }, [allTransfers, activeTownId]);

  // Eligible members for transfer (defaults to active town if specified)
  const eligibleMembersForTransfer = useMemo(() => {
    return members.filter((m) => {
      if (!activeTownId) return true;
      return m.homeTownId === activeTownId;
    });
  }, [members, activeTownId]);

  const townSelectOptions = useMemo(() => {
    return [
      {
        value: 'ALL',
        label: t('transfers:filters.allHubs', 'All Town Hubs'),
      },
      ...towns.map((tw) => ({
        value: tw.id,
        label: `${tw.name} (${tw.code})`,
      })),
    ];
  }, [towns, t]);

  // If a single member detail page is selected
  if (selectedMemberId) {
    return (
      <div className="w-full flex flex-col gap-6">
        <MemberDetailPage
          memberId={selectedMemberId}
          initialTab={MemberDetailTab.Transfers}
          onBack={() => setSelectedMemberId(null)}
          onEdit={(m) => setEditingMember(m)}
          onManageAccess={(m) => setAccessMember(m)}
          onDelete={isCurrentUserAp ? (m) => setDeletingMember(m) : undefined}
          isCurrentUserAp={isCurrentUserAp}
        />

        <EditMemberModal
          isOpen={Boolean(editingMember)}
          member={editingMember}
          onClose={() => setEditingMember(null)}
          onSubmit={async (id: string, dto: IUpdateMemberDto | FormData) => {
            await updateMemberMutation.mutateAsync({ id, dto });
          }}
          onUpdateRole={async (id: string, dto: IUpdateMemberRoleDto) => {
            await updateMemberRoleMutation.mutateAsync({ id, dto });
          }}
          canManageRoles={isCurrentUserAp}
          isSubmitting={
            updateMemberMutation.isPending || updateMemberRoleMutation.isPending
          }
        />

        <ManageAccessModal
          isOpen={Boolean(accessMember)}
          member={accessMember}
          onClose={() => setAccessMember(null)}
          onUpdateAccess={async (id, dto) => {
            await updateAccessMutation.mutateAsync({ id, dto });
          }}
        />

        <DeleteMemberDialog
          isOpen={Boolean(deletingMember)}
          member={deletingMember}
          onClose={() => setDeletingMember(null)}
          onConfirmDelete={async (id: string) => {
            await deleteMemberMutation.mutateAsync(id);
            if (selectedMemberId === id) {
              setSelectedMemberId(null);
            }
          }}
          isDeleting={deleteMemberMutation.isPending}
        />
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-6 animate-in fade-in duration-200">
      {/* 1. Header & Title */}
      <PageHeader
        title={t('transfers:title', 'Town Transfers')}
        subtitle={t(
          'transfers:description',
          'Official registry of member relocations, administrative jurisdictions, and inter-city transitions across Cameroon.',
        )}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-3"
        contentClassName="flex flex-col gap-1"
        titleClassName="text-2xl font-extrabold text-on-surface tracking-tight"
      />

      {/* 2. Top Metric Cards */}
      <TransferStatsOverview
        metrics={metrics}
        isLoading={isMembersLoading}
        hubName={activeTown ? activeTown.name : 'Hub'}
      />

      {/* 3. Filter Toolbar */}
      <TransferFilterToolbar
        search={search}
        onSearchChange={setSearch}
        townFilter={townFilter}
        onTownFilterChange={(val) => setFilter('townFilter', val)}
        directionFilter={directionFilter}
        onDirectionFilterChange={(dir) => setFilter('directionFilter', dir)}
        townOptions={townSelectOptions}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onOpenTransferModal={() => setIsTransferModalOpen(true)}
        canWrite={canWrite}
        hubName={activeTown?.name}
      />

      {/* 4. Directory View (Table or Grid) */}
      {viewMode === 'table' ? (
        <TransferTableView
          transfers={paginatedTransfers}
          isLoading={isMembersLoading}
          total={filteredTransfers.length}
          page={page}
          limit={limit}
          onPageChange={setPage}
          onViewMember={(id) => setSelectedMemberId(id)}
          activeTownId={activeTownId}
          townsMap={townsMap}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={handleClearFilters}
        />
      ) : (
        <TransferCardGridView
          transfers={paginatedTransfers}
          isLoading={isMembersLoading}
          total={filteredTransfers.length}
          page={page}
          limit={limit}
          onPageChange={setPage}
          onViewMember={(id) => setSelectedMemberId(id)}
          activeTownId={activeTownId}
          townsMap={townsMap}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={handleClearFilters}
        />
      )}

      {/* 5. Initiate Transfer Modal */}
      <InitiateTransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        eligibleMembers={eligibleMembersForTransfer}
        towns={towns}
        activeTown={activeTown}
      />
    </div>
  );
};
