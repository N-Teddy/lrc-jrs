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
import { StatsCard, StatsNote, StatsOverviewGrid } from '../../../components';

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
      <StatsCard
        label={t('transfers:stats.totalRelocations')}
        value={metrics.totalRelocations}
        unit={t('transfers:stats.recorded')}
        icon={ArrowsLeftRight}
        footer={
          <StatsNote icon={Sparkle} className="text-brand-secondary">
            {t('transfers:stats.ledgerRecord')}
          </StatsNote>
        }
      />

      <StatsCard
        label={t('transfers:stats.inbound', { hub: hubName })}
        value={metrics.inbound}
        valueClassName="text-success-text"
        unit={t('transfers:stats.received')}
        unitClassName="font-bold text-success-text"
        icon={ArrowDownLeft}
        iconTone="success"
        footer={
          <StatsNote icon={CheckCircle} className="text-success-text">
            {t('transfers:stats.arrivalsWelcomed', { hub: hubName })}
          </StatsNote>
        }
      />

      <StatsCard
        label={t('transfers:stats.outbound', { hub: hubName })}
        value={metrics.outbound}
        valueClassName="text-on-peach-container"
        unit={t('transfers:stats.relocated')}
        unitClassName="font-bold text-on-peach-container"
        icon={ArrowUpRight}
        iconTone="warning"
        footer={
          <StatsNote className="text-on-peach-container">
            {t('transfers:stats.transitioned')}
          </StatsNote>
        }
      />

      <StatsCard
        label={t('transfers:stats.uniqueMembers')}
        value={metrics.transferredMembersCount}
        valueClassName="text-on-surface-variant"
        unit={t('transfers:stats.inRegistry')}
        icon={Users}
        iconTone="neutral"
        footer={
          <StatsNote icon={UserCheck}>
            {t('transfers:stats.recordedMobility')}
          </StatsNote>
        }
      />
    </StatsOverviewGrid>
  );
};
