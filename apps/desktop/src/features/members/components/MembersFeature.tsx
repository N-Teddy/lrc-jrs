import {
  useAuth,
  useCreateMemberMutation,
  useDeleteMemberMutation,
  useMemberStatsQuery,
  useMembersQuery,
  usePendingReviewsQuery,
  useTownContext,
  useTranslation,
  useUpdateMemberAccessMutation,
  useUpdateMemberMutation,
  useUpdateMemberRoleMutation,
} from '@jrs/client-core';
import type {
  ICreateMemberDto,
  IUpdateMemberDto,
  IUpdateMemberRoleDto,
  IUser,
  UserRole,
} from '@jrs/shared';
import { ShieldCheck, UserCheck, Users } from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useState } from 'react';
import { PageHeader } from '../../../components/PageHeader';
import { SegmentedTabs } from '../../../components/SegmentedTabs';
import {
  MemberDetailTab,
  MemberSubTab,
  TableGridViewMode,
  ViewMode,
} from '../../../constants/enums';
import { useFilterState } from '../../../shared/filtering';
import { AccessFeature } from '../../access';
import { DeleteMemberDialog } from './DeleteMemberDialog';
import { EditMemberModal } from './EditMemberModal';
import { IntakeLinksModal } from './IntakeLinksModal';
import { IntakeReviewsTab } from './IntakeReviewsTab';
import { ManageAccessModal } from './ManageAccessModal';
import { MemberCardGridView } from './MemberCardGridView';
import { MemberDetailPage } from './MemberDetailPage';
import { MemberFilterToolbar } from './MemberFilterToolbar';
import { MemberStatsOverview } from './MemberStatsOverview';
import { MemberTableView } from './MemberTableView';
import { PendingIntakeReviewsModal } from './PendingIntakeReviewsModal';
import { RegisterMemberModal } from './RegisterMemberModal';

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

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // Navigation State
  const [selectedMember, setSelectedMember] = useState<{
    id: string;
    initialTab?: MemberDetailTab;
  } | null>(initialMemberId ? { id: initialMemberId } : null);

  useEffect(() => {
    if (initialMemberId !== undefined) {
      setSelectedMember(
        initialMemberId
          ? {
              id: initialMemberId,
              initialTab: initialMemberTab ?? MemberDetailTab.Identity,
            }
          : null,
      );
    }
  }, [initialMemberId, initialMemberTab]);

  // Filter & View State
  const {
    search,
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
  const [isPendingReviewsModalOpen, setIsPendingReviewsModalOpen] =
    useState(false);
  const [editingMember, setEditingMember] = useState<IUser | null>(null);
  const [accessMember, setAccessMember] = useState<IUser | null>(null);
  const [deletingMember, setDeletingMember] = useState<IUser | null>(null);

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
    search: search.trim() ? search.trim() : undefined,
    page,
    limit,
  };

  const {
    data: membersData,
    isLoading: isMembersLoading,
    isError: isMembersError,
    refetch: refetchMembers,
  } = useMembersQuery(queryParams);

  // Mutations
  const createMemberMutation = useCreateMemberMutation();
  const updateMemberMutation = useUpdateMemberMutation();
  const updateMemberRoleMutation = useUpdateMemberRoleMutation();
  const updateAccessMutation = useUpdateMemberAccessMutation();
  const deleteMemberMutation = useDeleteMemberMutation();

  const isCurrentUserAp = user?.role === 'AP';
  const canViewAccessTab = user?.role === 'AP' || user?.role === 'PC';
  const visibleSubTab =
    (activeSubTab === MemberSubTab.Access && !canViewAccessTab) ||
    (activeSubTab === MemberSubTab.Reviews && !canRead)
      ? MemberSubTab.Directory
      : activeSubTab;

  const handleCreateMember = async (dto: ICreateMemberDto | FormData) => {
    if (typeof FormData !== 'undefined' && dto instanceof FormData) {
      if (activeTownId && !dto.has('homeTownId')) {
        dto.append('homeTownId', activeTownId);
      }
      await createMemberMutation.mutateAsync(dto);
    } else {
      await createMemberMutation.mutateAsync({
        ...(dto as ICreateMemberDto),
        homeTownId: activeTownId || undefined,
      });
    }
  };

  const handleUpdateMember = async (
    id: string,
    dto: IUpdateMemberDto | FormData,
  ) => {
    await updateMemberMutation.mutateAsync({ id, dto });
  };

  const handleUpdateMemberRole = async (
    id: string,
    dto: IUpdateMemberRoleDto,
  ) => {
    await updateMemberRoleMutation.mutateAsync({ id, dto });
  };

  const handleConfirmDelete = async (id: string) => {
    await deleteMemberMutation.mutateAsync(id);
    if (selectedMember?.id === id) {
      setSelectedMember(null);
    }
  };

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
          onEdit={(m) => setEditingMember(m)}
          onManageAccess={(m) => setAccessMember(m)}
          onDelete={isCurrentUserAp ? (m) => setDeletingMember(m) : undefined}
          isCurrentUserAp={isCurrentUserAp}
        />
      ) : (
        <>
          {isMembersError && (
            <div
              role="alert"
              className="rounded-md border border-error/30 bg-error-container px-4 py-3 text-sm text-on-error-container"
            >
              {t(
                'members:loadFailed',
                membersData
                  ? 'Could not refresh members. Showing the last loaded records.'
                  : 'Members could not be loaded.',
              )}{' '}
              <button
                type="button"
                className="font-semibold underline"
                onClick={() => refetchMembers()}
              >
                {t('common:tryAgain', 'Try again')}
              </button>
            </div>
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
                  onViewMember={(id, tab) =>
                    setSelectedMember({
                      id,
                      initialTab: tab || MemberDetailTab.Identity,
                    })
                  }
                  onEditMember={(m) => setEditingMember(m)}
                  onManageAccess={(m) => setAccessMember(m)}
                  onDeleteMember={
                    isCurrentUserAp ? (m) => setDeletingMember(m) : undefined
                  }
                  isCurrentUserAp={isCurrentUserAp}
                  hasActiveFilters={hasActiveFilters}
                  onClearFilters={handleClearFilters}
                  onRegisterMember={() => setIsRegisterModalOpen(true)}
                />
              ) : (
                <MemberCardGridView
                  members={members}
                  isLoading={isMembersLoading}
                  total={total}
                  page={page}
                  limit={limit}
                  onPageChange={setPage}
                  onViewMember={(id, tab) =>
                    setSelectedMember({
                      id,
                      initialTab: tab || MemberDetailTab.Identity,
                    })
                  }
                  onEditMember={(m) => setEditingMember(m)}
                  onManageAccess={(m) => setAccessMember(m)}
                  onDeleteMember={
                    isCurrentUserAp ? (m) => setDeletingMember(m) : undefined
                  }
                  isCurrentUserAp={isCurrentUserAp}
                  hasActiveFilters={hasActiveFilters}
                  onClearFilters={handleClearFilters}
                  onRegisterMember={() => setIsRegisterModalOpen(true)}
                />
              )}

              {/* 5. Modals */}
              <RegisterMemberModal
                isOpen={isRegisterModalOpen}
                onClose={() => setIsRegisterModalOpen(false)}
                onSubmit={handleCreateMember}
                activeTownName={activeTown ? activeTown.name : 'Hub'}
                isSubmitting={createMemberMutation.isPending}
              />
            </>
          ) : visibleSubTab === MemberSubTab.Access ? (
            <AccessFeature showHeader={false} />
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

      <EditMemberModal
        isOpen={Boolean(editingMember)}
        member={editingMember}
        onClose={() => setEditingMember(null)}
        onSubmit={handleUpdateMember}
        onUpdateRole={handleUpdateMemberRole}
        canManageRoles={isCurrentUserAp}
        isSubmitting={
          updateMemberMutation.isPending || updateMemberRoleMutation.isPending
        }
      />

      <ManageAccessModal
        isOpen={Boolean(accessMember)}
        member={accessMember}
        onClose={() => setAccessMember(null)}
        onUpdateAccess={async (id, dto) => {
          await updateAccessMutation.mutateAsync({ id, dto });
        }}
      />

      <DeleteMemberDialog
        isOpen={Boolean(deletingMember)}
        member={deletingMember}
        onClose={() => setDeletingMember(null)}
        onConfirmDelete={handleConfirmDelete}
        isDeleting={deleteMemberMutation.isPending}
      />

      <IntakeLinksModal
        isOpen={canWrite && isIntakeLinksModalOpen}
        onClose={() => setIsIntakeLinksModalOpen(false)}
        activeTownId={activeTownId || undefined}
        activeTownName={activeTown ? activeTown.name : 'Hub'}
        activeTownCode={activeTown ? activeTown.code : 'HUB'}
      />

      <PendingIntakeReviewsModal
        isOpen={canWrite && isPendingReviewsModalOpen}
        onClose={() => setIsPendingReviewsModalOpen(false)}
        activeTownId={activeTownId || undefined}
        activeTownName={activeTown ? activeTown.name : 'Hub'}
      />
    </div>
  );
};
