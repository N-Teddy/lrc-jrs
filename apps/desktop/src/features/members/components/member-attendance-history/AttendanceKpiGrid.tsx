import { useTranslation } from '@jrs/client-core';
import type { IMemberAttendanceHistoryResponse } from '@jrs/shared';
import {
  CalendarCheck,
  CheckCircle,
  Fire,
  GlobeHemisphereWest,
  XCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import {
  StatsCard,
  StatsNote,
  StatsOverviewGrid,
} from '../../../../components';
import { Button } from '../../../../components/Button';
import type { getEngagementConfig } from './attendance-history.utils';

interface AttendanceKpiGridProps {
  history: IMemberAttendanceHistoryResponse;
  engagement: ReturnType<typeof getEngagementConfig> | null;
  selectedHubFilter: string | null;
  onHubFilterChange: (townId: string | null) => void;
}

export const AttendanceKpiGrid: React.FC<AttendanceKpiGridProps> = ({
  history,
  engagement,
  selectedHubFilter,
  onHubFilterChange,
}) => {
  const { t } = useTranslation();
  const { consecutiveAttended, consecutiveMissed } = history;

  return (
    <StatsOverviewGrid>
      <StatsCard
        label={t('attendance:hubRate')}
        value={`${history.hubAttendanceRate}%`}
        unit={`(${t('attendance:heldRatio', {
          attended: history.totalAttended,
          total: history.hubActivitiesCount || history.totalAttended,
        })})`}
        icon={CalendarCheck}
        footer={
          engagement && (
            <span
              className={`w-fit px-2 py-0.5 rounded-sm text-[11px] font-bold border ${engagement.badgeBg} ${engagement.badgeText} ${engagement.borderColor}`}
            >
              {engagement.label}
            </span>
          )
        }
      />
      <StatsCard
        label={t('attendance:turnout')}
        value={history.totalAttended}
        valueClassName="text-brand-secondary"
        unit={t('attendance:gatheringsPresent')}
        icon={CheckCircle}
        iconTone="success"
        footer={
          <StatsNote icon={XCircle} className="text-error">
            {t('attendance:absentCount', { count: history.totalAbsent })}
          </StatsNote>
        }
      />
      <StatsCard
        label={t('attendance:currentStreak')}
        value={consecutiveAttended || consecutiveMissed || '—'}
        valueClassName={
          consecutiveAttended
            ? 'text-primary-container'
            : consecutiveMissed
              ? 'text-error'
              : 'text-outline'
        }
        unit={
          consecutiveAttended
            ? t('attendance:streakAttended')
            : consecutiveMissed
              ? t('attendance:streakMissed')
              : t('attendance:noStreak')
        }
        icon={Fire}
        footer={
          <StatsNote>
            {t('attendance:recentTurnout')} {history.recentTurnoutRatio}
          </StatsNote>
        }
      />
      <StatsCard
        label={t('attendance:crossHubMobility')}
        value={history.externalVisitsCount}
        unit={t('attendance:externalVisits')}
        icon={GlobeHemisphereWest}
        iconTone="neutral"
        footer={
          history.visitedHubs?.length ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {history.visitedHubs.map((hub) => {
                const isSelected = selectedHubFilter === hub.townId;
                return (
                  <Button
                    variant="custom"
                    key={hub.townId}
                    type="button"
                    onClick={() =>
                      onHubFilterChange(isSelected ? null : hub.townId)
                    }
                    title={t('attendance:filterByHub', { town: hub.townName })}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[10px] font-mono font-bold transition-colors cursor-pointer border ${
                      isSelected
                        ? 'bg-primary-container text-white border-primary-container'
                        : 'bg-surface-container-low text-on-surface-variant border-surface-container-highest hover:bg-surface-container'
                    }`}
                  >
                    <span>{hub.townCode}</span>
                    <span className="opacity-75">({hub.visitCount})</span>
                  </Button>
                );
              })}
            </div>
          ) : (
            <StatsNote>{t('attendance:homeHubOnly')}</StatsNote>
          )
        }
      />
    </StatsOverviewGrid>
  );
};
