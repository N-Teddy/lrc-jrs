import { useTranslation } from '@jrs/client-core';
import {
  ArrowDownLeft,
  ArrowsLeftRight,
  ArrowUpRight,
  CheckCircle,
  Sparkle,
  UserCheck,
  Users,
} from '@phosphor-icons/react';
import type React from 'react';
import { StatsCard, StatsOverviewGrid } from '../../../components';

export interface TransferMetrics {
  totalRelocations: number;
  inbound: number;
  outbound: number;
  transferredMembersCount: number;
}

interface TransferStatsOverviewProps {
  metrics: TransferMetrics;
  isLoading: boolean;
  hubName: string;
}

export const TransferStatsOverview: React.FC<TransferStatsOverviewProps> = ({
  metrics,
  isLoading,
  hubName,
}) => {
  const { t } = useTranslation(['transfers', 'common']);

  return (
    <StatsOverviewGrid isLoading={isLoading}>
      {/* 1. Total Relocations */}
      <StatsCard
        label={t('transfers:stats.totalRelocations', 'Total Relocations')}
        value={metrics.totalRelocations}
        unit={t('transfers:stats.recorded', 'Recorded')}
        icon={ArrowsLeftRight}
        footer={
          <div className="flex items-center gap-1.5 pt-1 bg-surface-container-low px-2.5 py-1.5 rounded-md text-xs font-semibold text-brand-secondary">
            <Sparkle size={14} weight="fill" />
            <span>
              {t('transfers:stats.ledgerRecord', 'Inter-Hub Ledger Record')}
            </span>
          </div>
        }
      />

      {/* 2. Inbound to Current Hub */}
      <StatsCard
        label={t('transfers:stats.inbound', {
          hub: hubName,
          defaultValue: `Inbound to ${hubName}`,
        })}
        value={metrics.inbound}
        valueClassName="text-success-text"
        unit={t('transfers:stats.received', 'Received')}
        unitClassName="text-xs font-bold text-success-text"
        icon={ArrowDownLeft}
        iconClassName="w-10 h-10 rounded-lg bg-secondary-container/40 border border-success-border flex items-center justify-center text-success-text"
        footer={
          <div className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-success-text">
            <CheckCircle size={14} weight="fill" />
            <span>
              {t('transfers:stats.arrivalsWelcomed', {
                hub: hubName,
                defaultValue: `Arrivals welcomed to ${hubName}`,
              })}
            </span>
          </div>
        }
      />

      {/* 3. Outbound from Current Hub */}
      <StatsCard
        label={t('transfers:stats.outbound', {
          hub: hubName,
          defaultValue: `Outbound from ${hubName}`,
        })}
        value={metrics.outbound}
        valueClassName="text-on-peach-container"
        unit={t('transfers:stats.relocated', 'Relocated')}
        unitClassName="text-xs font-bold text-on-peach-container"
        icon={ArrowUpRight}
        iconClassName="w-10 h-10 rounded-lg bg-warning-subtle border border-warning-border flex items-center justify-center text-on-peach-container"
        footer={
          <div className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-on-peach-container">
            <span className="w-1.5 h-1.5 rounded-full bg-on-peach-container" />
            <span>
              {t(
                'transfers:stats.transitioned',
                'Transitioned to other community hubs',
              )}
            </span>
          </div>
        }
      />

      {/* 4. Transferred Members */}
      <StatsCard
        label={t('transfers:stats.uniqueMembers', 'Unique Members')}
        value={metrics.transferredMembersCount}
        valueClassName="text-on-surface-variant"
        unit={t('transfers:stats.inRegistry', 'In Registry')}
        icon={Users}
        iconClassName="w-10 h-10 rounded-lg bg-surface-container-low border border-surface-container-highest flex items-center justify-center text-on-surface-variant"
        footer={
          <div className="flex items-center gap-1.5 pt-1 bg-surface-container-low px-2.5 py-1.5 rounded-md text-xs font-semibold text-on-surface-variant">
            <UserCheck size={14} weight="fill" />
            <span>
              {t(
                'transfers:stats.recordedMobility',
                'Members with recorded mobility',
              )}
            </span>
          </div>
        }
      />
    </StatsOverviewGrid>
  );
};
