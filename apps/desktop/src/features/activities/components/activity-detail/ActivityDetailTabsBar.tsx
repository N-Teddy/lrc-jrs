import { useTranslation } from '@jrs/client-core';
import {
  ClockCounterClockwise,
  HardDrives,
  Info,
  UserCheck,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
import { ActivityDetailTab } from '../../../../constants/enums';

interface ActivityDetailTabsBarProps {
  activeTab: ActivityDetailTab;
  onTabChange: (tab: ActivityDetailTab) => void;
  isDayOfActivityOrLater: boolean;
  canShowReportTab: boolean;
  reportsCount: number;
  totalPresent: number;
  historyCount: number;
}

export const ActivityDetailTabsBar: React.FC<ActivityDetailTabsBarProps> = ({
  activeTab,
  onTabChange,
  isDayOfActivityOrLater,
  canShowReportTab,
  reportsCount,
  totalPresent,
  historyCount,
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex justify-center w-full">
      <div className="inline-flex p-1 rounded-lg bg-surface-container-low border border-surface-container-highest shadow-2xs gap-1">
        <Button
          variant="custom"
          type="button"
          onClick={() => onTabChange(ActivityDetailTab.Overview)}
          className={`px-4 py-2 rounded-md text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === ActivityDetailTab.Overview
              ? 'bg-white text-on-surface shadow-2xs border border-surface-container-highest/60'
              : 'text-outline hover:text-on-surface'
          }`}
        >
          <Info size={15} weight="bold" />
          <span>{t('activities:detail.tabs.overview', 'Overview')}</span>
        </Button>

        {/* Attendance tab ONLY appears on or after the day of the activity */}
        {isDayOfActivityOrLater && (
          <Button
            variant="custom"
            type="button"
            onClick={() => onTabChange(ActivityDetailTab.Attendance)}
            className={`px-4 py-2 rounded-md text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === ActivityDetailTab.Attendance
                ? 'bg-white text-on-surface shadow-2xs border border-surface-container-highest/60'
                : 'text-outline hover:text-on-surface'
            }`}
          >
            <UserCheck size={15} weight="bold" />
            <span>
              {t('activities:detail.tabs.attendance', {
                count: totalPresent,
                defaultValue: `Attendance (${totalPresent})`,
              })}
            </span>
          </Button>
        )}

        {/* Strictly conditional Report Tab - ONLY visible if activity completed, past, and has reports */}
        {canShowReportTab && (
          <Button
            variant="custom"
            type="button"
            onClick={() => onTabChange(ActivityDetailTab.Report)}
            className={`px-4 py-2 rounded-md text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === ActivityDetailTab.Report
                ? 'bg-white text-on-surface shadow-2xs border border-surface-container-highest/60'
                : 'text-outline hover:text-on-surface'
            }`}
          >
            <HardDrives size={15} weight="bold" />
            <span>
              {t('activities:detail.tabs.reportsCount', {
                count: reportsCount,
                defaultValue: `Activity Reports (${reportsCount})`,
              })}
            </span>
          </Button>
        )}

        {historyCount > 0 && (
          <Button
            variant="custom"
            type="button"
            onClick={() => onTabChange(ActivityDetailTab.History)}
            className={`px-4 py-2 rounded-md text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === ActivityDetailTab.History
                ? 'bg-white text-on-surface shadow-2xs border border-surface-container-highest/60'
                : 'text-outline hover:text-on-surface'
            }`}
          >
            <ClockCounterClockwise size={15} weight="bold" />
            <span>
              {t('activities:detail.tabs.history', {
                count: historyCount,
                defaultValue: `Audit History (${historyCount})`,
              })}
            </span>
          </Button>
        )}
      </div>
    </div>
  );
};
