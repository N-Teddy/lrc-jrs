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
  const { t } = useTranslation('members');

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Card 1: Hub Attendance Rate & Engagement */}
      <div className="bg-white rounded-xl border border-surface-container-highest p-5 shadow-xs flex flex-col justify-between gap-3 relative overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
            {t('attendance:hubRate', 'Hub Attendance Rate')}
          </span>
          <span className="p-1.5 rounded-md bg-surface-container-low text-primary-container">
            <CalendarCheck size={16} weight="bold" />
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-extrabold text-on-surface tracking-tight">
            {history.hubAttendanceRate}%
          </span>
          <span className="text-xs text-outline">
            (
            {t('attendance:heldRatio', {
              attended: history.totalAttended,
              total: history.hubActivitiesCount || history.totalAttended,
              defaultValue: '{{attended}} / {{total}} held',
            })}
            )
          </span>
        </div>

        {engagement && (
          <div className="flex items-center gap-1.5">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-bold border ${engagement.badgeBg} ${engagement.badgeText} ${engagement.borderColor}`}
            >
              {engagement.label}
            </span>
          </div>
        )}
      </div>

      {/* Card 2: Attendance Breakdown */}
      <div className="bg-white rounded-xl border border-surface-container-highest p-5 shadow-xs flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
            {t('attendance:turnout', 'Gatherings Turnout')}
          </span>
          <span className="p-1.5 rounded-md bg-surface-container-low text-brand-secondary">
            <CheckCircle size={16} weight="bold" />
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-extrabold text-brand-secondary tracking-tight">
            {history.totalAttended}
          </span>
          <span className="text-xs text-outline">
            {t('attendance:gatheringsPresent', 'Gatherings Present')}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-medium">
          <span className="inline-flex items-center gap-1 text-error bg-error-container/60 px-1.5 py-0.5 rounded-sm">
            <XCircle size={12} weight="bold" />
            <span>
              {t('attendance:absentCount', {
                count: history.totalAbsent,
                defaultValue: '{{count}} Absent',
              })}
            </span>
          </span>
        </div>
      </div>

      {/* Card 3: Momentum & Consecutive Streak */}
      <div className="bg-white rounded-xl border border-surface-container-highest p-5 shadow-xs flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
            {t('attendance:currentStreak', 'Current Streak')}
          </span>
          <span className="p-1.5 rounded-md bg-surface-container-low text-primary-container">
            <Fire size={16} weight="fill" />
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          {history.consecutiveAttended > 0 ? (
            <>
              <span className="text-3xl font-extrabold text-primary-container tracking-tight">
                {history.consecutiveAttended}
              </span>
              <span className="text-xs text-on-surface-variant font-medium">
                {t('attendance:streakAttended', 'Gatherings in a row 🔥')}
              </span>
            </>
          ) : history.consecutiveMissed > 0 ? (
            <>
              <span className="text-3xl font-extrabold text-error tracking-tight">
                {history.consecutiveMissed}
              </span>
              <span className="text-xs text-error font-medium">
                {t('attendance:streakMissed', 'Missed in a row ⚠️')}
              </span>
            </>
          ) : (
            <span className="text-lg font-bold text-outline">
              {t('attendance:noStreak', 'No streak')}
            </span>
          )}
        </div>

        <div className="text-[11px] text-outline">
          {t('attendance:recentTurnout', 'Recent 5 turnout:')}{' '}
          <span className="font-mono font-bold text-on-surface">
            {history.recentTurnoutRatio}
          </span>
        </div>
      </div>

      {/* Card 4: Cross-Hub Mobility */}
      <div className="bg-white rounded-xl border border-surface-container-highest p-5 shadow-xs flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
            {t('attendance:crossHubMobility', 'Cross-Hub Mobility')}
          </span>
          <span className="p-1.5 rounded-md bg-surface-container-low text-primary-container">
            <GlobeHemisphereWest size={16} weight="bold" />
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-extrabold text-on-surface tracking-tight">
            {history.externalVisitsCount}
          </span>
          <span className="text-xs text-outline">
            {t('attendance:externalVisits', 'External Visits')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 min-h-[22px]">
          {history.visitedHubs && history.visitedHubs.length > 0 ? (
            history.visitedHubs.map((hub) => {
              const isSelected = selectedHubFilter === hub.townId;
              return (
                <Button
                  variant="custom"
                  key={hub.townId}
                  type="button"
                  onClick={() =>
                    onHubFilterChange(isSelected ? null : hub.townId)
                  }
                  title={t('attendance:filterByHub', {
                    town: hub.townName,
                    defaultValue: 'Click to filter by {{town}}',
                  })}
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
            })
          ) : (
            <span className="text-[11px] text-outline">
              {t('attendance:homeHubOnly', 'Home hub gatherings only')}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
