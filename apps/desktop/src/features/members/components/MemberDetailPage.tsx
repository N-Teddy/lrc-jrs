import {
  useAuth,
  useMemberDetailQuery,
  useTownContext,
  useTownsQuery,
  useTranslation,
} from '@jrs/client-core';
import { UserRole } from '@jrs/shared';
import { ArrowLeft, User } from '@phosphor-icons/react';
import type React from 'react';
import { useMemo, useState } from 'react';
import { MemberDetailSkeleton } from '../../../components';
import { Button } from '../../../components/Button';
import { MemberDetailTab } from '../../../constants/enums';
import { ChangeTownPcModal } from '../../access/components/ChangeTownPcModal';
import { useMemberActions } from '../hooks/use-member-actions';
import { MemberAttendanceHistoryTab } from './MemberAttendanceHistoryTab';
import { MemberAccessTab } from './member-detail/MemberAccessTab';
import { MemberDetailTabsBar } from './member-detail/MemberDetailTabsBar';
import { MemberHeroCard } from './member-detail/MemberHeroCard';
import { MemberIdentityTab } from './member-detail/MemberIdentityTab';
import { MemberPendingBanner } from './member-detail/MemberPendingBanner';
import { MemberTownRegistryTab } from './member-detail/MemberTownRegistryTab';

interface MemberDetailPageProps {
  memberId: string;
  onBack: () => void;
  /** Leave out where the review queue can't be reached. */
  onOpenReviewQueue?: () => void;
  initialTab?: MemberDetailTab;
}

export const MemberDetailPage: React.FC<MemberDetailPageProps> = ({
  memberId,
  onBack,
  onOpenReviewQueue,
  initialTab,
}) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { activeTown } = useTownContext();
  const { data: member, isLoading, error } = useMemberDetailQuery(memberId);
  const { data: towns = [] } = useTownsQuery();

  const { actions, dialogs } = useMemberActions({ onDeleted: onBack });
  const [selectedTab, setSelectedTab] = useState<MemberDetailTab>(
    initialTab ?? MemberDetailTab.Identity,
  );
  const [isChangePcOpen, setIsChangePcOpen] = useState(false);

  const townsMap = useMemo(() => new Map(towns.map((t) => [t.id, t])), [towns]);

  const hasAppAccess = member?.account?.hasAppAccess ?? false;

  // The access tab only exists for members who can sign in.
  const activeDetailTab =
    selectedTab === MemberDetailTab.Access && !hasAppAccess
      ? MemberDetailTab.Identity
      : selectedTab;

  if (isLoading) {
    return <MemberDetailSkeleton />;
  }

  if (error || !member) {
    return (
      <div className="bg-white rounded-xl border border-surface-container-highest p-12 text-center flex flex-col items-center">
        <div className="w-14 h-14 rounded-lg bg-error-container text-error flex items-center justify-center mb-4">
          <User size={28} />
        </div>
        <h3 className="text-lg font-bold text-on-surface mb-2">
          {t('members:detail.memberNotFound', 'Member Not Found')}
        </h3>
        <p className="text-xs text-outline mb-6">
          {t(
            'members:detail.memberNotFoundDesc',
            'The requested member could not be retrieved from the active registry.',
          )}
        </p>
        <Button
          variant="custom"
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-md bg-surface-container-low hover:bg-surface-container text-xs font-bold text-on-surface transition-colors cursor-pointer"
        >
          {t('members:detail.backToMembers')}
        </Button>
      </div>
    );
  }

  const permissions = actions.permissionsFor(member);

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Breadcrumb Bar */}
      <div className="flex items-center gap-2 text-xs text-outline">
        <Button
          variant="custom"
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 font-bold text-primary-container hover:underline cursor-pointer"
        >
          <ArrowLeft size={16} weight="bold" />
          <span>{t('members:detail.backToMembers')}</span>
        </Button>
        <span>/</span>
        <span className="font-semibold text-on-surface truncate">
          {member.fullName}
        </span>
      </div>

      <MemberPendingBanner
        member={member}
        onOpenReviewQueue={onOpenReviewQueue}
      />

      {/* 2. Hero Profile Card */}
      <MemberHeroCard
        member={member}
        activeTown={activeTown}
        permissions={permissions}
        actions={actions}
      />

      {/* 3. Detail Tabs Strip */}
      <MemberDetailTabsBar
        activeTab={activeDetailTab}
        onChange={setSelectedTab}
        hasAppAccess={hasAppAccess}
      />

      {/* 4. Tab 1: Personal Identity & Credentials */}
      {activeDetailTab === MemberDetailTab.Identity && (
        <MemberIdentityTab
          member={member}
          hasAppAccess={hasAppAccess}
          isRevoked={member.account?.isAccessRevoked ?? false}
          canManageAccess={permissions.canManageAccess}
          onManageAccess={actions.manageAccess}
        />
      )}

      {/* 5. Tab 2: Town Registry & Relocation Records */}
      {activeDetailTab === MemberDetailTab.Transfers && (
        <MemberTownRegistryTab
          member={member}
          townsMap={townsMap}
          activeTown={activeTown}
          canTransfer={permissions.canTransfer}
          onTransferHub={() => actions.transfer(member)}
        />
      )}

      {/* 6. Tab 3: Attendance & Gatherings History */}
      {activeDetailTab === MemberDetailTab.Attendance && (
        <MemberAttendanceHistoryTab member={member} />
      )}

      {/* 7. Tab 4: Account Access & Security */}
      {hasAppAccess && activeDetailTab === MemberDetailTab.Access && (
        <MemberAccessTab
          member={member}
          towns={towns}
          canManageMemberAccess={permissions.canManageAccess}
          canManageTownPc={user?.role === UserRole.AP}
          onManageAccess={actions.manageAccess}
          onChangePc={() => setIsChangePcOpen(true)}
        />
      )}

      {dialogs}
      {isChangePcOpen && (
        <ChangeTownPcModal
          onClose={() => setIsChangePcOpen(false)}
          townId={member.homeTownId}
          outgoingPc={member}
        />
      )}
    </div>
  );
};
