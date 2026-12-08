import { useTranslation } from '@jrs/client-core';
import type { ITown } from '@jrs/shared';
import {
  ArrowCounterClockwise,
  ArrowRight,
  CalendarBlank,
  ChatCircleText,
  Phone,
  ShieldCheck,
} from '@phosphor-icons/react';
import type React from 'react';
import emptyTransfersImg from '../../../assets/illustrations/empty-transfers.jpg';
import {
  CardGridSkeleton,
  EmptyState,
  PaginationControl,
  UserAvatar,
} from '../../../components';
import { Button } from '../../../components/Button';
import { formatCameroonPhone } from '../../../shared/formatting';
import {
  formatTransferDate,
  getDirectionDisplayInfo,
  getTransferDirection,
  type IFlattenedTransferRecord,
} from '../utils/transfer-ui.utils';

interface TransferCardGridViewProps {
  transfers: IFlattenedTransferRecord[];
  isLoading: boolean;
  total: number;
  page: number;
  limit: number;
  onPageChange: (page: number) => void;
  onViewMember: (memberId: string) => void;
  activeTownId?: string;
  townsMap: Map<string, ITown>;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
}

export const TransferCardGridView: React.FC<TransferCardGridViewProps> = ({
  transfers,
  isLoading,
  total,
  page,
  limit,
  onPageChange,
  onViewMember,
  activeTownId,
  townsMap,
  hasActiveFilters = false,
  onClearFilters,
}) => {
  const { t } = useTranslation(['transfers', 'common']);
  const totalPages = Math.ceil(total / limit) || 1;

  if (isLoading) {
    return <CardGridSkeleton cardCount={Math.min(limit, 8)} />;
  }

  if (transfers.length === 0) {
    if (hasActiveFilters) {
      return (
        <EmptyState
          size="lg"
          imageSrc={emptyTransfersImg}
          imageAlt="No relocation records match filters"
          title={t(
            'transfers:table.noFilterMatches',
            'No relocation records match your filters',
          )}
          description={t(
            'transfers:table.noFilterMatchesDesc',
            'Try adjusting your search terms or filters.',
          )}
          primaryAction={
            onClearFilters
              ? {
                  label: t('common:clearFilters', 'Clear all filters'),
                  icon: <ArrowCounterClockwise size={15} weight="bold" />,
                  onClick: onClearFilters,
                }
              : undefined
          }
        />
      );
    }

    return (
      <EmptyState
        size="lg"
        imageSrc={emptyTransfersImg}
        imageAlt="No transfer records"
        title={t('transfers:table.noRecords', 'No Relocation Records Yet')}
        description={t(
          'transfers:table.noRecordsDesc',
          'No relocation records logged for this hub yet.',
        )}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {transfers.map((item) => {
          const fromTown = townsMap.get(item.fromTownId);
          const toTown = townsMap.get(item.toTownId);
          const direction = getTransferDirection(
            item.fromTownId,
            item.toTownId,
            activeTownId,
          );
          const badge = getDirectionDisplayInfo(direction, t);
          const formattedDate = formatTransferDate(item.transferredAt);

          return (
            <article
              key={item.id}
              onClick={() => onViewMember(item.memberId)}
              className="bg-white rounded-md border border-surface-container-highest p-4 shadow-xs hover:border-primary-container/40 hover:shadow-md transition-all flex flex-col justify-between gap-3 group cursor-pointer"
            >
              <div className="flex flex-col gap-3">
                {/* Header Row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar
                      avatarUrl={item.memberAvatar}
                      name={item.memberName}
                      size="md"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="font-bold text-sm text-on-surface truncate group-hover:text-primary-container transition-colors leading-snug">
                        {item.memberName}
                      </span>
                      <div className="flex items-center gap-1 text-[11px] text-outline">
                        <Phone size={11} className="shrink-0 text-outline" />
                        <span className="truncate">
                          {formatCameroonPhone(item.memberPhone)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border shrink-0 ${badge.bgClass} ${badge.textClass} ${badge.borderClass}`}
                  >
                    {badge.label}
                  </span>
                </div>

                {/* Relocation Route Display */}
                <div className="flex items-center justify-between text-xs py-1.5 border-y border-surface-container">
                  <div className="flex flex-col min-w-0">
                    <span className="font-semibold text-on-surface truncate">
                      {fromTown?.name || 'Origin'}
                    </span>
                    <span
                      title={fromTown?.name || 'Origin'}
                      className="text-[10px] font-mono text-outline cursor-help"
                    >
                      {fromTown?.code || '—'}
                    </span>
                  </div>

                  <div className="w-5 h-5 rounded-full bg-on-primary-container text-primary-container flex items-center justify-center shrink-0 mx-2">
                    <ArrowRight size={11} weight="bold" />
                  </div>

                  <div className="flex flex-col items-end min-w-0 text-right">
                    <span className="font-semibold text-on-surface truncate">
                      {toTown?.name || 'Destination'}
                    </span>
                    <span
                      title={toTown?.name || 'Destination'}
                      className="text-[10px] font-mono text-outline cursor-help"
                    >
                      {toTown?.code || '—'}
                    </span>
                  </div>
                </div>

                {/* Relocation Reason if present */}
                {item.reason && (
                  <div className="flex items-start gap-1.5 text-xs text-on-surface-variant italic">
                    <ChatCircleText
                      size={13}
                      className="shrink-0 text-outline mt-0.5"
                    />
                    <p className="line-clamp-2 leading-relaxed">
                      &ldquo;{item.reason}&rdquo;
                    </p>
                  </div>
                )}
              </div>

              {/* Card Footer: Metadata & Profile Action */}
              <div className="pt-2.5 border-t border-surface-container mt-auto flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-outline text-[11px] min-w-0">
                  <CalendarBlank
                    size={13}
                    className="text-primary-container shrink-0"
                  />
                  <span className="font-medium shrink-0">{formattedDate}</span>
                  <span className="text-[#d8cfca]">·</span>
                  <ShieldCheck
                    size={13}
                    className="text-brand-secondary shrink-0"
                  />
                  <span className="truncate">{item.transferredBy}</span>
                </div>

                <Button
                  variant="custom"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewMember(item.memberId);
                  }}
                  className="h-7 px-2.5 rounded bg-surface-container-low hover:bg-primary-container text-primary-container hover:text-white border border-[#e8d5cc] font-semibold text-xs transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <span>{t('transfers:card.viewMember', 'Profile')}</span>
                  <ArrowRight size={12} weight="bold" />
                </Button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="p-4 bg-white rounded-sm border border-surface-container-highest shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-outline">
          <div>
            {t('common:showingTransfers', { count: transfers.length, total }) ||
              `Showing ${transfers.length} of ${total} recorded relocations`}
          </div>
          <PaginationControl
            page={page}
            totalPages={totalPages}
            onPageChange={onPageChange}
          />
        </div>
      )}
    </div>
  );
};
