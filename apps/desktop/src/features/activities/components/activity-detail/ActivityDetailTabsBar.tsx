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

  const tabs: (SegmentedTab<ActivityDetailTab> | false)[] = [
    {
      id: ActivityDetailTab.Overview,
      label: t('activities:detail.tabs.overview'),
      icon: Info,
    },
    // Attendance tab ONLY appears on or after the day of the activity
    isDayOfActivityOrLater && {
      id: ActivityDetailTab.Attendance,
      label: t('activities:detail.tabs.attendance', {
        count: totalPresent,
      }),
      icon: UserCheck,
    },
    canShowReservationsTab && {
      id: ActivityDetailTab.Reservations,
      label: t('activities:detail.tabs.reservations'),
      icon: UsersThree,
    },
    // Strictly conditional Report Tab - ONLY visible if activity completed, past, and has reports
    canShowReportTab && {
      id: ActivityDetailTab.Report,
      label: t('activities:detail.tabs.reportsCount', {
        count: reportsCount,
      }),
      icon: HardDrives,
    },
    historyCount > 0 && {
      id: ActivityDetailTab.History,
      label: t('activities:detail.tabs.history', { count: historyCount }),
      icon: ClockCounterClockwise,
    },
  ];

  return (
    <div className="flex justify-center w-full">
      <SegmentedTabs
        tabs={tabs}
        activeId={activeTab}
        onChange={onTabChange}
        size="lg"
      />
    </div>
  );
};
