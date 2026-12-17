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
import {
  ShareBar,
  StatsCard,
  StatsNote,
  StatsOverviewGrid,
} from '../../../components';

interface MemberStatsOverviewProps {
  stats: IMemberStats | undefined;
  isLoading: boolean;
  /** The last load failed. Known figures stay; unknown ones show "—". */
  isError?: boolean;
  onRetry?: () => void;
  hubName: string;
}

const UNKNOWN = '—';

export const MemberStatsOverview: React.FC<MemberStatsOverviewProps> = ({
  stats,
  isLoading,
  isError = false,
  onRetry,
  hubName,
}) => {
  const { t } = useTranslation();
  // Without figures, a failed load must not read as "0 members".
  const isUnknown = !stats && isError;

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
    <StatsOverviewGrid
      isLoading={isLoading}
      onRetry={isError && onRetry ? onRetry : undefined}
    >
      <StatsCard
        label={t('members:stats.totalRegistered')}
        value={isUnknown ? UNKNOWN : totalMembers}
        unit={hubName}
        icon={Users}
        footer={
          isUnknown ? undefined : (
            <StatsNote icon={Sparkle} className="text-brand-secondary">
              {t('members:stats.joinedThisQuarter', {
                count: stats?.joinedThisQuarter ?? 0,
              })}
            </StatsNote>
          )
        }
      />

      <StatsCard
        label={t('members:stats.canonicalJrAge')}
        value={isUnknown ? UNKNOWN : activeJrCount}
        valueClassName="text-brand-secondary"
        unit={isUnknown ? undefined : `(${jrPercentage}%)`}
        unitClassName="font-bold text-brand-secondary"
        icon={UserCheck}
        iconTone="success"
        footer={<StatsNote>{t('members:stats.ageBracket')}</StatsNote>}
      />

      <StatsCard
        label={t('members:stats.leadershipContacts')}
        value={isUnknown ? UNKNOWN : `${activePcCount} / 2`}
        valueClassName="text-primary-container"
        unit={t('members:stats.activePcs')}
        icon={TreeStructure}
        iconTone="neutral"
        topRight={
          isPcQuotaFull ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-peach-container text-on-peach-container text-[11px] font-bold border border-peach-border-strong">
              {t('members:stats.fullQuota')}
            </span>
          ) : undefined
        }
        footer={
          isUnknown ? undefined : (
            <StatsNote icon={CheckCircle}>
              {t('members:stats.activeInHub', {
                count: activePcCount,
                hub: hubName,
              })}
            </StatsNote>
          )
        }
      />

      <StatsCard
        label={t('members:stats.portalAccounts')}
        value={isUnknown ? UNKNOWN : appAccessCount}
        unit={
          isUnknown
            ? undefined
            : `${t('members:stats.active')} · ${offlineCount} ${t('members:stats.offline')}`
        }
        unitClassName="font-medium text-outline"
        topRight={
          isUnknown ? undefined : (
            <span className="text-sm font-bold text-primary-container">
              {accessPercentage}%
            </span>
          )
        }
        footer={isUnknown ? undefined : <ShareBar percent={accessPercentage} />}
      />
    </StatsOverviewGrid>
  );
};
