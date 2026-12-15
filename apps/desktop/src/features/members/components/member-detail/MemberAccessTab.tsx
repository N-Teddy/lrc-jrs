import { useTranslation } from '@jrs/client-core';
import type { ITown, IUser } from '@jrs/shared';
import {
  ArrowsLeftRight,
  Crown,
  Key,
  ShieldCheck,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
import { formatCameroonPhone } from '../../../../shared/formatting';
import { getRoleDisplayInfo } from '../../utils/member-ui.utils';

interface MemberAccessTabProps {
  member: IUser;
  towns: ITown[];
  canManageMemberAccess: boolean;
  canManageTownPc: boolean;
  onManageAccess: (member: IUser) => void;
  onChangePc: () => void;
}

export const MemberAccessTab: React.FC<MemberAccessTabProps> = ({
  member,
  towns,
  canManageMemberAccess,
  canManageTownPc,
  onManageAccess,
  onChangePc,
}) => {
  const { t } = useTranslation();
  const hasAppAccess = member.account?.hasAppAccess ?? false;
  const isRevoked = member.account?.isAccessRevoked ?? false;
  const roleInfo = getRoleDisplayInfo(member.role);
  const allowedTownIds =
    member.role === 'AP'
      ? towns.map((town) => town.id)
      : Array.from(
          new Set(
            [member.homeTownId, ...(member.account?.allowedReadTownIds || [])]
              .filter(Boolean)
              .map(String),
          ),
        );

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-200">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Account Credentials & Status */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="bg-white rounded-xl border border-surface-container-highest p-6 shadow-xs flex flex-col gap-5">
            <div className="flex items-center justify-between pb-4 border-b border-surface-container">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center">
                  <Key size={22} weight="duotone" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-on-surface">
                    {t('members:detail.portalCredentialsHeader')}
                  </h3>
                  <p className="text-xs text-outline">
                    {t('members:detail.portalCredentialsDesc')}
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-sm text-xs font-bold ${
                  isRevoked
                    ? 'bg-error-container text-error'
                    : hasAppAccess
                      ? 'bg-secondary-container text-success-text'
                      : 'bg-surface-container-low text-outline'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isRevoked
                      ? 'bg-error'
                      : hasAppAccess
                        ? 'bg-brand-secondary'
                        : 'bg-outline'
                  }`}
                />
                {isRevoked
                  ? t('members:detail.accessSuspended')
                  : hasAppAccess
                    ? t('members:detail.activeAppAccess')
                    : t('members:detail.offlineOnly')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
                <span className="text-outline font-medium">
                  {t('members:accessModal.loginIdentifier')}
                </span>
                <span className="font-mono font-bold text-on-surface text-sm">
                  {formatCameroonPhone(member.phoneNumber)}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
                <span className="text-outline font-medium">
                  {t('members:accessModal.registeredEmail')}
                </span>
                <span className="font-bold text-on-surface text-sm truncate">
                  {member.email || t('members:detail.noneConfigured')}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
                <span className="text-outline font-medium">
                  {t('members:detail.assignedRole')}
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-bold border ${roleInfo.badgeBg} ${roleInfo.badgeText} ${roleInfo.border}`}
                  >
                    {roleInfo.label}
                  </span>
                  {member.isActivePC && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] font-bold bg-peach-container text-on-peach-container">
                      <Crown size={12} weight="fill" />
                      {t('members:detail.activePc')}
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
                <span className="text-outline font-medium">
                  {t('members:detail.credentialStatus')}
                </span>
                <span className="font-bold text-on-surface text-sm">
                  {member.isTemporaryPassword
                    ? t('members:detail.tempPasswordActive')
                    : hasAppAccess
                      ? t('members:detail.permanentPasswordSet')
                      : t('members:detail.noCredentialsIssued')}
                </span>
              </div>
            </div>

            {canManageMemberAccess && (
              <div className="flex items-center gap-3 pt-3 border-t border-surface-container">
                <Button
                  variant="custom"
                  type="button"
                  onClick={() => onManageAccess(member)}
                  className="flex-1 py-2.5 px-4 rounded-md bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  <Key size={16} />
                  <span>{t('members:detail.manageAccessAction')}</span>
                </Button>
              </div>
            )}
          </div>

          {/* Leadership Role Card */}
          {member.role === 'PC' && (
            <div className="bg-surface rounded-xl border border-peach-container p-6 shadow-xs flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center">
                    <Crown size={22} weight="fill" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-on-surface">
                      {t('members:detail.pcLeadershipHeader')}
                    </h4>
                    <p className="text-xs text-outline">
                      {t('members:detail.pcLeadershipDesc', {
                        name: member.fullName,
                        town: member.homeTown?.name || 'Assigned Town',
                      })}
                    </p>
                  </div>
                </div>
                {canManageTownPc && (
                  <Button
                    variant="custom"
                    type="button"
                    onClick={() => onChangePc()}
                    className="py-2 px-3.5 rounded-md bg-white border border-peach-border-strong text-primary-container hover:bg-on-primary-container text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-2xs"
                  >
                    <ArrowsLeftRight size={15} weight="bold" />
                    <span>{t('members:detail.transferPcLeadership')}</span>
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Read Scopes & Permissions Side Column */}
        <div className="flex flex-col gap-6">
          <div className="bg-white rounded-xl border border-surface-container-highest p-5 shadow-xs flex flex-col gap-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck size={20} className="text-primary-container" />
              <h4 className="text-xs font-bold text-on-surface uppercase tracking-wider">
                {t('members:detail.accessibleTowns')}
              </h4>
            </div>
            <p className="text-xs text-outline leading-relaxed">
              {t('members:detail.accessibleTownsDesc')}
            </p>

            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-surface-container">
              {allowedTownIds.length > 0 ? (
                allowedTownIds.map((id) => {
                  const town = towns.find((t) => t.id === String(id));
                  return (
                    <span
                      key={id}
                      className="px-2.5 py-1 rounded-sm text-[11px] font-bold bg-surface-container-low text-on-surface-variant border border-surface-container-highest"
                    >
                      {town?.name || id}
                    </span>
                  );
                })
              ) : (
                <span className="text-xs text-outline italic">
                  {t('members:detail.homeHubOnly', {
                    name: member.homeTown?.name || 'Local',
                  })}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
