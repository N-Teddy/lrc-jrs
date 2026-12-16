import { useTranslation } from '@jrs/client-core';
import { AUTH_LIFETIMES, type IMemberStats } from '@jrs/shared';
import {
  CheckCircle,
  ClockCountdown,
  Prohibit,
  ShieldCheck,
} from '@phosphor-icons/react';
import type React from 'react';

interface AccessStatsOverviewProps {
  stats?: IMemberStats;
  totalMembersCount: number;
  activeAccountsCount: number;
  pendingSetupCount: number;
  suspendedCount: number;
  isLoading: boolean;
}

export const AccessStatsOverview: React.FC<AccessStatsOverviewProps> = ({
  stats,
  totalMembersCount,
  activeAccountsCount,
  pendingSetupCount,
  suspendedCount,
  isLoading,
}) => {
  const { t } = useTranslation(['access', 'common']);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-xl bg-white border border-surface-container-highest p-5 flex flex-col justify-between"
          >
            <div className="h-4 w-28 bg-surface-container rounded" />
            <div className="h-7 w-16 bg-surface-container rounded" />
          </div>
        ))}
      </div>
    );
  }

  const portalAccountsTotal =
    stats?.appAccessCount ??
    activeAccountsCount + pendingSetupCount + suspendedCount;
  const total = stats?.totalMembers ?? totalMembersCount;
  const onboardedPercent =
    total > 0 ? Math.round((portalAccountsTotal / total) * 100) : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Total Portal Accounts */}
      <div className="bg-white rounded-lg border border-surface-container-highest p-5 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-outline uppercase tracking-wider">
            {t('access:stats.totalPortal')}
          </span>
          <div className="w-9 h-9 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center">
            <ShieldCheck size={20} weight="duotone" />
          </div>
        </div>
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-on-surface">
              {portalAccountsTotal}
            </span>
            <span className="text-xs font-bold text-outline">
              / {total} {t('access:stats.totalMembers')}
            </span>
          </div>
          <div className="mt-2 w-full bg-surface-container-low rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-primary-container h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, onboardedPercent)}%` }}
            />
          </div>
        </div>
      </div>

      {/* 2. Active & Verified */}
      <div className="bg-white rounded-lg border border-surface-container-highest p-5 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-outline uppercase tracking-wider">
            {t('access:stats.activeVerified')}
          </span>
          <div className="w-9 h-9 rounded-lg bg-secondary-container border border-success-border text-success-text flex items-center justify-center">
            <CheckCircle size={20} weight="fill" />
          </div>
        </div>
        <div>
          <div className="text-2xl font-black text-success-text">
            {activeAccountsCount}
          </div>
          <p className="text-[11px] text-on-surface-variant mt-0.5">
            {t('access:stats.permanentPassword')}
          </p>
        </div>
      </div>

      {/* 3. Awaiting Setup / Temporary Credentials */}
      <div className="bg-white rounded-lg border border-surface-container-highest p-5 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-outline uppercase tracking-wider">
            {t('access:stats.pendingSetup')}
          </span>
          <div className="w-9 h-9 rounded-lg bg-warning-subtle border border-warning-border text-[#b78103] flex items-center justify-center">
            <ClockCountdown size={20} weight="duotone" />
          </div>
        </div>
        <div>
          <div className="text-2xl font-black text-[#b78103]">
            {pendingSetupCount}
          </div>
          <p className="text-[11px] text-[#8d6e19] mt-0.5 font-medium">
            {t('access:stats.tempPasswordActive', {
              hours: AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
            })}
          </p>
        </div>
      </div>

      {/* 4. Suspended / Revoked Access */}
      <div className="bg-white rounded-lg border border-surface-container-highest p-5 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-outline uppercase tracking-wider">
            {t('access:stats.suspended')}
          </span>
          <div className="w-9 h-9 rounded-lg bg-error-container border border-peach-border text-error flex items-center justify-center">
            <Prohibit size={20} weight="bold" />
          </div>
        </div>
        <div>
          <div className="text-2xl font-black text-error">{suspendedCount}</div>
          <p className="text-[11px] text-error/80 mt-0.5 font-medium">
            {t('access:stats.securityFreeze')}
          </p>
        </div>
      </div>
    </div>
  );
};
