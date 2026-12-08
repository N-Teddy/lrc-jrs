import { useTranslation } from '@jrs/client-core';
import {
  CalendarCheck,
  IdentificationCard,
  ShieldCheck,
  Swap,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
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

  return (
    <>
      {/* 3. Detail Tabs Strip */}
      <div className="flex items-center justify-center gap-1.5 p-1 rounded-lg bg-surface-container-low w-fit mx-auto border border-surface-container-highest">
        <Button
          variant="custom"
          type="button"
          onClick={() => onChange(MemberDetailTab.Identity)}
          className={`flex items-center justify-center min-w-[140px] gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all cursor-pointer ${
            activeTab === MemberDetailTab.Identity
              ? 'bg-white text-primary-container shadow-xs border border-surface-container-highest'
              : 'text-outline hover:text-on-surface-variant hover:bg-surface-container border border-transparent'
          }`}
        >
          <IdentificationCard
            size={18}
            weight={activeTab === MemberDetailTab.Identity ? 'fill' : 'regular'}
          />
          <span>{t('members:detail.tabIdentity')}</span>
        </Button>

        <Button
          variant="custom"
          type="button"
          onClick={() => onChange(MemberDetailTab.Transfers)}
          className={`flex items-center justify-center min-w-[140px] gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all cursor-pointer ${
            activeTab === MemberDetailTab.Transfers
              ? 'bg-white text-primary-container shadow-xs border border-surface-container-highest'
              : 'text-outline hover:text-on-surface-variant hover:bg-surface-container border border-transparent'
          }`}
        >
          <Swap
            size={18}
            weight={
              activeTab === MemberDetailTab.Transfers ? 'bold' : 'regular'
            }
          />
          <span>{t('members:detail.tabRegistry')}</span>
        </Button>

        <Button
          variant="custom"
          type="button"
          onClick={() => onChange(MemberDetailTab.Attendance)}
          className={`flex items-center justify-center min-w-[140px] gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all cursor-pointer ${
            activeTab === MemberDetailTab.Attendance
              ? 'bg-white text-primary-container shadow-xs border border-surface-container-highest'
              : 'text-outline hover:text-on-surface-variant hover:bg-surface-container border border-transparent'
          }`}
        >
          <CalendarCheck
            size={18}
            weight={
              activeTab === MemberDetailTab.Attendance ? 'bold' : 'regular'
            }
          />
          <span>{t('members:detail.tabAttendance')}</span>
        </Button>

        {hasAppAccess && (
          <Button
            variant="custom"
            type="button"
            onClick={() => onChange(MemberDetailTab.Access)}
            className={`flex items-center justify-center min-w-[140px] gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all cursor-pointer ${
              activeTab === MemberDetailTab.Access
                ? 'bg-white text-primary-container shadow-xs border border-surface-container-highest'
                : 'text-outline hover:text-on-surface-variant hover:bg-surface-container border border-transparent'
            }`}
          >
            <ShieldCheck
              size={18}
              weight={activeTab === MemberDetailTab.Access ? 'fill' : 'regular'}
            />
            <span>{t('members:detail.tabAccess')}</span>
          </Button>
        )}
      </div>
    </>
  );
};
