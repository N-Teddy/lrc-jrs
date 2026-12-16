import { toast, useTranslation } from '@jrs/client-core';
import type { ITown, ITransferLedgerItem } from '@jrs/shared';
import {
  ArrowRight,
  Copy,
  Eye,
  Phone,
  ShieldCheck,
} from '@phosphor-icons/react';
import type React from 'react';
import { RowActionMenu, UserAvatar } from '../../../components';
import { copyText } from '../../../shared/clipboard';
import { formatShortDate } from '../../../shared/dates';
import { formatCameroonPhone } from '../../../shared/formatting';
import { TransferDirectionBadge } from './TransferDirectionBadge';

interface TransferTableRowProps {
  transfer: ITransferLedgerItem;
  activeTownId?: string;
  townsMap: Map<string, ITown>;
  onViewMember: (memberId: string) => void;
}

export function TransferTableRow({
  transfer,
  activeTownId,
  townsMap,
  onViewMember,
}: TransferTableRowProps): React.ReactElement {
  const { t } = useTranslation();

  const copyPhone = async () => {
    if (await copyText(transfer.memberPhone)) {
      toast.success(t('common:copiedToClipboard'));
    }
  };

  const fromTown = townsMap.get(transfer.fromTownId);
  const toTown = townsMap.get(transfer.toTownId);
  const formattedDate = formatShortDate(transfer.transferredAt);

  return (
    <tr
      onClick={() => onViewMember(transfer.memberId)}
      className="hover:bg-surface-container-low/70 transition-colors cursor-pointer group"
    >
      {/* 1. Member Info */}
      <td className="py-3.5 px-4">
        <div className="flex items-center gap-3">
          <UserAvatar
            avatarUrl={transfer.memberAvatar}
            name={transfer.memberName}
            size="md"
          />
          <div className="flex flex-col min-w-0">
            <span className="font-bold text-on-surface truncate group-hover:text-primary-container transition-colors">
              {transfer.memberName}
            </span>
            <div className="flex items-center gap-1 mt-0.5 text-[11px] text-outline">
              <Phone size={11} className="shrink-0 text-outline" />
              <span>{formatCameroonPhone(transfer.memberPhone)}</span>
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
            <TransferDirectionBadge
              transfer={transfer}
              activeTownId={activeTownId}
            />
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
            {transfer.transferredBy}
          </span>
        </div>
      </td>

      {/* 4. Effective Date */}
      <td className="py-3.5 px-4 whitespace-nowrap text-xs">
        <span className="font-semibold text-on-surface">{formattedDate}</span>
      </td>

      {/* 5. Relocation Reason */}
      <td className="py-3.5 px-4 max-w-xs">
        {transfer.reason ? (
          <p className="text-xs text-on-surface-variant line-clamp-2 italic">
            &ldquo;{transfer.reason}&rdquo;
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
              onClick: () => onViewMember(transfer.memberId),
            },
            {
              label: t('transfers:table.copyPhone'),
              icon: Copy,
              onClick: () => void copyPhone(),
            },
          ]}
        />
      </td>
    </tr>
  );
}
