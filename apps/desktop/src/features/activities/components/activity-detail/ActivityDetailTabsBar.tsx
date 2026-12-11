import { useTranslation } from '@jrs/client-core';
import {
  ClockCounterClockwise,
  HardDrives,
  Info,
  UserCheck,
  UsersThree,
} from '@phosphor-icons/react';
import type React from 'react';
import {
  type SegmentedTab,
  SegmentedTabs,
} from '../../../../components/SegmentedTabs';
import { ActivityDetailTab } from '../../../../constants/enums';

interface ActivityDetailTabsBarProps {
  activeTab: ActivityDetailTab;
  onTabChange: (tab: ActivityDetailTab) => void;
  isDayOfActivityOrLater: boolean;
  canShowReportTab: boolean;
  reportsCount: number;
  totalPresent: number;
  historyCount: number;
  canShowReservationsTab: boolean;
}

export const ActivityDetailTabsBar: React.FC<ActivityDetailTabsBarProps> = ({
  activeTab,
  onTabChange,
  isDayOfActivityOrLater,
  canShowReportTab,
  reportsCount,
  totalPresent,
  historyCount,
  canShowReservationsTab,
}) => {
  const { t } = useTranslation();

  const tabs: SegmentedTab<ActivityDetailTab>[] = [
    {
      id: ActivityDetailTab.Overview,
      label: t('activities:detail.tabs.overview', 'Overview'),
      icon: Info,
      iconSize: 15,
      activeIconWeight: 'bold',
      inactiveIconWeight: 'bold',
    },
    // Attendance tab ONLY appears on or after the day of the activity
    ...(isDayOfActivityOrLater
      ? [
          {
            id: ActivityDetailTab.Attendance,
            label: t('activities:detail.tabs.attendance', {
              count: totalPresent,
              defaultValue: `Attendance (${totalPresent})`,
            }),
            icon: UserCheck,
            iconSize: 15,
            activeIconWeight: 'bold' as const,
            inactiveIconWeight: 'bold' as const,
          },
        ]
      : []),
    ...(canShowReservationsTab
      ? [
          {
            id: ActivityDetailTab.Reservations,
            label: t('activities:detail.tabs.reservations', 'Reservations'),
            icon: UsersThree,
            iconSize: 15,
            activeIconWeight: 'bold' as const,
            inactiveIconWeight: 'bold' as const,
          },
        ]
      : []),
    // Strictly conditional Report Tab - ONLY visible if activity completed, past, and has reports
    ...(canShowReportTab
      ? [
          {
            id: ActivityDetailTab.Report,
            label: t('activities:detail.tabs.reportsCount', {
              count: reportsCount,
              defaultValue: `Activity Reports (${reportsCount})`,
            }),
            icon: HardDrives,
            iconSize: 15,
            activeIconWeight: 'bold' as const,
            inactiveIconWeight: 'bold' as const,
          },
        ]
      : []),
    ...(historyCount > 0
      ? [
          {
            id: ActivityDetailTab.History,
            label: t('activities:detail.tabs.history', {
              count: historyCount,
              defaultValue: `Audit History (${historyCount})`,
            }),
            icon: ClockCounterClockwise,
            iconSize: 15,
            activeIconWeight: 'bold' as const,
            inactiveIconWeight: 'bold' as const,
          },
        ]
      : []),
  ];

  return (
    <div className="flex justify-center w-full">
      <SegmentedTabs
        tabs={tabs}
        activeId={activeTab}
        onChange={onTabChange}
        size="lg"
        containerClassName="w-fit p-1 rounded-sm border-surface-container-highest shadow-2xs"
      />
    </div>
  );
};
