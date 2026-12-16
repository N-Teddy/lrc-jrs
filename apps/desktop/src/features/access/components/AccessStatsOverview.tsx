import { useTranslation } from '@jrs/client-core';
import { AUTH_LIFETIMES, type IMemberStats } from '@jrs/shared';
import {
  CheckCircle,
  ClockCountdown,
  Prohibit,
  ShieldCheck,
} from '@phosphor-icons/react';
import type React from 'react';
import {
  ShareBar,
  StatsCard,
  StatsNote,
  StatsOverviewGrid,
} from '../../../components';

interface AccessStatsOverviewProps {
  stats?: IMemberStats;
  isLoading: boolean;
}

export const AccessStatsOverview: React.FC<AccessStatsOverviewProps> = ({
  stats,
  isLoading,
}) => {
  const { t } = useTranslation();
  const members = stats?.totalMembers ?? 0;
  const accounts = stats?.appAccessCount ?? 0;

  return (
    <StatsOverviewGrid isLoading={isLoading}>
      <StatsCard
        label={t('access:stats.totalPortal')}
        value={accounts}
        unit={`/ ${members} ${t('access:stats.totalMembers')}`}
        icon={ShieldCheck}
        footer={<ShareBar percent={members ? (accounts / members) * 100 : 0} />}
      />
      <StatsCard
        label={t('access:stats.activeVerified')}
        value={stats?.activeAccountCount ?? 0}
        valueClassName="text-success-text"
        icon={CheckCircle}
        iconTone="success"
        footer={<StatsNote>{t('access:stats.permanentPassword')}</StatsNote>}
      />
      <StatsCard
        label={t('access:stats.pendingSetup')}
        value={stats?.pendingSetupCount ?? 0}
        valueClassName="text-on-peach-container"
        icon={ClockCountdown}
        iconTone="warning"
        footer={
          <StatsNote>
            {t('access:stats.tempPasswordActive', {
              hours: AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
            })}
          </StatsNote>
        }
      />
      <StatsCard
        label={t('access:stats.suspended')}
        value={stats?.suspendedAccountCount ?? 0}
        valueClassName="text-error"
        icon={Prohibit}
        iconTone="error"
        footer={<StatsNote>{t('access:stats.securityFreeze')}</StatsNote>}
      />
    </StatsOverviewGrid>
  );
};
