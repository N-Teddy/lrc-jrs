import {
  useAuth,
  useMemberStatsQuery,
  useMembersQuery,
  usePendingReviewsQuery,
  useTownContext,
  useTranslation,
} from '@jrs/client-core';
import type { UserRole } from '@jrs/shared';
import { ShieldCheck, UserCheck, Users } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { PageHeader } from '../../../components/PageHeader';
import { QueryErrorNotice } from '../../../components/QueryErrorNotice';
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
import { MemberCardGridView } from './MemberCardGridView';
import { MemberDetailPage } from './MemberDetailPage';
import { MemberFilterToolbar } from './MemberFilterToolbar';
import { MemberFormModal } from './MemberFormModal';
import { MemberStatsOverview } from './MemberStatsOverview';
import { MemberTableView } from './MemberTableView';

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

  const {
    data: membersData,
    isLoading: isMembersLoading,
    isError: isMembersError,
    refetch: refetchMembers,
  } = useMembersQuery(queryParams);

  const canViewAccessTab = user?.role === 'AP' || user?.role === 'PC';
  const visibleSubTab =
    (activeSubTab === MemberSubTab.Access && !canViewAccessTab) ||
    (activeSubTab === MemberSubTab.Reviews && !canRead)
      ? MemberSubTab.Directory
      : activeSubTab;

  const openMember = (id: string, tab?: MemberDetailTab) =>
    setSelectedMember({ id, initialTab: tab });

  const members = membersData?.items ?? [];
  const total = membersData?.total ?? members.length;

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
          {isMembersError && visibleSubTab === MemberSubTab.Directory && (
            <QueryErrorNotice onRetry={() => refetchMembers()} />
          )}
          {/* 1. Header & Subtab Bar */}
          <PageHeader
            title={
              visibleSubTab === MemberSubTab.Directory
                ? t('members:title')
                : visibleSubTab === MemberSubTab.Access
                  ? t('access:title', 'Access & Accounts Command Center')
                  : t('members:intakeReviewsTitle', 'Member Self-Entry Reviews')
            }
            subtitle={
              visibleSubTab === MemberSubTab.Directory
                ? t(
                    'members:directorySubtitle',
                    'Directory roster, demographic profiles, and status records',
                  )
                : visibleSubTab === MemberSubTab.Access
                  ? t(
                      'access:subtitle',
                      'Manage member platform onboarding, temporary passwords, security freezes, and hub jurisdictions',
                    )
                  : t('members:intakeReviewsSubtitle', {
                      town: activeTown ? activeTown.name : 'this Hub',
                      defaultValue:
                        'Review and verify member details submitted through self-entry links for this Hub',
                    })
            }
            actions={
              /* Subtab Switcher */
              <SegmentedTabs
                tabs={[
                  {
                    id: MemberSubTab.Directory,
                    label: t('members:directory', 'Community Directory'),
                    icon: Users,
                  },
                  ...(canViewAccessTab
                    ? [
                        {
                          id: MemberSubTab.Access,
                          label: t(
                            'members:accessAndAccounts',
                            'Access & Accounts',
                          ),
                          icon: ShieldCheck,
                        },
                      ]
                    : []),
                  ...(canRead
                    ? [
                        {
                          id: MemberSubTab.Reviews,
                          label: t(
                            'members:intakeRegistrationReview',
                            'Member Self-Entries',
                          ),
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
                hubName={activeTown ? activeTown.name : 'Hub'}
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
              {viewMode === ViewMode.Table ? (
                <MemberTableView
                  members={members}
                  isLoading={isMembersLoading}
                  total={total}
                  page={page}
                  limit={limit}
                  onPageChange={setPage}
                  onViewMember={openMember}
                  actions={actions}
                  hasActiveFilters={hasActiveFilters}
                  onClearFilters={handleClearFilters}
                  onRegisterMember={
                    canWrite ? () => setIsRegisterModalOpen(true) : undefined
                  }
                />
              ) : (
                <MemberCardGridView
                  members={members}
                  isLoading={isMembersLoading}
                  total={total}
                  page={page}
                  limit={limit}
                  onPageChange={setPage}
                  onViewMember={openMember}
                  actions={actions}
                  hasActiveFilters={hasActiveFilters}
                  onClearFilters={handleClearFilters}
                  onRegisterMember={
                    canWrite ? () => setIsRegisterModalOpen(true) : undefined
                  }
                />
              )}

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
              activeTownName={activeTown ? activeTown.name : 'Hub'}
              initialSearch={initialIntakeSearch}
              onOpenIntakeLinksModal={
                canWrite ? () => setIsIntakeLinksModalOpen(true) : undefined
              }
            />
          )}
        </>
      )}

      {dialogs}

      <IntakeLinksModal
        isOpen={canWrite && isIntakeLinksModalOpen}
        onClose={() => setIsIntakeLinksModalOpen(false)}
        activeTownId={activeTownId || undefined}
        activeTownName={activeTown ? activeTown.name : 'Hub'}
        activeTownCode={activeTown ? activeTown.code : 'HUB'}
      />
    </div>
  );
};
