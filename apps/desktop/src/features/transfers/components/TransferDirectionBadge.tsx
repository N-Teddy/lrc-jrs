import { useTranslation } from '@jrs/client-core';
import type { ITransferLedgerItem } from '@jrs/shared';
import type React from 'react';

interface TransferDirectionBadgeProps {
  transfer: ITransferLedgerItem;
  activeTownId?: string;
}

/** Whether the member arrived in the active town, left it, or neither. */
export function TransferDirectionBadge({
  transfer,
  activeTownId,
}: TransferDirectionBadgeProps): React.ReactElement {
  const { t } = useTranslation();
  const [label, colors] =
    transfer.toTownId === activeTownId
      ? [
          t('transfers:directions.inbound'),
          'bg-success-subtle text-success-text border-secondary-container',
        ]
      : transfer.fromTownId === activeTownId
        ? [
            t('transfers:directions.outbound'),
            'bg-warning-subtle text-on-peach-container border-warning-border',
          ]
        : [
            t('transfers:directions.interHub'),
            'bg-surface-container-low text-on-surface-variant border-surface-container-highest',
          ];

  return (
    <span
      className={`inline-flex shrink-0 items-center px-1.5 py-0.5 rounded-sm text-[10px] font-bold border ${colors}`}
    >
      {label}
    </span>
  );
}
