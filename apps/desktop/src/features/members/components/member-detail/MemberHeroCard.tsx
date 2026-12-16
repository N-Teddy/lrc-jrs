import { useTranslation } from '@jrs/client-core';
import type { ITown, IUser } from '@jrs/shared';
import {
  ArrowsLeftRight,
  CheckCircle,
  Key,
  MapPin,
  PencilSimple,
  Trash,
  WhatsappLogo,
} from '@phosphor-icons/react';
import type React from 'react';
import { UserAvatar } from '../../../../components';
import { Button } from '../../../../components/Button';
import { getCleanDigitsForWhatsApp } from '../../../../shared/formatting';
import type { MemberActions } from '../../hooks/use-member-actions';
import type { MemberPermissions } from '../../utils/member-permissions.utils';
import { calculateAge, getRoleDisplayInfo } from '../../utils/member-ui.utils';

interface MemberHeroCardProps {
  member: IUser;
  activeTown?: ITown | null;
  permissions: MemberPermissions;
  actions: MemberActions;
}

export const MemberHeroCard: React.FC<MemberHeroCardProps> = ({
  member,
  activeTown,
  permissions,
  actions,
}) => {
  const { t } = useTranslation();
  const age = calculateAge(member.dateOfBirth);
  const roleInfo = getRoleDisplayInfo(member.role);
  const cleanDigits = getCleanDigitsForWhatsApp(member.phoneNumber);
  const isEligibleJr = member.isJr ?? (age !== null && age >= 18 && age <= 30);

  return (
    <>
      {/* 2. Hero Profile Card */}
      <section className="bg-white rounded-xl border border-surface-container-highest p-6 sm:p-8 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <UserAvatar
            avatarUrl={member.avatarUrl}
            name={member.fullName}
            size="2xl"
          />
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-on-surface tracking-tight">
                {member.fullName}
              </h1>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-sm text-xs font-bold border ${roleInfo.badgeBg} ${roleInfo.badgeText} ${roleInfo.border}`}
              >
                {roleInfo.label}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-surface-container text-on-surface-variant text-xs font-mono font-bold">
                {member.homeTown?.code ?? activeTown?.code ?? 'HUB'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-outline">
              {age !== null && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm font-bold ${
                    isEligibleJr
                      ? 'bg-secondary-container text-success-text'
                      : 'bg-surface-container-low text-outline'
                  }`}
                >
                  <span>{t('members:detail.yearsOld', { age })}</span>
                  {isEligibleJr && (
                    <span>
                      · {t('members:detail.eligibleYouth', 'Eligible Youth')}
                    </span>
                  )}
                </span>
              )}
              <span>•</span>
              <span className="flex items-center gap-1">
                <MapPin size={14} className="text-primary-container" />
                <span>
                  {member.homeTown?.name ?? activeTown?.name ?? 'Assigned Hub'}
                </span>
              </span>
              <span>•</span>
              <MemberStatus member={member} />
            </div>
          </div>
        </div>

        {/* Action Buttons & Contact Shortcuts */}
        <div className="flex flex-wrap items-center gap-3">
          {/* WhatsApp Direct */}
          {member.isWhatsappVerified && (
            <a
              href={`https://wa.me/${cleanDigits}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 h-10 px-4 rounded-sm bg-secondary-container hover:bg-success-border text-success-text text-xs font-bold transition-colors cursor-pointer shadow-2xs"
            >
              <WhatsappLogo size={18} weight="fill" />
              <span>WhatsApp</span>
            </a>
          )}

          {/* Edit Profile */}
          {permissions.canEdit && (
            <Button
              variant="custom"
              type="button"
              onClick={() => actions.edit(member)}
              className="flex items-center gap-2 h-10 px-4 rounded-sm bg-white hover:bg-surface-container-low border border-surface-container-highest text-on-surface text-xs font-bold transition-colors cursor-pointer"
            >
              <PencilSimple size={16} />
              <span>{t('common:edit')}</span>
            </Button>
          )}

          {/* Transfer Hub */}
          {permissions.canTransfer && (
            <Button
              variant="outline"
              size="md"
              type="button"
              onClick={() => actions.transfer(member)}
            >
              <ArrowsLeftRight
                size={16}
                weight="bold"
                className="text-primary-container"
              />
              <span>{t('members:detail.transferHub')}</span>
            </Button>
          )}

          {/* Manage Access */}
          {permissions.canManageAccess && (
            <Button
              variant="custom"
              type="button"
              onClick={() => actions.manageAccess(member)}
              className="flex items-center gap-2 h-10 px-4 rounded-sm bg-on-primary-container hover:bg-peach-container border border-peach-border-strong text-primary-container text-xs font-bold transition-colors cursor-pointer shadow-2xs"
            >
              <Key size={16} weight="bold" />
              <span>{t('members:table.manageAccess')}</span>
            </Button>
          )}

          {permissions.canDelete && (
            <Button
              variant="custom"
              type="button"
              onClick={() => actions.remove(member)}
              title={t('members:table.deactivateMember')}
              className="w-10 h-10 rounded-sm hover:bg-error-container text-outline hover:text-error flex items-center justify-center transition-colors cursor-pointer"
            >
              <Trash size={18} />
            </Button>
          )}
        </div>
      </section>
    </>
  );
};

function MemberStatus({ member }: { member: IUser }) {
  const { t } = useTranslation();
  if (member.intakeStatus === 'PENDING_REVIEW') {
    return (
      <span className="font-semibold text-on-peach-container">
        {t('members:intake.awaitingApproval')}
      </span>
    );
  }
  if (member.account.isAccessRevoked) {
    return (
      <span className="font-semibold text-error">
        {t('members:detail.accessSuspended')}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-brand-secondary font-semibold">
      <CheckCircle size={14} weight="fill" />
      {t('members:detail.statusActive')}
    </span>
  );
}
