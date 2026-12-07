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
import { StatsOverviewSkeleton } from '../../../components';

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

  if (isLoading) {
    return (
      <StatsOverviewSkeleton className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 animate-pulse" />
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* 1. Total Relocations */}
      <div className="bg-white p-5 rounded-lg border border-surface-container-highest shadow-xs flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-bold text-outline uppercase tracking-wider">
              {t('transfers:stats.totalRelocations', 'Total Relocations')}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-on-surface tracking-tight">
                {metrics.totalRelocations}
              </span>
              <span className="text-xs font-semibold text-outline">
                {t('transfers:stats.recorded', 'Recorded')}
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-on-primary-container border border-peach-container flex items-center justify-center text-primary-container">
            <ArrowsLeftRight size={22} weight="duotone" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 pt-1 bg-surface-container-low px-2.5 py-1.5 rounded-md text-xs font-semibold text-brand-secondary">
          <Sparkle size={14} weight="fill" />
          <span>
            {t('transfers:stats.ledgerRecord', 'Inter-Hub Ledger Record')}
          </span>
        </div>
      </div>

      {/* 2. Inbound to Current Hub */}
      <div className="bg-white p-5 rounded-lg border border-surface-container-highest shadow-xs flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-bold text-outline uppercase tracking-wider">
              {t('transfers:stats.inbound', {
                hub: hubName,
                defaultValue: `Inbound to ${hubName}`,
              })}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-success-text tracking-tight">
                {metrics.inbound}
              </span>
              <span className="text-xs font-bold text-success-text">
                {t('transfers:stats.received', 'Received')}
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-secondary-container/40 border border-success-border flex items-center justify-center text-success-text">
            <ArrowDownLeft size={22} weight="duotone" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-success-text">
          <CheckCircle size={14} weight="fill" />
          <span>
            {t('transfers:stats.arrivalsWelcomed', {
              hub: hubName,
              defaultValue: `Arrivals welcomed to ${hubName}`,
            })}
          </span>
        </div>
      </div>

      {/* 3. Outbound from Current Hub */}
      <div className="bg-white p-5 rounded-lg border border-surface-container-highest shadow-xs flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-bold text-outline uppercase tracking-wider">
              {t('transfers:stats.outbound', {
                hub: hubName,
                defaultValue: `Outbound from ${hubName}`,
              })}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-on-peach-container tracking-tight">
                {metrics.outbound}
              </span>
              <span className="text-xs font-bold text-on-peach-container">
                {t('transfers:stats.relocated', 'Relocated')}
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-warning-subtle border border-warning-border flex items-center justify-center text-on-peach-container">
            <ArrowUpRight size={22} weight="duotone" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-on-peach-container">
          <span className="w-1.5 h-1.5 rounded-full bg-on-peach-container" />
          <span>
            {t(
              'transfers:stats.transitioned',
              'Transitioned to other community hubs',
            )}
          </span>
        </div>
      </div>

      {/* 4. Transferred Members */}
      <div className="bg-white p-5 rounded-lg border border-surface-container-highest shadow-xs flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-bold text-outline uppercase tracking-wider">
              {t('transfers:stats.uniqueMembers', 'Unique Members')}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-on-surface-variant tracking-tight">
                {metrics.transferredMembersCount}
              </span>
              <span className="text-xs font-semibold text-outline">
                {t('transfers:stats.inRegistry', 'In Registry')}
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-surface-container-low border border-surface-container-highest flex items-center justify-center text-on-surface-variant">
            <Users size={22} weight="duotone" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 pt-1 bg-surface-container-low px-2.5 py-1.5 rounded-md text-xs font-semibold text-on-surface-variant">
          <UserCheck size={14} weight="fill" />
          <span>
            {t(
              'transfers:stats.recordedMobility',
              'Members with recorded mobility',
            )}
          </span>
        </div>
      </div>
    </div>
  );
};
