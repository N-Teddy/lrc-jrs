import {
  usePendingReviewsQuery,
  useReviewMemberMutation,
  useTownContext,
  useTranslation,
} from '@jrs/client-core';
import type { Gender, IUser } from '@jrs/shared';
import {
  ArrowCounterClockwise,
  CheckCircle,
  Link,
  Warning,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import emptyIntakeSvg from '../../../assets/illustrations/empty-intake.svg';
import { EmptyState } from '../../../components';
import { Button } from '../../../components/Button';
import { SortOrder } from '../../../constants/enums';
import { matchesSearch, useFilterState } from '../../../shared/filtering';
import { EditApproveIntakeModal } from './EditApproveIntakeModal';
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
  const { canRead, canWrite, availableTowns } = useTownContext();

  // Query & Mutation
  const {
    data: pendingMembers = [],
    isLoading,
    isRefetching,
    refetch,
  } = usePendingReviewsQuery(activeTownId, { enabled: canRead });
  const reviewMutation = useReviewMemberMutation();

  // Search & Filter State (sortOrder stays local: it is a sort, not a filter)
  const {
    search: searchQuery,
    setSearch: setSearchQuery,
    filters: { genderFilter },
    setFilter: setGenderFilterWrapped,
    reset: resetFilters,
  } = useFilterState<{ genderFilter: 'ALL' | Gender }>({
    filters: { genderFilter: 'ALL' },
  });
  const setGenderFilter = (v: 'ALL' | Gender) =>
    setGenderFilterWrapped('genderFilter', v);
  useEffect(() => {
    if (initialSearch) setSearchQuery(initialSearch);
  }, [initialSearch, setSearchQuery]);
  const [sortOrder, setSortOrder] = useState<SortOrder>(SortOrder.Newest);

  // Action State
  const [approvingMember, setApprovingMember] = useState<IUser | null>(null);
  const [rejectingMember, setRejectingMember] = useState<IUser | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<{
    type: 'success' | 'info';
    text: string;
  } | null>(null);

  // Filtered & Sorted Members
  const filteredMembers = useMemo(() => {
    let result = [...pendingMembers];

    // 1. Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((m) => {
        const nameMatch = matchesSearch(m.fullName, q);
        const phoneMatch = matchesSearch(m.phoneNumber, q);
        const noteMatch = matchesSearch(m.intakeNote, q);
        return nameMatch || phoneMatch || noteMatch;
      });
    }

    // 2. Gender Filter
    if (genderFilter !== 'ALL') {
      result = result.filter((m) => m.gender === genderFilter);
    }

    // 3. Sort Order
    result.sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return sortOrder === SortOrder.Newest ? timeB - timeA : timeA - timeB;
    });

    return result;
  }, [pendingMembers, searchQuery, genderFilter, sortOrder]);

  // Actions
  const handleStartApprove = (member: IUser) => {
    if (!canWrite) return;
    setApprovingMember(member);
    setRejectingMember(null);
    setActionError(null);
  };

  const handleStartReject = (member: IUser) => {
    if (!canWrite) return;
    setRejectingMember(member);
    setApprovingMember(null);
    setReviewNotes('');
    setActionError(null);
  };

  const handleCancelAction = () => {
    setApprovingMember(null);
    setRejectingMember(null);
    setReviewNotes('');
    setActionError(null);
  };

  const handleConfirmApproval = async (editedData: {
    fullName: string;
    townId: string;
    phoneNumber: string;
    email?: string;
    gender: Gender;
    dateOfBirth: string;
    grantAppAccess: boolean;
    reviewNotes?: string;
  }) => {
    if (!canWrite || !approvingMember) return;
    setActionError(null);

    const targetName = editedData.fullName.trim() || approvingMember.fullName;
    try {
      await reviewMutation.mutateAsync({
        memberId: approvingMember.id,
        dto: {
          action: 'APPROVE',
          fullName: editedData.fullName.trim() || undefined,
          phoneNumber: editedData.phoneNumber.trim() || undefined,
          email: editedData.email?.trim() || undefined,
          homeTownId: editedData.townId || undefined,
          gender: editedData.gender,
          dateOfBirth: editedData.dateOfBirth || undefined,
          grantAppAccess: editedData.grantAppAccess,
          notes: editedData.reviewNotes?.trim()
            ? editedData.reviewNotes.trim()
            : undefined,
        },
      });

      setApprovingMember(null);
      setFeedbackMessage({
        type: 'success',
        text: t('members:intake.approveSuccess', {
          name: targetName,
          defaultValue: `Successfully approved "${targetName}" into Community Directory.`,
        }),
      });
      setTimeout(() => setFeedbackMessage(null), 5000);
    } catch (err: any) {
      throw new Error(
        err?.message ||
          t('members:intake.approveError', 'Failed to validate member entry.'),
      );
    }
  };

  const handleConfirmRejection = async () => {
    if (!canWrite || !rejectingMember) return;
    setActionError(null);

    const targetName = rejectingMember.fullName;
    try {
      await reviewMutation.mutateAsync({
        memberId: rejectingMember.id,
        dto: {
          action: 'REJECT',
          notes: reviewNotes.trim() ? reviewNotes.trim() : undefined,
        },
      });

      setRejectingMember(null);
      setReviewNotes('');
      setFeedbackMessage({
        type: 'info',
        text: t('members:intake.rejectSuccess', {
          name: targetName,
          defaultValue: `Rejected intake submission for "${targetName}".`,
        }),
      });
      setTimeout(() => setFeedbackMessage(null), 5000);
    } catch (err: any) {
      setActionError(
        err?.message ||
          t('members:intake.rejectError', 'Failed to reject submission.'),
      );
    }
  };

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

      {/* 2. Global Feedback / Action Error Notifications */}
      {actionError && (
        <div className="p-4 rounded-xl bg-error-container border border-peach-border text-error text-xs font-semibold flex items-center justify-between gap-3 shadow-2xs animate-in fade-in duration-150">
          <div className="flex items-center gap-2.5">
            <Warning size={20} weight="fill" className="shrink-0" />
            <span>{actionError}</span>
          </div>
          <Button
            variant="custom"
            type="button"
            onClick={() => setActionError(null)}
            className="p-1 hover:bg-peach-border/30 rounded text-error cursor-pointer"
          >
            <X size={15} />
          </Button>
        </div>
      )}

      {feedbackMessage && (
        <div
          className={`p-4 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 shadow-2xs animate-in fade-in duration-150 ${
            feedbackMessage.type === 'success'
              ? 'bg-secondary-container/30 border-success-border text-success-text'
              : 'bg-surface-container-low border-surface-container-highest text-on-surface-variant'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle size={20} weight="fill" className="shrink-0" />
            <span>{feedbackMessage.text}</span>
          </div>
          <Button
            variant="custom"
            type="button"
            onClick={() => setFeedbackMessage(null)}
            className="p-1 hover:bg-black/5 rounded cursor-pointer"
          >
            <X size={15} />
          </Button>
        </div>
      )}

      {/* 3. Filter & Search Toolbar (Only rendered when there are submissions to filter) */}
      {pendingMembers.length > 0 && (
        <IntakeFilterToolbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          genderFilter={genderFilter}
          onGenderChange={setGenderFilter}
          sortOrder={sortOrder}
          onSortChange={setSortOrder}
        />
      )}

      {/* 4. Submissions List View */}
      {isLoading ? (
        <div className="py-16 text-center text-xs text-outline flex flex-col items-center gap-3 bg-white rounded-xl border border-surface-container-highest p-8 shadow-xs">
          <div className="w-7 h-7 border-2 border-primary-container/30 border-t-primary-container rounded-full animate-spin" />
          <span className="font-semibold text-on-surface-variant">
            {t('members:intake.loading', 'Loading intake submissions...')}
          </span>
        </div>
      ) : pendingMembers.length === 0 ? (
        /* Empty State: Zero pending reviews (True Zero State) */
        <EmptyState
          size="lg"
          imageSrc={emptyIntakeSvg}
          imageAlt="No pending submissions"
          badge={t('members:intake.allCaughtUpBadge', 'All Caught Up')}
          badgeVariant="sage"
          title={t(
            'members:intake.allCaughtUpTitle',
            'All Caught Up! No Submissions Pending Review',
          )}
          description={t(
            'members:intake.allCaughtUpDescShort',
            'All member submissions for this hub have been verified.',
          )}
          primaryAction={
            canWrite && onOpenIntakeLinksModal
              ? {
                  label: t(
                    'members:intake.shareLinks',
                    'Share & Manage Intake Links',
                  ),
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
          imageAlt="No submissions match criteria"
          title={t(
            'members:intake.noMatchesTitle',
            'No submissions matched your criteria',
          )}
          description={t(
            'members:intake.noMatchesDescShort',
            'Try adjusting your search query or gender filter.',
          )}
          primaryAction={{
            label: t('members:intake.clearFilters', 'Clear Filters'),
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
              isApproving={approvingMember?.id === member.id}
              isRejecting={rejectingMember?.id === member.id}
              reviewNotes={reviewNotes}
              onReviewNotesChange={setReviewNotes}
              onStartApprove={handleStartApprove}
              onStartReject={handleStartReject}
              onCancelAction={handleCancelAction}
              onConfirmRejection={handleConfirmRejection}
              isSubmitting={reviewMutation.isPending}
            />
          ))}
        </div>
      )}

      {/* DEDICATED CREATIVE MODAL FOR CANDIDATE REVIEW & EDITING */}
      <EditApproveIntakeModal
        isOpen={canWrite && Boolean(approvingMember)}
        candidate={approvingMember}
        availableTowns={availableTowns}
        isSubmitting={reviewMutation.isPending}
        onClose={() => setApprovingMember(null)}
        onConfirm={handleConfirmApproval}
      />
    </div>
  );
};
