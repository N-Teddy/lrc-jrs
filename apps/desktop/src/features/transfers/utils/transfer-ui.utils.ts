import type { ITownTransfer } from '@jrs/shared';
import { TransferDirection } from '../../../constants/enums';

export type { TransferDirection };

export interface IFlattenedTransferRecord extends ITownTransfer {
  id: string;
  memberId: string;
  memberName: string;
  memberAvatar?: string;
  memberPhone: string;
  memberRole: string;
  memberIsJr?: boolean;
  memberCurrentTownId: string;
}

export interface DirectionBadgeInfo {
  label: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export function getTransferDirection(
  fromTownId: string,
  toTownId: string,
  activeTownId?: string,
): TransferDirection {
  if (!activeTownId) return TransferDirection.CrossHub;
  if (toTownId === activeTownId) return TransferDirection.Inbound;
  if (fromTownId === activeTownId) return TransferDirection.Outbound;
  return TransferDirection.CrossHub;
}

export function getDirectionDisplayInfo(
  direction: TransferDirection,
  t?: any,
): DirectionBadgeInfo {
  switch (direction) {
    case TransferDirection.Inbound:
      return {
        label: t ? t('transfers:directions.inbound', 'Inbound') : 'Inbound',
        bgClass: 'bg-success-subtle',
        textClass: 'text-success-text',
        borderClass: 'border-secondary-container',
      };
    case TransferDirection.Outbound:
      return {
        label: t ? t('transfers:directions.outbound', 'Outbound') : 'Outbound',
        bgClass: 'bg-warning-subtle',
        textClass: 'text-on-peach-container',
        borderClass: 'border-warning-border',
      };
    default:
      return {
        label: t
          ? t('transfers:directions.interHub', 'Inter-Hub')
          : 'Inter-Hub',
        bgClass: 'bg-surface-container-low',
        textClass: 'text-on-surface-variant',
        borderClass: 'border-surface-container-highest',
      };
  }
}

export function formatTransferDate(dateStr?: string | Date): string {
  if (!dateStr) return 'Recent';
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return 'Recent';
    return d.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}
