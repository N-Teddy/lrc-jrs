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
} from '@jrs/client-core';
import type {
  ICreateMemberDto,
  IUpdateMemberDto,
  IUser,
  UserRole,
} from '@jrs/shared';
import { ShieldCheck, UserCheck, Users } from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useState } from 'react';
import { SegmentedTabs } from '../../../components/SegmentedTabs';
import {
  MemberDetailTab,
  MemberSubTab,
  TableGridViewMode,
  ViewMode,
} from '../../../constants/enums';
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
}

export const MembersFeature: React.FC<MembersFeatureProps> = ({
  initialSubTab = MemberSubTab.Directory,
  initialMemberId,
}) => {
  const { t } = useTranslation(['members', 'access', 'common']);
  const { user } = useAuth();
  const { activeTown, activeTownId } = useTownContext();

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
      setSelectedMember(initialMemberId ? { id: initialMemberId } : null);
    }
  }, [initialMemberId]);

  // Filter & View State
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const [isJrOnly, setIsJrOnly] = useState(false);
  const [viewMode, setViewMode] = useState<TableGridViewMode>(ViewMode.Table);
  const [page, setPage] = useState(1);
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
  );

  const queryParams = {
    townId: activeTownId || undefined,
    role: roleFilter !== 'all' ? (roleFilter as UserRole) : undefined,

    isJr: isJrOnly ? true : undefined,
    search: search.trim() ? search.trim() : undefined,
    page,
    limit,
  };

  const { data: membersData, isLoading: isMembersLoading } =
    useMembersQuery(queryParams);

  // Mutations
  const createMemberMutation = useCreateMemberMutation();
  const updateMemberMutation = useUpdateMemberMutation();
  const updateAccessMutation = useUpdateMemberAccessMutation();
  const deleteMemberMutation = useDeleteMemberMutation();

  const isCurrentUserAp = user?.role === 'AP';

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

  const handleConfirmDelete = async (id: string) => {
    await deleteMemberMutation.mutateAsync(id);
    if (selectedMember?.id === id) {
      setSelectedMember(null);
    }
  };

  const members = membersData?.items ?? [];
  const total = membersData?.total ?? members.length;

  const handleClearFilters = () => {
    setSearch('');
    setRoleFilter('all');
    setIsJrOnly(false);
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    search.trim() || roleFilter !== 'all' || isJrOnly,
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
          {/* 1. Header & Subtab Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-surface-container">
            <div className="flex flex-col gap-0.5">
              <h1 className="text-xl sm:text-2xl font-bold text-on-surface tracking-tight">
                {activeSubTab === MemberSubTab.Directory
                  ? t('members:title')
                  : activeSubTab === MemberSubTab.Access
                    ? t('access:title', 'Access & Accounts Command Center')
                    : t(
                        'members:intakeReviewsTitle',
                        'Member Self-Entry Reviews',
                      )}
              </h1>
              <p className="text-xs text-outline">
                {activeSubTab === MemberSubTab.Directory
                  ? t(
                      'members:directorySubtitle',
                      'Directory roster, demographic profiles, and status records',
                    )
                  : activeSubTab === MemberSubTab.Access
                    ? t(
                        'access:subtitle',
                        'Manage member platform onboarding, temporary passwords, security freezes, and hub jurisdictions',
                      )
                    : t('members:intakeReviewsSubtitle', {
                        town: activeTown ? activeTown.name : 'this Hub',
                        defaultValue:
                          'Review and verify member details submitted through self-entry links for this Hub',
                      })}
              </p>
            </div>

            {/* Subtab Switcher */}
            <SegmentedTabs
              tabs={[
                {
                  id: MemberSubTab.Directory,
                  label: t('members:directory', 'Community Directory'),
                  icon: Users,
                },
                {
                  id: MemberSubTab.Access,
                  label: t('members:accessAndAccounts', 'Access & Accounts'),
                  icon: ShieldCheck,
                },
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
                          activeClassName: 'bg-primary-container text-white',
                          inactiveClassName: 'bg-error-container text-error',
                        }
                      : undefined,
                },
              ]}
              activeId={activeSubTab}
              onChange={setActiveSubTab}
              size="sm"
              containerClassName="border-surface-container-highest p-1 rounded-lg self-start sm:self-auto shadow-2xs flex-wrap"
            />
          </div>

          {activeSubTab === MemberSubTab.Directory ? (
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
                onSearchChange={(val) => {
                  setSearch(val);
                  setPage(1);
                }}
                roleFilter={roleFilter}
                onRoleFilterChange={(role) => {
                  setRoleFilter(role);
                  setPage(1);
                }}
                isJrOnly={isJrOnly}
                onToggleJrOnly={() => {
                  setIsJrOnly(!isJrOnly);
                  setPage(1);
                }}
                viewMode={viewMode}
                onViewModeChange={(mode) => {
                  setViewMode(mode);
                  setPage(1);
                }}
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
                activeTownCode={activeTown ? activeTown.code : 'HUB'}
                activePcCount={stats?.activePcCount ?? 0}
                isSubmitting={createMemberMutation.isPending}
              />
            </>
          ) : activeSubTab === MemberSubTab.Access ? (
            <AccessFeature showHeader={false} />
          ) : (
            <IntakeReviewsTab
              activeTownId={activeTownId || undefined}
              activeTownName={activeTown ? activeTown.name : 'Hub'}
              onOpenIntakeLinksModal={() => setIsIntakeLinksModalOpen(true)}
            />
          )}
        </>
      )}

      <EditMemberModal
        isOpen={Boolean(editingMember)}
        member={editingMember}
        onClose={() => setEditingMember(null)}
        onSubmit={handleUpdateMember}
        isSubmitting={updateMemberMutation.isPending}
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
        isOpen={isIntakeLinksModalOpen}
        onClose={() => setIsIntakeLinksModalOpen(false)}
        activeTownId={activeTownId || undefined}
        activeTownName={activeTown ? activeTown.name : 'Hub'}
        activeTownCode={activeTown ? activeTown.code : 'HUB'}
      />

      <PendingIntakeReviewsModal
        isOpen={isPendingReviewsModalOpen}
        onClose={() => setIsPendingReviewsModalOpen(false)}
        activeTownId={activeTownId || undefined}
        activeTownName={activeTown ? activeTown.name : 'Hub'}
      />
    </div>
  );
};
