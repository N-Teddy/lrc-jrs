import {
  usePendingReviewsQuery,
  useTownContext,
  useTranslation,
} from '@jrs/client-core';
import type { Gender, IUser } from '@jrs/shared';
import { ArrowCounterClockwise, Link } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import emptyIntakeSvg from '../../../assets/illustrations/empty-intake.svg';
import { EmptyState } from '../../../components';
import { QueryErrorNotice } from '../../../components/QueryErrorNotice';
import { SortOrder } from '../../../constants/enums';
import { matchesSearch, useFilterState } from '../../../shared/filtering';
import { ApproveIntakeModal } from './intake-reviews/ApproveIntakeModal';
import { IntakeFilterToolbar } from './intake-reviews/IntakeFilterToolbar';
import { IntakeHeroCard } from './intake-reviews/IntakeHeroCard';
import { IntakeReviewCard } from './intake-reviews/IntakeReviewCard';

export interface IntakeReviewsTabProps {
  activeTownId?: string;
  activeTownName: string;
  onOpenIntakeLinksModal?: () => void;
  initialSearch?: string;
}

export const IntakeReviewsTab: React.FC<IntakeReviewsTabProps> = ({
  activeTownId,
  activeTownName,
  onOpenIntakeLinksModal,
  initialSearch,
}) => {
  const { t } = useTranslation();
  const { canSeeApplicants, canWrite } = useTownContext();

  const {
    data: pendingMembers = [],
    isLoading,
    isRefetching,
    isError,
    refetch,
  } = usePendingReviewsQuery(activeTownId, { enabled: canSeeApplicants });

  // Search & Filter State (sortOrder stays local: it is a sort, not a filter)
  const {
    search: searchQuery,
    setSearch: setSearchQuery,
    filters: { genderFilter },
    setFilter,
    reset: resetFilters,
  } = useFilterState<{ genderFilter: 'ALL' | Gender }>({
    search: initialSearch,
    filters: { genderFilter: 'ALL' },
  });
  const [sortOrder, setSortOrder] = useState<SortOrder>(SortOrder.Newest);

  const [approvingMember, setApprovingMember] = useState<IUser | null>(null);

  const submittedAt = (member: IUser) =>
    member.createdAt ? new Date(member.createdAt).getTime() : 0;
  const filteredMembers = pendingMembers
    .filter(
      (member) =>
        (genderFilter === 'ALL' || member.gender === genderFilter) &&
        [member.fullName, member.phoneNumber, member.intakeNote].some((text) =>
          matchesSearch(text, searchQuery.trim()),
        ),
    )
    .sort((a, b) =>
      sortOrder === SortOrder.Newest
        ? submittedAt(b) - submittedAt(a)
        : submittedAt(a) - submittedAt(b),
    );

  return (
    <div className="w-full flex flex-col gap-5 animate-in fade-in duration-150">
      {/* 1. Review Queue Overview Hero Card */}
      <IntakeHeroCard
        pendingCount={pendingMembers.length}
        activeTownName={activeTownName}
        onOpenIntakeLinksModal={canWrite ? onOpenIntakeLinksModal : undefined}
        onRefresh={() => refetch()}
        isLoading={isLoading}
        isRefetching={isRefetching}
      />

      {/* 2. Filter & Search Toolbar (Only rendered when there are submissions to filter) */}
      {pendingMembers.length > 0 && (
        <IntakeFilterToolbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          genderFilter={genderFilter}
          onGenderChange={(gender) => setFilter('genderFilter', gender)}
          sortOrder={sortOrder}
          onSortChange={setSortOrder}
        />
      )}

      {/* 3. Submissions List View */}
      {isLoading ? (
        <div className="py-16 text-center text-xs text-outline flex flex-col items-center gap-3 bg-white rounded-xl border border-surface-container-highest p-8 shadow-xs">
          <div className="w-7 h-7 border-2 border-primary-container/30 border-t-primary-container rounded-full animate-spin" />
          <span className="font-semibold text-on-surface-variant">
            {t('members:intake.loading')}
          </span>
        </div>
      ) : isError ? (
        <QueryErrorNotice onRetry={() => refetch()} />
      ) : pendingMembers.length === 0 ? (
        /* Empty State: Zero pending reviews (True Zero State) */
        <EmptyState
          size="lg"
          imageSrc={emptyIntakeSvg}
          badge={t('members:intake.allCaughtUpBadge')}
          title={t('members:intake.allCaughtUpTitle')}
          description={t('members:intake.allCaughtUpDescShort')}
          primaryAction={
            canWrite && onOpenIntakeLinksModal
              ? {
                  label: t('members:intake.shareLinks'),
                  icon: <Link size={16} weight="bold" />,
                  onClick: onOpenIntakeLinksModal,
                }
              : undefined
          }
        />
      ) : filteredMembers.length === 0 ? (
        /* Empty State: Search filter has no matches (Filtered Empty State) */
        <EmptyState
          size="lg"
          imageSrc={emptyIntakeSvg}
          title={t('members:intake.noMatchesTitle')}
          description={t('members:intake.noMatchesDescShort')}
          primaryAction={{
            label: t('common:clearFilters'),
            icon: <ArrowCounterClockwise size={15} weight="bold" />,
            onClick: resetFilters,
          }}
        />
      ) : (
        /* Review Submissions Cards */
        <div className="flex flex-col gap-3.5">
          {filteredMembers.map((member) => (
            <IntakeReviewCard
              key={member.id}
              member={member}
              canWrite={canWrite}
              onApprove={setApprovingMember}
            />
          ))}
        </div>
      )}

      {canWrite && approvingMember && (
        <ApproveIntakeModal
          applicant={approvingMember}
          onClose={() => setApprovingMember(null)}
        />
      )}
    </div>
  );
};
