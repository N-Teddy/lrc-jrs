import { useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import {
  ArrowRight,
  Cake,
  ChatCircleText,
  EnvelopeSimple,
  PencilSimple,
  Phone,
} from '@phosphor-icons/react';
import type React from 'react';
import { GenderIcon, UserAvatar } from '../../../components';
import { Button } from '../../../components/Button';
import { RoleBadge } from '../../../components/RoleBadge';
import { calculateAge, formatDate } from '../../../shared/dates';
import {
  formatCameroonPhone,
  getWhatsAppUrl,
} from '../../../shared/formatting';
import type { MemberActions } from '../hooks/use-member-actions';
import { MemberActionMenu } from './MemberActionMenu';

interface MemberCardProps {
  member: IUser;
  actions: MemberActions;
  onViewMember: (memberId: string) => void;
}

export function MemberCard({
  member,
  actions,
  onViewMember,
}: MemberCardProps): React.ReactElement {
  const { t } = useTranslation();

  const age = calculateAge(member.dateOfBirth);
  const permissions = actions.permissionsFor(member);
  const formattedPhone = formatCameroonPhone(member.phoneNumber);
  return (
    <article
      onClick={() => onViewMember(member.id)}
      className="bg-white rounded-lg border border-surface-container-highest p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group cursor-pointer"
    >
      <div>
        {/* Header Row */}
        <div className="flex items-start justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <UserAvatar
              avatarUrl={member.avatarUrl}
              name={member.fullName}
              size="lg"
            />
            <div className="flex flex-col min-w-0">
              <h3 className="text-sm font-bold text-on-surface truncate group-hover:text-primary-container transition-colors">
                {member.fullName}
              </h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                <RoleBadge role={member.role} />
              </div>
            </div>
          </div>

          <MemberActionMenu
            member={member}
            actions={actions}
            onViewMember={onViewMember}
          />
        </div>

        {/* Demographic & Age Badge */}
        {age !== null && (
          <div className="flex items-center gap-2 px-2.5 py-1.5 bg-surface-container-low rounded-md mb-3.5 text-xs text-on-surface-variant">
            <Cake size={16} className="text-brand-secondary shrink-0" />
            <span className="font-bold">
              {t('members:detail.yearsOld', { age })}
            </span>
            <span className="text-outline">•</span>
            <span
              className={`font-semibold ${
                member.isJr ? 'text-brand-secondary' : 'text-outline'
              }`}
            >
              {t(
                member.isJr
                  ? 'members:detail.eligibleYouth'
                  : 'members:detail.seniorCohort',
              )}
            </span>
          </div>
        )}

        {/* Contact Rows */}
        <div
          className="flex flex-col gap-1.5 text-xs mb-3.5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between py-0.5">
            <div className="flex items-center gap-2 text-outline">
              <Phone size={15} className="shrink-0" />
              <span className="font-mono text-on-surface font-medium">
                {formattedPhone || '—'}
              </span>
            </div>
            {member.isWhatsappVerified && (
              <a
                href={getWhatsAppUrl(member.phoneNumber)}
                target="_blank"
                rel="noreferrer"
                title={t('members:table.whatsappChat')}
                className="p-1 rounded-sm bg-secondary-container text-success-text hover:opacity-85 transition-opacity"
              >
                <ChatCircleText size={15} weight="fill" />
              </a>
            )}
          </div>

          {member.email && (
            <div className="flex items-center gap-2 text-outline py-0.5">
              <EnvelopeSimple size={15} className="shrink-0" />
              <span className="truncate text-on-surface font-medium">
                {member.email}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Card Footer */}
      <div className="pt-3 border-t border-surface-container flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5">
          {member.gender && (
            <span
              className="inline-flex items-center"
              title={t(
                member.gender === 'MALE'
                  ? 'members:gender.male'
                  : 'members:gender.female',
              )}
            >
              <GenderIcon gender={member.gender} size={15} />
            </span>
          )}
          <span className="text-[11px] text-outline font-medium">
            {member.integrationDate
              ? formatDate(member.integrationDate, {
                  fallback: t('common:notRecorded'),
                })
              : ''}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {permissions.canEdit && (
            <Button
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                actions.edit(member);
              }}
              title={t('common:edit')}
            >
              <PencilSimple size={14} weight="bold" />
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onViewMember(member.id);
            }}
          >
            <span>{t('common:details')}</span>
            <ArrowRight size={12} weight="bold" />
          </Button>
        </div>
      </div>
    </article>
  );
}
