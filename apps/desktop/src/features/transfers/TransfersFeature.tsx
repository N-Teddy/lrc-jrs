import {
  useTownContext,
  useTownsQuery,
  useTransferLedgerQuery,
  useTranslation,
} from '@jrs/client-core';
import type React from 'react';
import { useMemo, useState } from 'react';
import { PageHeader } from '../../components/PageHeader';
import { QueryErrorNotice } from '../../components/QueryErrorNotice';
import {
  DirectionFilter,
  MemberDetailTab,
  TableGridViewMode,
  ViewMode,
} from '../../constants/enums';
import { useFilterState } from '../../shared/filtering';
import { MemberDetailPage, TransferMemberModal } from '../members';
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
  const { activeTown, canWrite } = useTownContext();
  const { data: towns = [] } = useTownsQuery();
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

  // Lookup map for towns by ID
  const townsMap = useMemo(() => {
    return new Map(towns.map((t) => [t.id, t]));
  }, [towns]);

  // Navigation State
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  // Filter & View State
  const {
    search,
    searchQuery,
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
    search: initialSearch,
    filters: { townFilter: 'ALL', directionFilter: DirectionFilter.All },
    viewMode: ViewMode.Table,
  });
  const { townFilter, directionFilter } = filters;
  const limit = viewMode === ViewMode.Grid ? 12 : 10;
  const activeTownId = activeTown?.id;
  const {
    data: transferResponse,
    isLoading: isTransfersLoading,
    isError,
    refetch,
  } = useTransferLedgerQuery({
    page,
    limit,
    search: searchQuery,
    townId: townFilter === 'ALL' ? undefined : townFilter,
    activeTownId,
    direction: directionFilter,
  });

  const hasActiveFilters = Boolean(
    search.trim() ||
      isFilterActive('townFilter') ||
      isFilterActive('directionFilter'),
  );

  const paginatedTransfers = transferResponse?.items ?? [];
  const totalTransfers = transferResponse?.total ?? 0;
  const metrics: TransferMetrics = transferResponse?.metrics ?? {
    totalRelocations: 0,
    inbound: 0,
    outbound: 0,
    transferredMembersCount: 0,
  };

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
      <MemberDetailPage
        memberId={selectedMemberId}
        initialTab={MemberDetailTab.Transfers}
        onBack={() => setSelectedMemberId(null)}
      />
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

      {isError && <QueryErrorNotice onRetry={() => refetch()} />}

      {/* 2. Top Metric Cards */}
      <TransferStatsOverview
        metrics={metrics}
        isLoading={isTransfersLoading}
        hubName={activeTown ? activeTown.name : 'Hub'}
      />

      {/* 3. Filter Toolbar */}
      <TransferFilterToolbar
        search={search}
        onSearchChange={setSearch}
        townFilter={townFilter}
        onTownFilterChange={(value) => setFilter('townFilter', value)}
        directionFilter={directionFilter}
        onDirectionFilterChange={(value) => setFilter('directionFilter', value)}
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
      {isTransferModalOpen && (
        <TransferMemberModal onClose={() => setIsTransferModalOpen(false)} />
      )}
    </div>
  );
};
