import { useTranslation } from '@jrs/client-core';
import type { IMemberStats } from '@jrs/shared';
import {
  CheckCircle,
  Sparkle,
  TreeStructure,
  UserCheck,
  Users,
} from '@phosphor-icons/react';
import type React from 'react';
import { StatsCard, StatsOverviewGrid } from '../../../components';

interface MemberStatsOverviewProps {
  stats: IMemberStats | undefined;
  isLoading: boolean;
  hubName: string;
}

export const MemberStatsOverview: React.FC<MemberStatsOverviewProps> = ({
  stats,
  isLoading,
  hubName,
}) => {
  const { t } = useTranslation();

  const totalMembers = stats?.totalMembers ?? 0;
  const activeJrCount = stats?.activeJrCount ?? 0;
  const activePcCount = stats?.activePcCount ?? 0;
  const appAccessCount = stats?.appAccessCount ?? 0;
  const offlineCount = Math.max(0, totalMembers - appAccessCount);

  const jrPercentage =
    totalMembers > 0 ? Math.round((activeJrCount / totalMembers) * 100) : 0;
  const accessPercentage =
    totalMembers > 0 ? Math.round((appAccessCount / totalMembers) * 100) : 0;
  const isPcQuotaFull = activePcCount >= 2;

  return (
    <StatsOverviewGrid isLoading={isLoading}>
      {/* 1. Total Registered */}
      <StatsCard
        label={t('members:stats.totalRegistered')}
        value={totalMembers}
        unit={hubName}
        icon={Users}
        footer={
          <div className="flex items-center gap-1.5 pt-1 bg-surface-container-low px-2.5 py-1.5 rounded-lg text-xs font-semibold text-brand-secondary">
            <Sparkle size={14} weight="fill" />
            <span>
              {t('members:stats.joinedThisQuarter', {
                count: stats?.joinedThisQuarter ?? 0,
              })}
            </span>
          </div>
        }
      />

      {/* 2. Youth Age Range (18–30) */}
      <StatsCard
        label={t('members:stats.canonicalJrAge')}
        value={activeJrCount}
        valueClassName="text-brand-secondary"
        unit={`(${jrPercentage}%)`}
        unitClassName="text-xs font-bold text-brand-secondary"
        icon={UserCheck}
        iconClassName="w-10 h-10 rounded-lg bg-secondary-container/40 border border-success-border flex items-center justify-center text-brand-secondary"
        footer={
          <div className="flex items-center justify-between text-xs text-outline">
            <span className="truncate">{t('members:stats.ageBracket')}</span>
            <span className="w-2 h-2 rounded-full bg-brand-secondary shrink-0" />
          </div>
        }
      />

      {/* 3. Leadership Contacts */}
      <StatsCard
        label={t('members:stats.leadershipContacts')}
        value={`${activePcCount} / 2`}
        valueClassName="text-primary-container"
        unit={t('members:stats.activePcs')}
        icon={TreeStructure}
        iconClassName="w-10 h-10 rounded-lg bg-surface-container-low border border-surface-container-highest flex items-center justify-center text-primary-container"
        topRight={
          isPcQuotaFull ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-peach-container text-on-peach-container text-[11px] font-bold border border-peach-border-strong">
              {t('members:stats.fullQuota')}
            </span>
          ) : undefined
        }
        footer={
          <div className="flex items-center gap-1.5 text-xs text-on-surface-variant truncate">
            <CheckCircle
              size={14}
              weight="fill"
              className="text-brand-secondary shrink-0"
            />
            <span className="truncate font-medium">
              {t('members:stats.activeInHub', {
                count: activePcCount,
                hub: hubName,
              })}
            </span>
          </div>
        }
      />

      {/* 4. Portal Accounts */}
      <StatsCard
        label={t('members:stats.portalAccounts')}
        value={appAccessCount}
        unit={`${t('members:stats.active')} · ${offlineCount} ${t('members:stats.offline')}`}
        unitClassName="text-xs font-medium text-outline"
        topRight={
          <span className="text-sm font-bold text-primary-container">
            {accessPercentage}%
          </span>
        }
        footer={
          <div className="w-full bg-surface-container rounded-full h-2 overflow-hidden flex">
            <div
              className="bg-primary-container h-full transition-all duration-500"
              style={{ width: `${accessPercentage}%` }}
            />
            <div
              className="bg-outline-variant h-full transition-all duration-500"
              style={{ width: `${100 - accessPercentage}%` }}
            />
          </div>
        }
      />
    </StatsOverviewGrid>
  );
};
