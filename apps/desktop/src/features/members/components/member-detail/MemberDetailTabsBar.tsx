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

  const tabs: (SegmentedTab<MemberDetailTab> | false)[] = [
    {
      id: MemberDetailTab.Identity,
      label: t('members:detail.tabIdentity'),
      icon: IdentificationCard,
    },
    {
      id: MemberDetailTab.Transfers,
      label: t('members:detail.tabRegistry'),
      icon: Swap,
    },
    {
      id: MemberDetailTab.Attendance,
      label: t('members:detail.tabAttendance'),
      icon: CalendarCheck,
    },
    hasAppAccess && {
      id: MemberDetailTab.Access,
      label: t('members:detail.tabAccess'),
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="flex justify-center w-full">
      {/* 3. Detail Tabs Strip */}
      <SegmentedTabs
        tabs={tabs}
        activeId={activeTab}
        onChange={onChange}
        size="lg"
      />
    </div>
  );
};
