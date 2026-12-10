import { useTranslation } from '@jrs/client-core';
import {
  CalendarCheck,
  IdentificationCard,
  ShieldCheck,
  Swap,
} from '@phosphor-icons/react';
import type React from 'react';
import {
  type SegmentedTab,
  SegmentedTabs,
} from '../../../../components/SegmentedTabs';
import { MemberDetailTab } from '../../../../constants/enums';

interface MemberDetailTabsBarProps {
  activeTab: MemberDetailTab;
  onChange: (tab: MemberDetailTab) => void;
  hasAppAccess: boolean;
}

export const MemberDetailTabsBar: React.FC<MemberDetailTabsBarProps> = ({
  activeTab,
  onChange,
  hasAppAccess,
}) => {
  const { t } = useTranslation();

  const tabs: SegmentedTab<MemberDetailTab>[] = [
    {
      id: MemberDetailTab.Identity,
      label: t('members:detail.tabIdentity'),
      icon: IdentificationCard,
      iconSize: 18,
      activeIconWeight: 'fill',
      inactiveIconWeight: 'regular',
      className: 'min-w-[140px] justify-center',
    },
    {
      id: MemberDetailTab.Transfers,
      label: t('members:detail.tabRegistry'),
      icon: Swap,
      iconSize: 18,
      activeIconWeight: 'bold',
      inactiveIconWeight: 'regular',
      className: 'min-w-[140px] justify-center',
    },
    {
      id: MemberDetailTab.Attendance,
      label: t('members:detail.tabAttendance'),
      icon: CalendarCheck,
      iconSize: 18,
      activeIconWeight: 'bold',
      inactiveIconWeight: 'regular',
      className: 'min-w-[140px] justify-center',
    },
    ...(hasAppAccess
      ? [
          {
            id: MemberDetailTab.Access,
            label: t('members:detail.tabAccess'),
            icon: ShieldCheck,
            iconSize: 18,
            activeIconWeight: 'fill' as const,
            inactiveIconWeight: 'regular' as const,
            className: 'min-w-[140px] justify-center',
          },
        ]
      : []),
  ];

  return (
    <div className="flex justify-center w-full">
      {/* 3. Detail Tabs Strip */}
      <SegmentedTabs
        tabs={tabs}
        activeId={activeTab}
        onChange={onChange}
        size="lg"
        containerClassName="w-fit p-1 rounded-sm border-surface-container-highest"
      />
    </div>
  );
};
