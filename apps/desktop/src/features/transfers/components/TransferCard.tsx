import { useTranslation } from '@jrs/client-core';
import type { ITown, ITransferLedgerItem } from '@jrs/shared';
import {
  ArrowRight,
  CalendarBlank,
  ChatCircleText,
  Phone,
  ShieldCheck,
} from '@phosphor-icons/react';
import type React from 'react';
import { UserAvatar } from '../../../components';
import { Button } from '../../../components/Button';
import { formatShortDate } from '../../../shared/dates';
import { formatCameroonPhone } from '../../../shared/formatting';
import { TransferDirectionBadge } from './TransferDirectionBadge';

interface TransferCardProps {
  transfer: ITransferLedgerItem;
  activeTownId?: string;
  townsMap: Map<string, ITown>;
  onViewMember: (memberId: string) => void;
}

export function TransferCard({
  transfer,
  activeTownId,
  townsMap,
  onViewMember,
}: TransferCardProps): React.ReactElement {
  const { t } = useTranslation();

  const fromTown = townsMap.get(transfer.fromTownId);
  const toTown = townsMap.get(transfer.toTownId);
  const formattedDate = formatShortDate(transfer.transferredAt);

  return (
    <article
      onClick={() => onViewMember(transfer.memberId)}
      className="bg-white rounded-md border border-surface-container-highest p-4 shadow-xs hover:border-primary-container/40 hover:shadow-md transition-all flex flex-col justify-between gap-3 group cursor-pointer"
    >
      <div className="flex flex-col gap-3">
        {/* Header Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <UserAvatar
              avatarUrl={transfer.memberAvatar}
              name={transfer.memberName}
              size="md"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-sm text-on-surface truncate group-hover:text-primary-container transition-colors leading-snug">
                {transfer.memberName}
              </span>
              <div className="flex items-center gap-1 text-[11px] text-outline">
                <Phone size={11} className="shrink-0 text-outline" />
                <span className="truncate">
                  {formatCameroonPhone(transfer.memberPhone)}
                </span>
              </div>
            </div>
          </div>
          <TransferDirectionBadge
            transfer={transfer}
            activeTownId={activeTownId}
          />
        </div>

        {/* Relocation Route Display */}
        <div className="flex items-center justify-between text-xs py-1.5 border-y border-surface-container">
          <div className="flex flex-col min-w-0">
            <span className="font-semibold text-on-surface truncate">
              {fromTown?.name || '—'}
            </span>
            <span
              title={fromTown?.name || '—'}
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
              {toTown?.name || '—'}
            </span>
            <span
              title={toTown?.name || '—'}
              className="text-[10px] font-mono text-outline cursor-help"
            >
              {toTown?.code || '—'}
            </span>
          </div>
        </div>

        {/* Relocation Reason if present */}
        {transfer.reason && (
          <div className="flex items-start gap-1.5 text-xs text-on-surface-variant italic">
            <ChatCircleText
              size={13}
              className="shrink-0 text-outline mt-0.5"
            />
            <p className="line-clamp-2 leading-relaxed">
              &ldquo;{transfer.reason}&rdquo;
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
          <ShieldCheck size={13} className="text-brand-secondary shrink-0" />
          <span className="truncate">{transfer.transferredBy}</span>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            onViewMember(transfer.memberId);
          }}
          className="shrink-0"
        >
          <span>{t('transfers:card.viewMember')}</span>
          <ArrowRight size={12} weight="bold" />
        </Button>
      </div>
    </article>
  );
}
