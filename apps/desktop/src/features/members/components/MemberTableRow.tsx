import { useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import { ChatCircleText, EnvelopeSimple, Phone } from '@phosphor-icons/react';
import { GenderIcon, UserAvatar } from '../../../components';
import { CopyButton } from '../../../components/CopyButton';
import { RoleBadge } from '../../../components/RoleBadge';
import { calculateAge } from '../../../shared/dates';
import {
  formatCameroonPhone,
  getWhatsAppUrl,
} from '../../../shared/formatting';
import type { MemberActions } from '../hooks/use-member-actions';
import { MemberActionMenu } from './MemberActionMenu';

interface MemberTableRowProps {
  member: IUser;
  actions: MemberActions;
  onViewMember: (memberId: string) => void;
}

export function MemberTableRow({
  member,
  actions,
  onViewMember,
}: MemberTableRowProps): React.ReactElement {
  const { t } = useTranslation();

  const age = calculateAge(member.dateOfBirth);
  const formattedPhone = formatCameroonPhone(member.phoneNumber);

  return (
    <tr
      onClick={() => onViewMember(member.id)}
      className="hover:bg-surface-container-low/70 transition-colors cursor-pointer group"
    >
      {/* 1. Member Name & Age (No redundant town indicative) */}
      <td className="py-3.5 px-4">
        <div className="flex items-center gap-3">
          <UserAvatar
            avatarUrl={member.avatarUrl}
            name={member.fullName}
            size="md"
          />
          <div className="flex flex-col min-w-0">
            <span className="font-bold text-on-surface truncate group-hover:text-primary-container transition-colors">
              {member.fullName}
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              {age !== null && (
                <span
                  className={`inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-bold ${
                    member.isJr
                      ? 'bg-secondary-container text-success-text'
                      : 'bg-surface-container-low text-outline'
                  }`}
                >
                  {t('members:detail.yearsOld', { age })}
                  {member.isJr && ' · JR'}
                </span>
              )}
              {member.gender && (
                <span
                  className="inline-flex items-center"
                  title={t(
                    member.gender === 'MALE'
                      ? 'members:gender.male'
                      : 'members:gender.female',
                  )}
                >
                  <GenderIcon gender={member.gender} size={14} />
                </span>
              )}
            </div>
          </div>
        </div>
      </td>

      {/* 2. Role */}
      <td className="py-3.5 px-4">
        <RoleBadge role={member.role} />
      </td>

      {/* 3. Formatted Contact Channels with Icons */}
      <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-col gap-1">
          {/* Phone Channel */}
          {formattedPhone ? (
            <div className="flex items-center gap-1.5 text-on-surface font-mono">
              <Phone size={13} className="text-outline shrink-0" />
              <span className="font-bold">{formattedPhone}</span>
              <div className="flex items-center gap-0.5 ml-0.5">
                <CopyButton
                  value={member.phoneNumber}
                  label={t('members:detail.copyPhone')}
                />
                {member.isWhatsappVerified && (
                  <a
                    href={getWhatsAppUrl(member.phoneNumber)}
                    target="_blank"
                    rel="noreferrer"
                    title={t('members:table.whatsappChat')}
                    className="w-5 h-5 rounded flex items-center justify-center text-success-text hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <ChatCircleText size={14} weight="fill" />
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-outline">
              <Phone size={13} className="shrink-0 text-outline" />
              <span className="text-xs italic">—</span>
            </div>
          )}

          {/* Email Channel */}
          {member.email && (
            <div className="flex items-center gap-1.5 text-[11px] text-outline">
              <EnvelopeSimple size={13} className="shrink-0 text-outline" />
              <span className="truncate max-w-[170px] hover:text-on-surface transition-colors font-sans">
                {member.email}
              </span>
              <CopyButton
                value={member.email}
                label={t('members:detail.copyEmail')}
              />
            </div>
          )}
        </div>
      </td>

      {/* 4. Action Menu Dropdown / Modal */}
      <td className="py-3.5 px-4 text-right">
        <MemberActionMenu
          member={member}
          actions={actions}
          onViewMember={onViewMember}
        />
      </td>
    </tr>
  );
}
