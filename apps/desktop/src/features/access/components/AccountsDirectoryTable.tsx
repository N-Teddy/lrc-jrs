import { useTranslation } from '@jrs/client-core';
import { type IAuthUser, type ITown, type IUser, UserRole } from '@jrs/shared';
import {
  ArrowCounterClockwise,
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
import emptyAccessSvg from '../../../assets/illustrations/empty-access.svg';
import {
  EmptyState,
  PaginationControl,
  RowActionMenu,
  TableSkeleton,
  UserAvatar,
} from '../../../components';
import {
  formatCameroonPhone,
  getWhatsAppUrl,
} from '../../../shared/formatting';
import { getMemberPermissions } from '../../members/utils/member-permissions.utils';
import { getRoleDisplayInfo } from '../../members/utils/member-ui.utils';

interface AccountsDirectoryTableProps {
  members: IUser[];
  isLoading: boolean;
  total: number;
  page: number;
  limit: number;
  onPageChange: (page: number) => void;
  onOpenManageAccess: (member: IUser) => void;
  onOpenScopeModal: (member: IUser) => void;
  onOpenChangePc: (member: IUser) => void;
  onViewMemberDetail: (memberId: string) => void;
  availableTowns: ITown[];
  actor: IAuthUser | null | undefined;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
}

export const AccountsDirectoryTable: React.FC<AccountsDirectoryTableProps> = ({
  members,
  isLoading,
  total,
  page,
  limit,
  onPageChange,
  onOpenManageAccess,
  onOpenScopeModal,
  onOpenChangePc,
  onViewMemberDetail,
  availableTowns,
  actor,
  hasActiveFilters = false,
  onClearFilters,
}) => {
  const { t } = useTranslation(['access', 'members', 'common']);
  const isAp = actor?.role === UserRole.AP;
  const totalPages = Math.ceil(total / limit) || 1;

  if (isLoading) {
    return (
      <TableSkeleton
        columns={[
          t('access:table.member'),
          t('access:table.appAccess'),
          t('access:table.activeTown'),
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
          imageSrc={emptyAccessSvg}
          title={t('access:table.noFilterMatches')}
          description={t('access:table.noFilterMatchesDesc')}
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
        imageSrc={emptyAccessSvg}
        title={t('access:table.noAccounts')}
        description={t('access:table.noAccountsDesc')}
      />
    );
  }

  return (
    <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs flex flex-col overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-container-low border-b border-surface-container-highest text-[11px] font-bold text-outline uppercase tracking-wider">
              <th className="py-3.5 px-6">{t('access:table.member')}</th>
              <th className="py-3.5 px-6">{t('access:table.credentials')}</th>
              <th className="py-3.5 px-4">{t('access:table.role')}</th>
              <th className="py-3.5 px-6">{t('access:table.status')}</th>
              <th className="py-3.5 px-4">
                {t('access:table.crossTownScopes')}
              </th>
              <th className="py-3.5 px-6 text-right">
                {t('access:table.actions')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-container text-xs text-on-surface">
            {members.map((m) => {
              const roleInfo = getRoleDisplayInfo(m.role, t);
              const { canManageAccess } = getMemberPermissions(actor, m);
              const formattedPhone = formatCameroonPhone(m.phoneNumber);

              const isRevoked = m.account?.isAccessRevoked ?? false;
              const isTempPassword = m.isTemporaryPassword ?? false;
              const allowedTownIds = m.account?.allowedReadTownIds || [];

              // Town objects for granted external hubs and home hub
              const externalTowns = allowedTownIds
                .map((id) => availableTowns.find((t) => t.id === id))
                .filter(Boolean) as ITown[];
              const homeTown =
                availableTowns.find((t) => t.id === m.homeTownId) || m.homeTown;

              return (
                <tr
                  key={m.id}
                  className="hover:bg-[#fffbf9] transition-colors group"
                >
                  {/* 1. Member Identity */}
                  <td className="py-3.5 px-6">
                    <div className="flex items-center gap-3">
                      <UserAvatar
                        avatarUrl={m.avatarUrl}
                        name={m.fullName}
                        size="md"
                      />
                      <div className="flex flex-col min-w-0">
                        <span
                          onClick={() => onViewMemberDetail(m.id)}
                          className="font-bold text-on-surface truncate group-hover:text-primary-container transition-colors cursor-pointer"
                        >
                          {m.fullName}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* 2. Login Credentials */}
                  <td className="py-3.5 px-6">
                    <div className="flex flex-col gap-0.5 font-mono">
                      <div className="flex items-center gap-1.5 text-on-surface">
                        <Phone size={13} className="text-outline shrink-0" />
                        <span className="font-bold">{formattedPhone}</span>
                        {m.isWhatsappVerified && (
                          <a
                            href={getWhatsAppUrl(m.phoneNumber)}
                            target="_blank"
                            rel="noreferrer"
                            title={t('access:table.verifiedWhatsapp')}
                            className="p-0.5 rounded text-success-text hover:opacity-85"
                          >
                            <ChatCircleText size={14} weight="fill" />
                          </a>
                        )}
                      </div>
                      {m.email && (
                        <div className="flex items-center gap-1.5 text-[11px] text-outline font-sans">
                          <EnvelopeSimple size={13} className="shrink-0" />
                          <span className="truncate">{m.email}</span>
                        </div>
                      )}
                    </div>
                  </td>

                  {/* 3. Role */}
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-sm text-[10px] font-bold border ${roleInfo.badgeBg} ${roleInfo.badgeText} ${roleInfo.border}`}
                    >
                      {roleInfo.shortLabel}
                    </span>
                  </td>

                  {/* 4. Portal Status */}
                  <td className="py-3.5 px-6">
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
                  <td className="py-3.5 px-6 text-right">
                    <RowActionMenu
                      items={[
                        {
                          label: t('members:table.viewProfile'),
                          icon: User,
                          onClick: () => onViewMemberDetail(m.id),
                        },
                        canManageAccess && {
                          label: isTempPassword
                            ? t('access:table.resend')
                            : t('access:table.manageAccess'),
                          icon: Key,
                          onClick: () => onOpenManageAccess(m),
                        },
                        canManageAccess &&
                          isAp && {
                            label: t('access:table.manageScopes'),
                            icon: Globe,
                            onClick: () => onOpenScopeModal(m),
                          },
                        canManageAccess &&
                          isAp &&
                          m.role === UserRole.PC && {
                            label: t('access:changeTownPc'),
                            icon: Crown,
                            onClick: () => onOpenChangePc(m),
                          },
                        canManageAccess && {
                          label: isRevoked
                            ? t('access:table.reactivate')
                            : t('access:table.suspend'),
                          icon: Prohibit,
                          tone: isRevoked ? 'positive' : 'danger',
                          onClick: () => onOpenManageAccess(m),
                        },
                      ]}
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
        <div className="p-4 bg-white border-t border-surface-container-highest flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-outline">
          <div>
            {t('common:showingAccounts', { count: members.length, total })}
          </div>
          <PaginationControl
            page={page}
            totalPages={totalPages}
            onPageChange={onPageChange}
          />
        </div>
      )}
    </div>
  );
};
