import {
  useTownContext,
  useTownsQuery,
  useTransferLedgerQuery,
  useTranslation,
} from '@jrs/client-core';
import type { ITransferMetrics } from '@jrs/shared';
import type React from 'react';
import { useMemo, useState } from 'react';
import emptyTransfersImg from '../../assets/illustrations/empty-transfers.jpg';
import { PageHeader } from '../../components/PageHeader';
import { RecordList } from '../../components/RecordList';
import {
  DirectionFilter,
  MemberDetailTab,
  TableGridViewMode,
  ViewMode,
} from '../../constants/enums';
import { useFilterState } from '../../shared/filtering';
import { MemberDetailPage, TransferMemberModal } from '../members';
import { TransferCard } from './components/TransferCard';
import { TransferFilterToolbar } from './components/TransferFilterToolbar';
import { TransferStatsOverview } from './components/TransferStatsOverview';
import { TransferTableRow } from './components/TransferTableRow';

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
  const transfersQuery = useTransferLedgerQuery({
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

  const metrics: ITransferMetrics = transfersQuery.data?.metrics ?? {
    totalRelocations: 0,
    inbound: 0,
    outbound: 0,
    transferredMembersCount: 0,
  };

  const townSelectOptions = useMemo(() => {
    return [
      {
        value: 'ALL',
        label: t('transfers:filters.allHubs'),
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
        title={t('transfers:title')}
        subtitle={t('transfers:description')}
      />

      {/* 2. Top Metric Cards */}
      <TransferStatsOverview
        metrics={metrics}
        isLoading={transfersQuery.isLoading}
        hubName={activeTown?.name ?? t('common:country')}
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
      <RecordList
        query={transfersQuery}
        page={page}
        limit={limit}
        onPageChange={setPage}
        view={viewMode}
        columns={[
          t('transfers:table.member'),
          t('transfers:table.route'),
          t('transfers:table.authority'),
          t('transfers:table.date'),
          t('transfers:table.reason'),
          t('common:actions'),
        ]}
        renderRow={(transfer) => (
          <TransferTableRow
            transfer={transfer}
            activeTownId={activeTownId}
            townsMap={townsMap}
            onViewMember={setSelectedMemberId}
          />
        )}
        renderCard={(transfer) => (
          <TransferCard
            transfer={transfer}
            activeTownId={activeTownId}
            townsMap={townsMap}
            onViewMember={setSelectedMemberId}
          />
        )}
        image={emptyTransfersImg}
        empty={{
          title: t('transfers:table.noRecords'),
          description: t('transfers:table.noRecordsDesc'),
        }}
        noMatch={{
          title: t('transfers:table.noFilterMatches'),
          description: t('transfers:table.noFilterMatchesDesc'),
        }}
        onClearFilters={hasActiveFilters ? handleClearFilters : undefined}
      />

      {/* 5. Initiate Transfer Modal */}
      {isTransferModalOpen && (
        <TransferMemberModal onClose={() => setIsTransferModalOpen(false)} />
      )}
    </div>
  );
};
