import { useTownContext, useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import {
  ArrowCounterClockwise,
  ArrowRight,
  Cake,
  ChatCircleText,
  DotsThreeVertical,
  EnvelopeSimple,
  Key,
  PencilSimple,
  Phone,
  Trash,
  UserPlus,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import emptyMembersImg from '../../../assets/illustrations/empty-members.jpg';
import {
  CardGridSkeleton,
  EmptyState,
  GenderIcon,
  UserAvatar,
} from '../../../components';
import { Button } from '../../../components/Button';
import { MemberDetailTab } from '../../../constants/enums';
import { formatDate } from '../../../shared/dates';
import {
  formatCameroonPhone,
  getCleanDigitsForWhatsApp,
} from '../../../shared/formatting';
import { calculateAge, getRoleDisplayInfo } from '../utils/member-ui.utils';

interface MemberCardGridViewProps {
  members: IUser[];
  isLoading: boolean;
  total: number;
  page: number;
  limit: number;
  onPageChange: (page: number) => void;
  onViewMember: (memberId: string, tab?: MemberDetailTab) => void;
  onEditMember: (member: IUser) => void;
  onManageAccess: (member: IUser) => void;
  onDeleteMember?: (member: IUser) => void;
  isCurrentUserAp: boolean;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  onRegisterMember?: () => void;
}

export const MemberCardGridView: React.FC<MemberCardGridViewProps> = ({
  members,
  isLoading,
  total,
  page,
  limit,
  onPageChange,
  onViewMember,
  onEditMember,
  onManageAccess,
  onDeleteMember,
  isCurrentUserAp,
  hasActiveFilters = false,
  onClearFilters,
  onRegisterMember,
}) => {
  const { t } = useTranslation();
  const { canWrite } = useTownContext();
  const totalPages = Math.ceil(total / limit) || 1;

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close three-dot menu on click outside or Escape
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

  if (isLoading) {
    return <CardGridSkeleton cardCount={Math.min(limit, 8)} />;
  }

  if (members.length === 0) {
    if (hasActiveFilters) {
      return (
        <EmptyState
          size="lg"
          imageSrc={emptyMembersImg}
          imageAlt="No members match filters"
          title={t(
            'members:table.noFilterMatches',
            'No members match your filters',
          )}
          description={t(
            'members:table.noFilterMatchesDesc',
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
        imageSrc={emptyMembersImg}
        imageAlt="No members"
        title={t(
          'members:table.directoryEmpty',
          'Community directory is empty',
        )}
        description={t(
          'members:table.directoryEmptyDesc',
          'No members registered in this hub yet.',
        )}
        primaryAction={
          onRegisterMember
            ? {
                label: t(
                  'members:actions.registerMember',
                  'Register First Member',
                ),
                icon: <UserPlus size={16} weight="bold" />,
                onClick: onRegisterMember,
              }
            : undefined
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {members.map((m) => {
          const age = calculateAge(m.dateOfBirth);
          const roleInfo = getRoleDisplayInfo(m.role);
          const formattedPhone = formatCameroonPhone(m.phoneNumber);
          const cleanDigits = getCleanDigitsForWhatsApp(m.phoneNumber);
          const isEligibleJr =
            m.isJr ?? (age !== null && age >= 18 && age <= 30);
          return (
            <article
              key={m.id}
              onClick={() => onViewMember(m.id)}
              className="bg-white rounded-lg border border-surface-container-highest p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group cursor-pointer"
            >
              <div>
                {/* Header Row */}
                <div className="flex items-start justify-between gap-3 mb-3.5">
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      avatarUrl={m.avatarUrl}
                      name={m.fullName}
                      size="lg"
                    />
                    <div className="flex flex-col min-w-0">
                      <h3 className="text-sm font-bold text-on-surface truncate group-hover:text-primary-container transition-colors">
                        {m.fullName}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-sm text-[10px] font-bold border ${roleInfo.badgeBg} ${roleInfo.badgeText} ${roleInfo.border}`}
                        >
                          {roleInfo.shortLabel}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Three-dot Action Menu */}
                  <div
                    className="relative shrink-0"
                    onClick={(e) => e.stopPropagation()}
                    ref={openMenuId === m.id ? menuRef : undefined}
                  >
                    <Button
                      variant="custom"
                      type="button"
                      onClick={() =>
                        setOpenMenuId(openMenuId === m.id ? null : m.id)
                      }
                      title={t('members:table.actions')}
                      className="w-7 h-7 rounded-md text-outline hover:text-primary-container hover:bg-[#eddcd5] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <DotsThreeVertical size={16} weight="bold" />
                    </Button>

                    {openMenuId === m.id && (
                      <div className="absolute right-0 top-full mt-1 w-44 bg-white rounded-lg border border-surface-container-highest shadow-lg py-1 z-30 flex flex-col animate-in fade-in zoom-in-95 duration-100">
                        {canWrite && (
                          <>
                            <Button
                              variant="custom"
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onEditMember(m);
                              }}
                              className="w-full px-3 py-1.5 text-left text-xs text-on-surface hover:bg-surface-container-low flex items-center gap-2 font-medium cursor-pointer"
                            >
                              <PencilSimple
                                size={14}
                                weight="bold"
                                className="text-outline"
                              />
                              <span>{t('members:table.editRecord')}</span>
                            </Button>

                            <Button
                              variant="custom"
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onManageAccess(m);
                              }}
                              className="w-full px-3 py-1.5 text-left text-xs text-on-surface hover:bg-surface-container-low flex items-center gap-2 font-medium cursor-pointer"
                            >
                              <Key
                                size={14}
                                weight="bold"
                                className="text-outline"
                              />
                              <span>{t('members:table.manageAccess')}</span>
                            </Button>

                            {isCurrentUserAp && onDeleteMember && (
                              <>
                                <div className="my-1 border-t border-surface-container" />
                                <Button
                                  variant="custom"
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onDeleteMember(m);
                                  }}
                                  className="w-full px-3 py-1.5 text-left text-xs text-error hover:bg-error-container/40 flex items-center gap-2 font-medium cursor-pointer"
                                >
                                  <Trash size={14} weight="bold" />
                                  <span>
                                    {t('members:table.deactivateMember')}
                                  </span>
                                </Button>
                              </>
                            )}
                          </>
                        )}
                        <Button
                          variant="custom"
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onViewMember(m.id);
                          }}
                          className="w-full px-3 py-1.5 text-left text-xs text-on-surface hover:bg-surface-container-low flex items-center gap-2 font-medium cursor-pointer"
                        >
                          <ArrowRight
                            size={14}
                            weight="bold"
                            className="text-outline"
                          />
                          <span>{t('common:details', 'Details')}</span>
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Demographic & Age Badge */}
                {age !== null && (
                  <div className="flex items-center gap-2 px-2.5 py-1.5 bg-surface-container-low rounded-md mb-3.5 text-xs text-on-surface-variant">
                    <Cake size={16} className="text-brand-secondary shrink-0" />
                    <span className="font-bold">{age} yrs</span>
                    <span className="text-outline">•</span>
                    <span
                      className={`font-semibold ${
                        isEligibleJr ? 'text-brand-secondary' : 'text-outline'
                      }`}
                    >
                      {isEligibleJr ? 'Eligible Youth' : 'Senior Cohort'}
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
                    {m.isWhatsappVerified && (
                      <a
                        href={`https://wa.me/${cleanDigits}`}
                        target="_blank"
                        rel="noreferrer"
                        title={t('members:table.whatsappChat')}
                        className="p-1 rounded-sm bg-secondary-container text-success-text hover:opacity-85 transition-opacity"
                      >
                        <ChatCircleText size={15} weight="fill" />
                      </a>
                    )}
                  </div>

                  {m.email && (
                    <div className="flex items-center gap-2 text-outline py-0.5">
                      <EnvelopeSimple size={15} className="shrink-0" />
                      <span className="truncate text-on-surface font-medium">
                        {m.email}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Card Footer */}
              <div className="pt-3 border-t border-surface-container flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  {m.gender && (
                    <span
                      className="inline-flex items-center"
                      title={m.gender === 'MALE' ? 'Male' : 'Female'}
                    >
                      <GenderIcon gender={m.gender} size={15} />
                    </span>
                  )}
                  <span className="text-[11px] text-outline font-medium">
                    {m.integrationDate
                      ? formatDate(m.integrationDate, { locale: 'en-GB' })
                      : ''}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {canWrite && (
                    <Button
                      variant="custom"
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditMember(m);
                      }}
                      className="w-7 h-7 rounded-md text-outline hover:text-primary-container hover:bg-[#eddcd5] flex items-center justify-center transition-colors cursor-pointer"
                      title={t('common:edit', 'Edit')}
                    >
                      <PencilSimple size={14} weight="bold" />
                    </Button>
                  )}
                  <Button
                    variant="custom"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewMember(m.id);
                    }}
                    className="h-7 px-2.5 rounded-md bg-surface-container-low hover:bg-primary-container text-primary-container hover:text-white border border-[#e8d5cc] font-semibold text-xs transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>{t('common:details', 'Details')}</span>
                    <ArrowRight size={12} weight="bold" />
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="p-4 bg-white rounded-xl border border-surface-container-highest shadow-xs flex items-center justify-between text-xs text-outline">
          <div>
            {t('common:showingMembers', { count: members.length, total }) ||
              `Showing ${members.length} of ${total} registered members`}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="custom"
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="px-2.5 py-1 rounded-md bg-surface-container-low border border-surface-container-highest text-on-surface font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {t('common:prev') || 'Prev'}
            </Button>
            <span className="px-3 py-1 font-bold text-on-surface">
              {page} / {totalPages}
            </span>
            <Button
              variant="custom"
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="px-2.5 py-1 rounded-md bg-surface-container-low border border-surface-container-highest text-on-surface font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {t('common:next') || 'Next'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
