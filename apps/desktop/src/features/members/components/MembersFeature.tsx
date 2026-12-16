import {
  useAuth,
  useMemberStatsQuery,
  useMembersQuery,
  usePendingReviewsQuery,
  useTownContext,
  useTranslation,
} from '@jrs/client-core';
import type { UserRole } from '@jrs/shared';
import { ShieldCheck, UserCheck, UserPlus, Users } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import emptyMembersImg from '../../../assets/illustrations/empty-members.jpg';
import { PageHeader } from '../../../components/PageHeader';
import { RecordList } from '../../../components/RecordList';
import { SegmentedTabs } from '../../../components/SegmentedTabs';
import {
  MemberDetailTab,
  MemberSubTab,
  TableGridViewMode,
  ViewMode,
} from '../../../constants/enums';
import { useFilterState } from '../../../shared/filtering';
import { AccessFeature } from '../../access';
import { useMemberActions } from '../hooks/use-member-actions';
import { IntakeLinksModal } from './IntakeLinksModal';
import { IntakeReviewsTab } from './IntakeReviewsTab';
import { MemberCard } from './MemberCard';
import { MemberDetailPage } from './MemberDetailPage';
import { MemberFilterToolbar } from './MemberFilterToolbar';
import { MemberFormModal } from './MemberFormModal';
import { MemberStatsOverview } from './MemberStatsOverview';
import { MemberTableRow } from './MemberTableRow';

export interface MembersFeatureProps {
  initialSubTab?: MemberSubTab;
  initialMemberId?: string | null;
  initialMemberTab?: MemberDetailTab;
  initialIntakeSearch?: string;
}

