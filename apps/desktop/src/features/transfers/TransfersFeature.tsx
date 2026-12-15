import {
  useAllMembersQuery,
  useAuth,
  useDeleteMemberMutation,
  useTownContext,
  useTownsQuery,
  useTransferLedgerQuery,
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
import { useFilterState } from '../../shared/filtering';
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
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

  // Load members only when the transfer form needs its source list.
  const { data: membersResponse } = useAllMembersQuery(undefined, {
    enabled: isTransferModalOpen,
  });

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
  const activeTownId = activeTown?.id;
  const { data: transferResponse, isLoading: isTransfersLoading } =
    useTransferLedgerQuery({
      page,
      limit,
      search: search.trim() || undefined,
      townId: townFilter === 'ALL' ? undefined : townFilter,
      activeTownId,
      direction: directionFilter,
    });

  const handleSearchChange = (value: string) => {
    setPage(1);
    setSearch(value);
  };
  const handleTownFilterChange = (value: string) => {
    setPage(1);
    setFilter('townFilter', value);
  };
  const handleDirectionFilterChange = (value: DirectionFilter) => {
    setPage(1);
    setFilter('directionFilter', value);
  };
  const handleViewModeChange = (value: TableGridViewMode) => {
    setPage(1);
    setViewMode(value);
  };

  const hasActiveFilters = Boolean(
    search.trim() ||
      isFilterActive('townFilter') ||
      isFilterActive('directionFilter'),
  );

  // Modals State
  const [editingMember, setEditingMember] = useState<IUser | null>(null);
  const [accessMember, setAccessMember] = useState<IUser | null>(null);
  const [deletingMember, setDeletingMember] = useState<IUser | null>(null);

  const updateMemberMutation = useUpdateMemberMutation();
  const updateMemberRoleMutation = useUpdateMemberRoleMutation();
  const updateAccessMutation = useUpdateMemberAccessMutation();
  const deleteMemberMutation = useDeleteMemberMutation();

  const isCurrentUserAp = user?.role === 'AP';
  const paginatedTransfers = transferResponse?.items ?? [];
  const totalTransfers = transferResponse?.total ?? 0;
  const metrics: TransferMetrics = transferResponse?.metrics ?? {
    totalRelocations: 0,
    inbound: 0,
    outbound: 0,
    transferredMembersCount: 0,
  };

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
        isLoading={isTransfersLoading}
        hubName={activeTown ? activeTown.name : 'Hub'}
      />

      {/* 3. Filter Toolbar */}
      <TransferFilterToolbar
        search={search}
        onSearchChange={handleSearchChange}
        townFilter={townFilter}
        onTownFilterChange={handleTownFilterChange}
        directionFilter={directionFilter}
        onDirectionFilterChange={handleDirectionFilterChange}
        townOptions={townSelectOptions}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        onOpenTransferModal={() => setIsTransferModalOpen(true)}
        canWrite={canWrite}
        hubName={activeTown?.name}
      />

      {/* 4. Directory View (Table or Grid) */}
      {viewMode === 'table' ? (
        <TransferTableView
          transfers={paginatedTransfers}
          isLoading={isTransfersLoading}
          total={totalTransfers}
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
          isLoading={isTransfersLoading}
          total={totalTransfers}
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
