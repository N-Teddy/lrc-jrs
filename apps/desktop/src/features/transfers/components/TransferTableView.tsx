import { toast, useTranslation } from '@jrs/client-core';
import type { ITown } from '@jrs/shared';
import {
  ArrowCounterClockwise,
  ArrowRight,
  Copy,
  Eye,
  Phone,
  ShieldCheck,
} from '@phosphor-icons/react';
import type React from 'react';
import emptyTransfersImg from '../../../assets/illustrations/empty-transfers.jpg';
import {
  EmptyState,
  PaginationControl,
  RowActionMenu,
  TableSkeleton,
  UserAvatar,
} from '../../../components';
import { copyText } from '../../../shared/clipboard';
import { formatShortDate } from '../../../shared/dates';
import { formatCameroonPhone } from '../../../shared/formatting';
import {
  getDirectionDisplayInfo,
  getTransferDirection,
  type IFlattenedTransferRecord,
} from '../utils/transfer-ui.utils';

interface TransferTableViewProps {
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

export const TransferTableView: React.FC<TransferTableViewProps> = ({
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

  const handleCopyPhone = async (phone: string) => {
    if (await copyText(phone)) toast.success(t('common:copiedToClipboard'));
  };

  if (isLoading) {
    return (
      <TableSkeleton
        columns={[
          t('transfers:table.member'),
          t('transfers:table.transferPath'),
          t('transfers:table.dateAuthorized'),
          t('common:actions'),
        ]}
        rowCount={Math.min(limit, 8)}
      />
    );
  }

  if (transfers.length === 0) {
    if (hasActiveFilters) {
      return (
        <EmptyState
          size="lg"
          imageSrc={emptyTransfersImg}
          title={t('transfers:table.noFilterMatches')}
          description={t('transfers:table.noFilterMatchesDesc')}
          primaryAction={
            onClearFilters
              ? {
                  label: t('common:clearFilters'),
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
        title={t('transfers:table.noRecords')}
        description={t('transfers:table.noRecordsDesc')}
      />
    );
  }

  return (
    <div className="bg-white rounded-sm border border-surface-container-highest shadow-xs overflow-hidden flex flex-col">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-container-low border-b border-surface-container-highest text-outline text-[11px] font-bold uppercase tracking-wider">
              <th className="py-3 px-4 font-bold">
                {t('transfers:table.member')}
              </th>
              <th className="py-3 px-4 font-bold">
                {t('transfers:table.route')}
              </th>
              <th className="py-3 px-4 font-bold">
                {t('transfers:table.authority')}
              </th>
              <th className="py-3 px-4 font-bold">
                {t('transfers:table.date')}
              </th>
              <th className="py-3 px-4 font-bold">
                {t('transfers:table.reason')}
              </th>
              <th className="py-3 px-4 font-bold text-right">
                {t('transfers:table.actions')}
              </th>
            </tr>
          </thead>
          <tbody className="text-xs text-on-surface divide-y divide-surface-container">
            {transfers.map((item) => {
              const fromTown = townsMap.get(item.fromTownId);
              const toTown = townsMap.get(item.toTownId);
              const direction = getTransferDirection(
                item.fromTownId,
                item.toTownId,
                activeTownId,
              );
              const badge = getDirectionDisplayInfo(direction, t);
              const formattedDate = formatShortDate(item.transferredAt);

              return (
                <tr
                  key={item.id}
                  onClick={() => onViewMember(item.memberId)}
                  className="hover:bg-surface-container-low/70 transition-colors cursor-pointer group"
                >
                  {/* 1. Member Info */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <UserAvatar
                        avatarUrl={item.memberAvatar}
                        name={item.memberName}
                        size="md"
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="font-bold text-on-surface truncate group-hover:text-primary-container transition-colors">
                          {item.memberName}
                        </span>
                        <div className="flex items-center gap-1 mt-0.5 text-[11px] text-outline">
                          <Phone size={11} className="shrink-0 text-outline" />
                          <span>{formatCameroonPhone(item.memberPhone)}</span>
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* 2. Relocation Route */}
                  <td className="py-3.5 px-4">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-on-surface">
                        <span>{fromTown?.name || '—'}</span>
                        <ArrowRight
                          size={11}
                          weight="bold"
                          className="text-primary-container shrink-0"
                        />
                        <span>{toTown?.name || '—'}</span>
                      </div>
                      <div>
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded-sm text-[10px] font-bold border ${badge.bgClass} ${badge.textClass} ${badge.borderClass}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* 3. Authority */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-on-primary-container text-primary-container flex items-center justify-center shrink-0">
                        <ShieldCheck size={14} weight="bold" />
                      </div>
                      <span className="font-semibold text-xs text-on-surface">
                        {item.transferredBy}
                      </span>
                    </div>
                  </td>

                  {/* 4. Effective Date */}
                  <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                    <span className="font-semibold text-on-surface">
                      {formattedDate}
                    </span>
                  </td>

                  {/* 5. Relocation Reason */}
                  <td className="py-3.5 px-4 max-w-xs">
                    {item.reason ? (
                      <p className="text-xs text-on-surface-variant line-clamp-2 italic">
                        &ldquo;{item.reason}&rdquo;
                      </p>
                    ) : (
                      <span className="text-xs text-outline">—</span>
                    )}
                  </td>

                  {/* 6. Actions */}
                  <td className="py-3.5 px-4 text-right">
                    <RowActionMenu
                      items={[
                        {
                          label: t('transfers:card.viewMember'),
                          icon: Eye,
                          onClick: () => onViewMember(item.memberId),
                        },
                        {
                          label: t('transfers:table.copyPhone'),
                          icon: Copy,
                          onClick: () => void handleCopyPhone(item.memberPhone),
                        },
                      ]}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="p-4 bg-surface-container-low border-t border-surface-container-highest flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-outline">
          <div>
            {t('common:showingTransfers', { count: transfers.length, total })}
          </div>
          <PaginationControl
            page={page}
            totalPages={totalPages}
            onPageChange={onPageChange}
            variant="white"
          />
        </div>
      )}
    </div>
  );
};