export const MembersFeature: React.FC<MembersFeatureProps> = ({
  initialSubTab = MemberSubTab.Directory,
  initialMemberId,
  initialMemberTab,
  initialIntakeSearch,
}) => {
  const { t } = useTranslation(['members', 'access', 'common']);
  const { user } = useAuth();
  const { activeTown, activeTownId, canRead, canWrite } = useTownContext();

  const [activeSubTab, setActiveSubTab] = useState<MemberSubTab>(initialSubTab);

  // Navigation State
  const [selectedMember, setSelectedMember] = useState<{
    id: string;
    initialTab?: MemberDetailTab;
  } | null>(
    initialMemberId
      ? { id: initialMemberId, initialTab: initialMemberTab }
      : null,
  );

  // Filter & View State
  const {
    search,
    searchQuery,
    setSearch,
    filters,
    setFilter,
    viewMode,
    setViewMode,
    page,
    setPage,
    reset: handleClearFilters,
    isFilterActive,
  } = useFilterState<
    { roleFilter: string; isJrOnly: boolean },
    TableGridViewMode
  >({
    filters: { roleFilter: 'all', isJrOnly: false },
    viewMode: ViewMode.Table,
  });
  const { roleFilter, isJrOnly } = filters;
  const limit = viewMode === ViewMode.Grid ? 12 : 10;

  // Modals State
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isIntakeLinksModalOpen, setIsIntakeLinksModalOpen] = useState(false);
  const { actions, dialogs } = useMemberActions();

  // Queries
  const { data: stats, isLoading: isStatsLoading } = useMemberStatsQuery(
    activeTownId || undefined,
  );

  const { data: pendingReviews = [] } = usePendingReviewsQuery(
    activeTownId || undefined,
    { enabled: canRead && Boolean(user && ['AP', 'PC'].includes(user.role)) },
  );

  const queryParams = {
    townId: activeTownId || undefined,
    role: roleFilter !== 'all' ? (roleFilter as UserRole) : undefined,
    isJr: isJrOnly ? true : undefined,
    search: searchQuery,
    page,
    limit,
  };

  const membersQuery = useMembersQuery(queryParams);

  const canViewAccessTab = user?.role === 'AP' || user?.role === 'PC';
  const visibleSubTab =
    (activeSubTab === MemberSubTab.Access && !canViewAccessTab) ||
    (activeSubTab === MemberSubTab.Reviews && !canRead)
      ? MemberSubTab.Directory
      : activeSubTab;

  const openMember = (id: string, tab?: MemberDetailTab) =>
    setSelectedMember({ id, initialTab: tab });

  const hasActiveFilters = Boolean(
    search.trim() || isFilterActive('roleFilter') || isFilterActive('isJrOnly'),
  );

  return (
    <div className="w-full flex flex-col gap-6">
      {selectedMember ? (
        <MemberDetailPage
          memberId={selectedMember.id}
          initialTab={selectedMember.initialTab}
          onBack={() => setSelectedMember(null)}
          onOpenReviewQueue={
            canRead
              ? () => {
                  setSelectedMember(null);
                  setActiveSubTab(MemberSubTab.Reviews);
                }
              : undefined
          }
        />
      ) : (
        <>
          {/* 1. Header & Subtab Bar */}
          <PageHeader
            title={
              visibleSubTab === MemberSubTab.Directory
                ? t('members:title')
                : visibleSubTab === MemberSubTab.Access
                  ? t('access:title')
                  : t('members:intakeReviewsTitle')
            }
            subtitle={
              visibleSubTab === MemberSubTab.Directory
                ? t('members:directorySubtitle')
                : visibleSubTab === MemberSubTab.Access
                  ? t('access:subtitle')
                  : t('members:intakeReviewsSubtitle', {
                      town: activeTown?.name ?? t('common:country'),
                    })
            }
            actions={
              /* Subtab Switcher */
              <SegmentedTabs
                tabs={[
                  {
                    id: MemberSubTab.Directory,
                    label: t('members:directory'),
                    icon: Users,
                  },
                  ...(canViewAccessTab
                    ? [
                        {
                          id: MemberSubTab.Access,
                          label: t('members:accessAndAccounts'),
                          icon: ShieldCheck,
                        },
                      ]
                    : []),
                  ...(canRead
                    ? [
                        {
                          id: MemberSubTab.Reviews,
                          label: t('members:intakeRegistrationReview'),
                          icon: UserCheck,
                          badge:
                            pendingReviews.length > 0
                              ? {
                                  content: pendingReviews.length,
                                  activeClassName:
                                    'bg-primary-container text-white',
                                  inactiveClassName:
                                    'bg-error-container text-error',
                                }
                              : undefined,
                        },
                      ]
                    : []),
                ]}
                activeId={visibleSubTab}
                onChange={(tab) => {
                  if (
                    (tab !== MemberSubTab.Access || canViewAccessTab) &&
                    (tab !== MemberSubTab.Reviews || canRead)
                  ) {
                    setActiveSubTab(tab);
                  }
                }}
                size="sm"
                containerClassName="border-surface-container-highest p-1 rounded-sm self-start sm:self-auto shadow-2xs flex-wrap"
              />
            }
          />

          {visibleSubTab === MemberSubTab.Directory ? (
            <>
              {/* 2. Top Metric Cards */}
              <MemberStatsOverview
                stats={stats}
                isLoading={isStatsLoading}
                hubName={activeTown?.name ?? t('common:country')}
              />

              {/* 3. Filter Toolbar */}
              <MemberFilterToolbar
                search={search}
                onSearchChange={setSearch}
                roleFilter={roleFilter}
                onRoleFilterChange={(role) => setFilter('roleFilter', role)}
                isJrOnly={isJrOnly}
                onToggleJrOnly={() => setFilter('isJrOnly', !isJrOnly)}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                onOpenRegisterModal={() => setIsRegisterModalOpen(true)}
                pendingReviewsCount={pendingReviews.length}
                onOpenPendingReviewsModal={() =>
                  setActiveSubTab(MemberSubTab.Reviews)
                }
              />

              {/* 4. Directory View (Table or Grid) */}
              <RecordList
                query={membersQuery}
                page={page}
                limit={limit}
                onPageChange={setPage}
                view={viewMode}
                columns={[
                  t('members:table.member'),
                  t('members:table.role'),
                  t('members:table.contactChannel'),
                  t('common:actions'),
                ]}
                renderRow={(member) => (
                  <MemberTableRow
                    member={member}
                    actions={actions}
                    onViewMember={openMember}
                  />
                )}
                renderCard={(member) => (
                  <MemberCard
                    member={member}
                    actions={actions}
                    onViewMember={openMember}
                  />
                )}
                image={emptyMembersImg}
                empty={{
                  title: t('members:table.directoryEmpty'),
                  description: t('members:table.directoryEmptyDesc'),
                  action: canWrite
                    ? {
                        label: t('members:actions.registerMember'),
                        icon: <UserPlus size={16} weight="bold" />,
                        onClick: () => setIsRegisterModalOpen(true),
                      }
                    : undefined,
                }}
                noMatch={{
                  title: t('members:table.noFilterMatches'),
                  description: t('members:table.noFilterMatchesDesc'),
                }}
                onClearFilters={
                  hasActiveFilters ? handleClearFilters : undefined
                }
              />

              {/* 5. Modals */}
              {isRegisterModalOpen && (
                <MemberFormModal
                  onClose={() => setIsRegisterModalOpen(false)}
                />
              )}
            </>
          ) : visibleSubTab === MemberSubTab.Access ? (
            <AccessFeature />
          ) : (
            <IntakeReviewsTab
              activeTownId={activeTownId || undefined}
              activeTownName={activeTown?.name ?? t('common:country')}
              initialSearch={initialIntakeSearch}
              onOpenIntakeLinksModal={
                canWrite ? () => setIsIntakeLinksModalOpen(true) : undefined
              }
            />
          )}
        </>
      )}

      {dialogs}

      {canWrite && isIntakeLinksModalOpen && (
        <IntakeLinksModal
          onClose={() => setIsIntakeLinksModalOpen(false)}
          townId={activeTownId || undefined}
          townName={activeTown?.name ?? t('common:country')}
          townCode={activeTown ? activeTown.code : 'HUB'}
        />
      )}
    </div>
  );
};
