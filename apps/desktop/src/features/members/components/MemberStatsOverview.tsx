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
import { StatsOverviewSkeleton } from '../../../components';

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

  if (isLoading) {
    return (
      <StatsOverviewSkeleton className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 animate-pulse" />
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* 1. Total Registered */}
      <div className="bg-white p-5 rounded-lg border border-surface-container-highest shadow-xs flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-bold text-outline uppercase tracking-wider">
              {t('members:stats.totalRegistered')}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-on-surface tracking-tight">
                {totalMembers}
              </span>
              <span className="text-xs font-semibold text-outline">
                {hubName}
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-on-primary-container border border-peach-container flex items-center justify-center text-primary-container">
            <Users size={22} weight="duotone" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 pt-1 bg-surface-container-low px-2.5 py-1.5 rounded-lg text-xs font-semibold text-brand-secondary">
          <Sparkle size={14} weight="fill" />
          <span>
            {t('members:stats.joinedThisQuarter', { count: totalMembers })}
          </span>
        </div>
      </div>

      {/* 2. Youth Age Range (18–30) */}
      <div className="bg-white p-5 rounded-lg border border-surface-container-highest shadow-xs flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-bold text-outline uppercase tracking-wider">
              {t('members:stats.canonicalJrAge')}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-brand-secondary tracking-tight">
                {activeJrCount}
              </span>
              <span className="text-xs font-bold text-brand-secondary">
                ({jrPercentage}%)
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-secondary-container/40 border border-success-border flex items-center justify-center text-brand-secondary">
            <UserCheck size={22} weight="duotone" />
          </div>
        </div>
        <div className="flex items-center justify-between text-xs text-outline">
          <span className="truncate">{t('members:stats.ageBracket')}</span>
          <span className="w-2 h-2 rounded-full bg-brand-secondary shrink-0" />
        </div>
      </div>

      {/* 3. Leadership Contacts */}
      <div className="bg-white p-5 rounded-lg border border-surface-container-highest shadow-xs flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-bold text-outline uppercase tracking-wider">
              {t('members:stats.leadershipContacts')}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-primary-container tracking-tight">
                {activePcCount} / 2
              </span>
              <span className="text-xs font-semibold text-outline">
                {t('members:stats.activePcs')}
              </span>
            </div>
          </div>
          {isPcQuotaFull ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-peach-container text-on-peach-container text-[11px] font-bold border border-peach-border-strong">
              {t('members:stats.fullQuota')}
            </span>
          ) : (
            <div className="w-10 h-10 rounded-lg bg-surface-container-low border border-surface-container-highest flex items-center justify-center text-primary-container">
              <TreeStructure size={22} weight="duotone" />
            </div>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-xs text-on-surface-variant truncate">
          <CheckCircle
            size={14}
            weight="fill"
            className="text-brand-secondary shrink-0"
          />
          <span className="truncate font-medium">
            {`${activePcCount} active in ${hubName}`}
          </span>
        </div>
      </div>

      {/* 4. Portal Accounts */}
      <div className="bg-white p-5 rounded-lg border border-surface-container-highest shadow-xs flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-bold text-outline uppercase tracking-wider">
              {t('members:stats.portalAccounts')}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-on-surface tracking-tight">
                {appAccessCount}
              </span>
              <span className="text-xs font-medium text-outline">
                {t('members:stats.active')} · {offlineCount}{' '}
                {t('members:stats.offline')}
              </span>
            </div>
          </div>
          <span className="text-sm font-bold text-primary-container">
            {accessPercentage}%
          </span>
        </div>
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
      </div>
    </div>
  );
};
