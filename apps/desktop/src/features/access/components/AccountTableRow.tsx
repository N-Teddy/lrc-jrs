import { useTranslation } from '@jrs/client-core';
import { type IAuthUser, type ITown, type IUser, UserRole } from '@jrs/shared';
import {
  ChatCircleText,
  ClockCountdown,
  Crown,
  EnvelopeSimple,
  Globe,
  Key,
  Phone,
  Prohibit,
  User,
} from '@phosphor-icons/react';
import type React from 'react';
import { RowActionMenu, UserAvatar } from '../../../components';
import { Button } from '../../../components/Button';
import { RoleBadge } from '../../../components/RoleBadge';
import {
  formatCameroonPhone,
  getWhatsAppUrl,
} from '../../../shared/formatting';
import { getMemberPermissions } from '../../members/utils/member-permissions.utils';

interface AccountTableRowProps {
  member: IUser;
  actor: IAuthUser | null | undefined;
  availableTowns: ITown[];
  onOpenManageAccess: (member: IUser) => void;
  onOpenScopeModal: (member: IUser) => void;
  onOpenChangePc: (member: IUser) => void;
  onViewMember: (memberId: string) => void;
}

export function AccountTableRow({
  member,
  actor,
  availableTowns,
  onOpenManageAccess,
  onOpenScopeModal,
  onOpenChangePc,
  onViewMember,
}: AccountTableRowProps): React.ReactElement {
  const { t } = useTranslation();
  const isAp = actor?.role === UserRole.AP;

  const { canManageAccess } = getMemberPermissions(actor, member);
  const formattedPhone = formatCameroonPhone(member.phoneNumber);

  const isRevoked = member.account?.isAccessRevoked ?? false;
  const isTempPassword = member.isTemporaryPassword ?? false;
  const allowedTownIds = member.account?.allowedReadTownIds || [];

  // Town objects for granted external hubs and home hub
  const externalTowns = allowedTownIds
    .map((id) => availableTowns.find((t) => t.id === id))
    .filter(Boolean) as ITown[];
  const homeTown =
    availableTowns.find((t) => t.id === member.homeTownId) || member.homeTown;

  return (
    <tr className="hover:bg-surface-container-low/70 transition-colors group">
      {/* 1. Member Identity */}
      <td className="py-3.5 px-4">
        <div className="flex items-center gap-3">
          <UserAvatar
            avatarUrl={member.avatarUrl}
            name={member.fullName}
            size="md"
          />
          <div className="flex flex-col min-w-0">
            <Button
              variant="custom"
              onClick={() => onViewMember(member.id)}
              className="font-bold text-on-surface truncate group-hover:text-primary-container transition-colors cursor-pointer text-left"
            >
              {member.fullName}
            </Button>
          </div>
        </div>
      </td>

      {/* 2. Login Credentials */}
      <td className="py-3.5 px-4">
        <div className="flex flex-col gap-0.5 font-mono">
          <div className="flex items-center gap-1.5 text-on-surface">
            <Phone size={13} className="text-outline shrink-0" />
            <span className="font-bold">{formattedPhone}</span>
            {member.isWhatsappVerified && (
              <a
                href={getWhatsAppUrl(member.phoneNumber)}
                target="_blank"
                rel="noreferrer"
                title={t('access:table.verifiedWhatsapp')}
                className="p-0.5 rounded text-success-text hover:opacity-85"
              >
                <ChatCircleText size={14} weight="fill" />
              </a>
            )}
          </div>
          {member.email && (
            <div className="flex items-center gap-1.5 text-[11px] text-outline font-sans">
              <EnvelopeSimple size={13} className="shrink-0" />
              <span className="truncate">{member.email}</span>
            </div>
          )}
        </div>
      </td>

      {/* 3. Role */}
      <td className="py-3.5 px-4">
        <RoleBadge role={member.role} />
      </td>

      {/* 4. Portal Status */}
      <td className="py-3.5 px-4">
        {isRevoked ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[11px] font-bold bg-error-container text-error">
            <span className="w-1.5 h-1.5 rounded-full bg-error" />
            <span>{t('access:table.suspended')}</span>
          </span>
        ) : isTempPassword ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[11px] font-bold bg-warning-subtle text-[#b78103] border border-warning-border">
            <ClockCountdown size={13} weight="bold" />
            <span>{t('access:table.mustChangePassword')}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[11px] font-bold bg-secondary-container text-success-text">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary" />
            <span>{t('access:table.active')}</span>
          </span>
        )}
      </td>

      {/* 5. Cross-Hub Scopes */}
      <td className="py-3.5 px-4">
        {externalTowns.length > 0 ? (
          <div className="flex items-center gap-1 flex-wrap">
            {externalTowns.map((tw) => (
              <span
                key={tw.id}
                title={tw.name}
                className="px-1.5 py-0.5 rounded-sm text-[10px] font-mono font-bold bg-success-subtle text-success-text border border-secondary-container cursor-help"
              >
                {tw.code}
              </span>
            ))}
          </div>
        ) : (
          <span
            title={homeTown?.name || t('members:table.homeHub')}
            className="px-1.5 py-0.5 rounded-sm text-[10px] font-mono font-bold bg-surface-container-low text-on-surface-variant border border-surface-container-highest cursor-help inline-block"
          >
            {homeTown?.code || '—'}
          </span>
        )}
      </td>

      {/* 6. Actions */}
      <td className="py-3.5 px-4 text-right">
        <RowActionMenu
          items={[
            {
              label: t('members:table.viewProfile'),
              icon: User,
              onClick: () => onViewMember(member.id),
            },
            canManageAccess && {
              label: isTempPassword
                ? t('access:table.resend')
                : t('access:table.manageAccess'),
              icon: Key,
              onClick: () => onOpenManageAccess(member),
            },
            canManageAccess &&
              isAp && {
                label: t('access:table.manageScopes'),
                icon: Globe,
                onClick: () => onOpenScopeModal(member),
              },
            canManageAccess &&
              isAp &&
              member.role === UserRole.PC && {
                label: t('access:changeTownPc'),
                icon: Crown,
                onClick: () => onOpenChangePc(member),
              },
            canManageAccess && {
              label: isRevoked
                ? t('access:table.reactivate')
                : t('access:table.suspend'),
              icon: Prohibit,
              tone: isRevoked ? 'positive' : 'danger',
              onClick: () => onOpenManageAccess(member),
            },
          ]}
        />
      </td>
    </tr>
  );
}
