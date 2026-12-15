import { useTranslation } from '@jrs/client-core';
import type { IAuthUser, ITown, IUser } from '@jrs/shared';
import {
  ArrowCounterClockwise,
  ChatCircleText,
  ClockCountdown,
  Crown,
  DotsThreeVertical,
  EnvelopeSimple,
  Globe,
  Key,
  Phone,
  Prohibit,
  User,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import emptyAccessSvg from '../../../assets/illustrations/empty-access.svg';
import {
  EmptyState,
  PaginationControl,
  TableSkeleton,
  UserAvatar,
} from '../../../components';
import { Button } from '../../../components/Button';
import {
  formatCameroonPhone,
  getCleanDigitsForWhatsApp,
} from '../../../shared/formatting';
import { canManageMemberRole } from '../../members/utils/member-permissions.utils';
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
  onOpenChangePc?: (member: IUser) => void;
  onViewMemberDetail: (memberId: string) => void;
  availableTowns: ITown[];
  actor: IAuthUser | null | undefined;
  isCurrentUserAp: boolean;
  canManageAccounts: boolean;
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
  isCurrentUserAp,
  canManageAccounts,
  hasActiveFilters = false,
  onClearFilters,
}) => {
  const { t } = useTranslation(['access', 'members', 'common']);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu on click outside or Escape
  useEffect(() => {
    if (!openMenuId) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuId]);

  const totalPages = Math.ceil(total / limit) || 1;

  if (isLoading) {
    return (
      <TableSkeleton
        columns={[
          t('access:table.member', 'Member / Identity'),
          t('access:table.appAccess', 'Portal Status'),
          t('access:table.activeTown', 'Assigned Hub'),
          t('common:actions', 'Actions'),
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
          imageAlt="No accounts match filters"
          title={t(
            'access:table.noFilterMatches',
            'No accounts found matching criteria',
          )}
          description={t(
            'access:table.noFilterMatchesDesc',
            'Try adjusting your search query or filters.',
          )}
          primaryAction={
            onClearFilters
              ? {
                  label: t('common:clearFilters', 'Clear all filters'),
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
        imageAlt="No accounts found"
        title={t(
          'access:table.noAccounts',
          'No authenticated accounts in this scope',
        )}
        description={t(
          'access:table.noAccountsDesc',
          'No authenticated accounts in this hub yet.',
        )}
      />
    );
  }

  return (
    <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs flex flex-col overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-container-low border-b border-surface-container-highest text-[11px] font-bold text-outline uppercase tracking-wider">
              <th className="py-3.5 px-6">
                {t('access:table.member') || 'Member'}
              </th>
              <th className="py-3.5 px-6">
                {t('access:table.credentials') || 'Login Identifier & Email'}
              </th>
              <th className="py-3.5 px-4">
                {t('access:table.role') || 'Role'}
              </th>
              <th className="py-3.5 px-6">
                {t('access:table.status') || 'Portal Status'}
              </th>
              <th className="py-3.5 px-4">
                {t('access:table.crossTownScopes') || 'Hub Scopes'}
              </th>
              <th className="py-3.5 px-6 text-right">
                {t('access:table.actions') || 'Actions'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-container text-xs text-on-surface">
            {members.map((m, index) => {
              const roleInfo = getRoleDisplayInfo(m.role);
              const formattedPhone = formatCameroonPhone(m.phoneNumber);
              const cleanDigits = getCleanDigitsForWhatsApp(m.phoneNumber);

              const isRevoked = m.account?.isAccessRevoked ?? false;
              const isTempPassword = m.isTemporaryPassword ?? false;
              const allowedTownIds = m.account?.allowedReadTownIds || [];

              // Open dropdown upwards for bottom rows to prevent vertical table overflow and scrollbars
              const openUpwards =
                index >= 2 &&
                index >= members.length - (members.length >= 5 ? 3 : 2);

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
                            href={`https://wa.me/${cleanDigits}`}
                            target="_blank"
                            rel="noreferrer"
                            title={t(
                              'access:table.verifiedWhatsapp',
                              'Verified WhatsApp Contact',
                            )}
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
                        <span>
                          {t('access:table.suspended') || 'Suspended'}
                        </span>
                      </span>
                    ) : isTempPassword ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[11px] font-bold bg-warning-subtle text-[#b78103] border border-warning-border">
                        <ClockCountdown size={13} weight="bold" />
                        <span>
                          {t('access:table.mustChangePassword') ||
                            'Temp Code Active'}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[11px] font-bold bg-secondary-container text-success-text">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary" />
                        <span>{t('access:table.active') || 'Active'}</span>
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
                        title={homeTown?.name || 'Home Hub'}
                        className="px-1.5 py-0.5 rounded-sm text-[10px] font-mono font-bold bg-surface-container-low text-on-surface-variant border border-surface-container-highest cursor-help inline-block"
                      >
                        {homeTown?.code || 'HUB'}
                      </span>
                    )}
                  </td>

                  {/* 6. Actions */}
                  <td className="py-3.5 px-6 text-right">
                    <div className="relative inline-flex items-center gap-2 justify-end">
                      {/* Three-dot dropdown menu */}
                      <div
                        className={`relative ${openMenuId === m.id ? 'z-30' : ''}`}
                        ref={openMenuId === m.id ? menuRef : undefined}
                      >
                        <Button
                          variant="custom"
                          type="button"
                          onClick={() =>
                            setOpenMenuId(openMenuId === m.id ? null : m.id)
                          }
                          className="w-7 h-7 rounded-md text-outline hover:text-primary-container hover:bg-[#eddcd5] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <DotsThreeVertical size={16} weight="bold" />
                        </Button>

                        {openMenuId === m.id && (
                          <div
                            className={`absolute right-0 ${
                              openUpwards
                                ? 'bottom-full mb-1.5 origin-bottom-right'
                                : 'top-full mt-1 origin-top-right'
                            } w-48 bg-white rounded-xl border border-surface-container-highest shadow-lg py-1 z-40 flex flex-col animate-in fade-in zoom-in-95 duration-100 text-left`}
                          >
                            {canManageAccounts &&
                              canManageMemberRole(actor, m) && (
                                <>
                                  <Button
                                    variant="custom"
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      onOpenManageAccess(m);
                                    }}
                                    className="w-full px-3 py-2 text-left text-xs text-on-surface hover:bg-surface-container-low flex items-center gap-2 font-medium cursor-pointer"
                                  >
                                    <Key size={14} className="text-outline" />
                                    <span>
                                      {isTempPassword
                                        ? t(
                                            'access:table.resend',
                                            'Resend Credentials',
                                          )
                                        : t(
                                            'access:table.manageAccess',
                                            'Manage Credentials',
                                          )}
                                    </span>
                                  </Button>

                                  {isCurrentUserAp && (
                                    <Button
                                      variant="custom"
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        onOpenScopeModal(m);
                                      }}
                                      className="w-full px-3 py-2 text-left text-xs text-on-surface hover:bg-surface-container-low flex items-center gap-2 font-medium cursor-pointer"
                                    >
                                      <Globe
                                        size={14}
                                        className="text-outline"
                                      />
                                      <span>
                                        {t(
                                          'access:table.manageScopes',
                                          'Cross-Hub Scopes',
                                        )}
                                      </span>
                                    </Button>
                                  )}

                                  {isCurrentUserAp &&
                                    onOpenChangePc &&
                                    m.role === 'PC' && (
                                      <Button
                                        variant="custom"
                                        type="button"
                                        onClick={() => {
                                          setOpenMenuId(null);
                                          onOpenChangePc(m);
                                        }}
                                        className="w-full px-3 py-2 text-left text-xs text-primary-container hover:bg-on-primary-container flex items-center gap-2 font-medium cursor-pointer"
                                      >
                                        <Crown size={14} weight="bold" />
                                        <span>
                                          {t(
                                            'access:changeTownPc',
                                            'Change Town PC',
                                          )}
                                        </span>
                                      </Button>
                                    )}
                                </>
                              )}

                            <Button
                              variant="custom"
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onViewMemberDetail(m.id);
                              }}
                              className="w-full px-3 py-2 text-left text-xs text-on-surface hover:bg-surface-container-low flex items-center gap-2 font-medium cursor-pointer"
                            >
                              <User size={14} className="text-outline" />
                              <span>
                                {t('members:table.viewProfile', 'View Profile')}
                              </span>
                            </Button>

                            {isCurrentUserAp && (
                              <>
                                <div className="my-1 border-t border-surface-container" />
                                <Button
                                  variant="custom"
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onOpenManageAccess(m);
                                  }}
                                  className={`w-full px-3 py-2 text-left text-xs flex items-center gap-2 font-medium cursor-pointer ${
                                    !isRevoked
                                      ? 'text-error hover:bg-error-container/40'
                                      : 'text-success-text hover:bg-secondary-container/40'
                                  }`}
                                >
                                  <Prohibit size={14} weight="bold" />
                                  <span>
                                    {!isRevoked
                                      ? t(
                                          'access:table.suspend',
                                          'Suspend Access',
                                        )
                                      : t(
                                          'access:table.reactivate',
                                          'Reactivate Access',
                                        )}
                                  </span>
                                </Button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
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
            {t('common:showingAccounts', { count: members.length, total }) ||
              `Showing ${members.length} of ${total} registered members`}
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
