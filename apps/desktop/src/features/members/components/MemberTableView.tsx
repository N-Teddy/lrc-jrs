import { toast, useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import {
  ArrowCounterClockwise,
  ChatCircleText,
  Check,
  Copy,
  EnvelopeSimple,
  Phone,
  UserPlus,
} from '@phosphor-icons/react';
import { useState } from 'react';
import emptyMembersImg from '../../../assets/illustrations/empty-members.jpg';
import {
  EmptyState,
  GenderIcon,
  PaginationControl,
  TableSkeleton,
  UserAvatar,
} from '../../../components';
import { Button } from '../../../components/Button';
import { MemberDetailTab } from '../../../constants/enums';
import {
  formatCameroonPhone,
  getWhatsAppUrl,
} from '../../../shared/formatting';
import type { MemberActions } from '../hooks/use-member-actions';
import { calculateAge, getRoleDisplayInfo } from '../utils/member-ui.utils';
import { MemberActionMenu } from './MemberActionMenu';

interface MemberTableViewProps {
  members: IUser[];
  isLoading: boolean;
  total: number;
  page: number;
  limit: number;
  onPageChange: (page: number) => void;
  onViewMember: (memberId: string, tab?: MemberDetailTab) => void;
  actions: MemberActions;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  onRegisterMember?: () => void;
}

export const MemberTableView: React.FC<MemberTableViewProps> = ({
  members,
  isLoading,
  total,
  page,
  limit,
  onPageChange,
  onViewMember,
  actions,
  hasActiveFilters = false,
  onClearFilters,
  onRegisterMember,
}) => {
  const { t } = useTranslation();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const totalPages = Math.ceil(total / limit) || 1;

  const handleCopyPhone = (id: string, phone: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(phone);
    setCopiedId(`phone-${id}`);
    toast.success(t('common:copiedToClipboard'));
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleCopyEmail = (id: string, email: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(email);
    setCopiedId(`email-${id}`);
    toast.success(t('common:copiedToClipboard'));
    setTimeout(() => setCopiedId(null), 1500);
  };

  if (isLoading) {
    return (
      <TableSkeleton
        columns={[
          t('members:table.member'),
          t('members:table.role'),
          t('members:table.contactChannel'),
          t('common:actions'),
        ]}
        rowCount={Math.min(limit, 8)}
      />
    );
  }

  if (members.length === 0) {
    if (hasActiveFilters) {
      return (
        <EmptyState
          size="lg"
          imageSrc={emptyMembersImg}
          title={t('members:table.noFilterMatches')}
          description={t('members:table.noFilterMatchesDesc')}
          primaryAction={
            onClearFilters
              ? {
                  label: t('common:clearFilters'),
                  icon: <ArrowCounterClockwise size={15} weight="bold" />,
                  onClick: onClearFilters,
                }
              : undefined
          }
        />
      );
    }

    return (
      <EmptyState
        size="lg"
        imageSrc={emptyMembersImg}
        title={t('members:table.directoryEmpty')}
        description={t('members:table.directoryEmptyDesc')}
        primaryAction={
          onRegisterMember
            ? {
                label: t('members:actions.registerMember'),
                icon: <UserPlus size={16} weight="bold" />,
                onClick: onRegisterMember,
              }
            : undefined
        }
      />
    );
  }

  return (
    <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs overflow-hidden flex flex-col">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-container-low border-b border-surface-container-highest text-outline text-[11px] font-bold uppercase tracking-wider">
              <th className="py-3 px-4 font-bold">
                {t('members:table.member')}
              </th>
              <th className="py-3 px-4 font-bold">{t('members:table.role')}</th>
              <th className="py-3 px-4 font-bold">
                {t('members:table.contactChannel')}
              </th>
              <th className="py-3 px-4 font-bold text-right">
                {t('members:table.actions')}
              </th>
            </tr>
          </thead>
          <tbody className="text-xs text-on-surface divide-y divide-surface-container">
            {members.map((m) => {
              const age = calculateAge(m.dateOfBirth);
              const roleInfo = getRoleDisplayInfo(m.role, t);
              const formattedPhone = formatCameroonPhone(m.phoneNumber);

              return (
                <tr
                  key={m.id}
                  onClick={() => onViewMember(m.id)}
                  className="hover:bg-surface-container-low/70 transition-colors cursor-pointer group"
                >
                  {/* 1. Member Name & Age (No redundant town indicative) */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <UserAvatar
                        avatarUrl={m.avatarUrl}
                        name={m.fullName}
                        size="md"
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="font-bold text-on-surface truncate group-hover:text-primary-container transition-colors">
                          {m.fullName}
                        </span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {age !== null && (
                            <span
                              className={`inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-bold ${
                                m.isJr
                                  ? 'bg-secondary-container text-success-text'
                                  : 'bg-surface-container-low text-outline'
                              }`}
                            >
                              {t('members:detail.yearsOld', { age })}
                              {m.isJr && ' · JR'}
                            </span>
                          )}
                          {m.gender && (
                            <span
                              className="inline-flex items-center"
                              title={t(
                                m.gender === 'MALE'
                                  ? 'members:gender.male'
                                  : 'members:gender.female',
                              )}
                            >
                              <GenderIcon gender={m.gender} size={14} />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* 2. Role */}
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${roleInfo.badgeBg} ${roleInfo.badgeText} ${roleInfo.border}`}
                    >
                      {roleInfo.shortLabel}
                    </span>
                  </td>

                  {/* 3. Formatted Contact Channels with Icons */}
                  <td
                    className="py-3.5 px-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex flex-col gap-1">
                      {/* Phone Channel */}
                      {formattedPhone ? (
                        <div className="flex items-center gap-1.5 text-on-surface font-mono">
                          <Phone size={13} className="text-outline shrink-0" />
                          <span className="font-bold">{formattedPhone}</span>
                          <div className="flex items-center gap-0.5 ml-0.5">
                            <Button
                              variant="custom"
                              type="button"
                              onClick={(e) =>
                                handleCopyPhone(m.id, m.phoneNumber, e)
                              }
                              title={
                                copiedId === `phone-${m.id}`
                                  ? t('common:copied')
                                  : t('members:table.copyNumber')
                              }
                              className={`w-5 h-5 rounded flex items-center justify-center transition-colors cursor-pointer ${
                                copiedId === `phone-${m.id}`
                                  ? 'text-brand-secondary'
                                  : 'text-outline hover:text-primary-container hover:bg-surface-container-low'
                              }`}
                            >
                              {copiedId === `phone-${m.id}` ? (
                                <Check size={12} weight="bold" />
                              ) : (
                                <Copy size={12} />
                              )}
                            </Button>
                            {m.isWhatsappVerified && (
                              <a
                                href={getWhatsAppUrl(m.phoneNumber)}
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
                      {m.email && (
                        <div className="flex items-center gap-1.5 text-[11px] text-outline">
                          <EnvelopeSimple
                            size={13}
                            className="shrink-0 text-outline"
                          />
                          <span className="truncate max-w-[170px] hover:text-on-surface transition-colors font-sans">
                            {m.email}
                          </span>
                          <Button
                            variant="custom"
                            type="button"
                            onClick={(e) => {
                              if (m.email) {
                                handleCopyEmail(m.id, m.email, e);
                              }
                            }}
                            title={
                              copiedId === `email-${m.id}`
                                ? t('common:copied')
                                : t('members:detail.copyEmail')
                            }
                            className={`w-5 h-5 rounded flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                              copiedId === `email-${m.id}`
                                ? 'text-brand-secondary'
                                : 'text-outline hover:text-primary-container hover:bg-surface-container-low'
                            }`}
                          >
                            {copiedId === `email-${m.id}` ? (
                              <Check size={12} weight="bold" />
                            ) : (
                              <Copy size={12} />
                            )}
                          </Button>
                        </div>
                      )}
                    </div>
                  </td>

                  {/* 4. Action Menu Dropdown / Modal */}
                  <td className="py-3.5 px-4 text-right">
                    <MemberActionMenu
                      member={m}
                      actions={actions}
                      onViewMember={onViewMember}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="p-4 bg-surface-container-low border-t border-surface-container-highest flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-outline">
          <div>
            {t('common:showingMembers', { count: members.length, total })}
          </div>
          <PaginationControl
            page={page}
            totalPages={totalPages}
            onPageChange={onPageChange}
            variant="white"
          />
        </div>
      )}
    </div>
  );
};
