import { useTranslation } from '@jrs/client-core';
import { UserCheck, Users } from '@phosphor-icons/react';
import type React from 'react';
import { SegmentedTabs } from '../../../../components/SegmentedTabs';
import type { useAttendanceRoster } from '../../hooks/use-attendance-roster';

type RosterState = ReturnType<typeof useAttendanceRoster>;

interface RosterTabsBarProps {
  roster: RosterState;
}

export const RosterTabsBar: React.FC<RosterTabsBarProps> = ({ roster }) => {
  const { t } = useTranslation(['attendance', 'towns', 'common']);
  const { activeTab, setActiveTab, filteredMembers, displayedGuests } = roster;

  return (
    <div className="flex justify-center">
      <SegmentedTabs
        tabs={[
          {
            id: 'members',
            label: t('attendance:tabs.members'),
            icon: Users,
            activeIconWeight: 'bold',
            inactiveIconWeight: 'regular',
            badge: {
              content: filteredMembers.length,
              baseClassName: 'px-2 py-0.5 rounded-full text-[10px] font-bold',
              activeClassName: 'bg-on-primary-container text-primary-container',
              inactiveClassName:
                'bg-surface-container-highest text-on-surface-variant',
            },
          },
          {
            id: 'guests',
            label: t('attendance:tabs.guests'),
            icon: UserCheck,
            activeIconWeight: 'bold',
            inactiveIconWeight: 'regular',
            badge: {
              content: displayedGuests.length,
              baseClassName: 'px-2 py-0.5 rounded-full text-[10px] font-bold',
              activeClassName: 'bg-on-primary-container text-primary-container',
              inactiveClassName:
                'bg-surface-container-highest text-on-surface-variant',
            },
          },
        ]}
        activeId={activeTab}
        onChange={setActiveTab}
        size="lg"
        containerClassName="inline-flex items-center border-surface-container-highest p-1.5 rounded-xl shadow-xs"
        inactiveClassName="text-on-surface-variant hover:text-on-surface hover:bg-white/50 border border-transparent"
      />
    </div>
  );
};
