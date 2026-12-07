import {
  usePendingReviewsQuery,
  useReviewMemberMutation,
  useTownContext,
  useTranslation,
} from '@jrs/client-core';
import type { Gender, IUser } from '@jrs/shared';
import {
  ArrowCounterClockwise,
  ArrowsClockwise,
  Calendar,
  CheckCircle,
  Clock,
  Link,
  MagnifyingGlass,
  PencilSimple,
  Phone,
  UserCheck,
  Warning,
  WhatsappLogo,
  X,
  XCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import { useMemo, useState } from 'react';
import emptyIntakeSvg from '../../../assets/illustrations/empty-intake.svg';
import { EmptyState, UserAvatar } from '../../../components';
import { SortOrder } from '../../../constants/enums';
import {
  formatCameroonPhone,
  getCleanDigitsForWhatsApp,
} from '../../../shared/formatting';
import { calculateAge } from '../utils/member-ui.utils';
import { EditApproveIntakeModal } from './EditApproveIntakeModal';

export interface IntakeReviewsTabProps {
  activeTownId?: string;
  activeTownName: string;
  onOpenIntakeLinksModal?: () => void;
}

export const IntakeReviewsTab: React.FC<IntakeReviewsTabProps> = ({
  activeTownId,
  activeTownName,
  onOpenIntakeLinksModal,
}) => {
  const { t } = useTranslation();
  const { canWrite, availableTowns } = useTownContext();

  // Query & Mutation
  const {
    data: pendingMembers = [],
    isLoading,
    isRefetching,
    refetch,
  } = usePendingReviewsQuery(activeTownId);
  const reviewMutation = useReviewMemberMutation();

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'ALL' | Gender>('ALL');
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
        const nameMatch = m.fullName.toLowerCase().includes(q);
        const phoneMatch = m.phoneNumber?.toLowerCase().includes(q);
        const noteMatch = m.intakeNote?.toLowerCase().includes(q);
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
    setApprovingMember(member);
    setRejectingMember(null);
    setActionError(null);
  };

  const handleStartReject = (member: IUser) => {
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
    if (!approvingMember) return;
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
    if (!rejectingMember) return;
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
      <div className="bg-gradient-to-r from-white via-white to-surface-container-low rounded-xl border border-surface-container-highest p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-on-primary-container border border-peach-container flex items-center justify-center text-primary-container shrink-0 shadow-2xs">
            <UserCheck size={26} weight="duotone" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-on-surface tracking-tight">
                {t('members:intake.title', 'Member Self-Entry Review Queue')}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-surface-container-low text-primary-container border border-surface-container-highest">
                {t('members:intake.awaitingVerification', {
                  count: pendingMembers.length,
                  defaultValue: `${pendingMembers.length} Awaiting Verification`,
                })}
              </span>
            </div>
            <p className="text-xs text-outline max-w-2xl mt-0.5">
              {t('members:intake.subtitle', {
                town: activeTownName,
                defaultValue: `Members who submitted their details via self-entry links for ${activeTownName}. Review their info and confirm them into the active community directory.`,
              })}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 shrink-0 self-start md:self-auto">
          {onOpenIntakeLinksModal && (
            <button
              type="button"
              onClick={onOpenIntakeLinksModal}
              className="h-9 px-3.5 rounded-md bg-surface-container-low hover:bg-surface-container text-on-surface-variant border border-surface-container-highest text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
              title={t(
                'members:intake.createLinkTitle',
                'Create and manage member intake links',
              )}
            >
              <Link
                size={15}
                weight="bold"
                className="text-primary-container"
              />
              <span>{t('members:intake.createLink', 'Create Link')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isLoading || isRefetching}
            className="w-9 h-9 rounded-md bg-white hover:bg-surface-container-low border border-surface-container-highest text-outline hover:text-on-surface flex items-center justify-center transition-all shadow-2xs cursor-pointer disabled:opacity-50"
            title="Refresh review submissions list"
          >
            <ArrowsClockwise
              size={16}
              weight="bold"
              className={
                isRefetching ? 'animate-spin text-primary-container' : ''
              }
            />
          </button>
        </div>
      </div>

      {/* 2. Global Feedback / Action Error Notifications */}
      {actionError && (
        <div className="p-4 rounded-xl bg-error-container border border-peach-border text-error text-xs font-semibold flex items-center justify-between gap-3 shadow-2xs animate-in fade-in duration-150">
          <div className="flex items-center gap-2.5">
            <Warning size={20} weight="fill" className="shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="p-1 hover:bg-peach-border/30 rounded text-error cursor-pointer"
          >
            <X size={15} />
          </button>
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
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
            className="p-1 hover:bg-black/5 rounded cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* 3. Filter & Search Toolbar (Only rendered when there are submissions to filter) */}
      {pendingMembers.length > 0 && (
        <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex items-center gap-2.5 px-3.5 h-9 rounded-md bg-surface-container-low border border-surface-container-highest focus-within:ring-2 focus-within:ring-primary-container/20 focus-within:border-primary-container focus-within:bg-white transition-all w-full sm:w-80 md:w-96">
            <MagnifyingGlass
              size={16}
              className="text-outline shrink-0"
              weight="bold"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(
                'members:intake.searchPlaceholder',
                'Search applicants by name, phone, or note...',
              )}
              className="bg-transparent text-xs text-on-surface placeholder:text-outline outline-none w-full pr-6"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 text-outline hover:text-on-surface p-0.5 cursor-pointer"
                title="Clear search"
              >
                <X size={14} weight="bold" />
              </button>
            )}
          </div>

          {/* Gender & Sort Controls */}
          <div className="flex items-center gap-2 flex-wrap justify-between sm:justify-end">
            {/* Gender Filter Pills */}
            <div className="flex items-center p-1 bg-surface-container-low rounded-md border border-surface-container-highest text-xs font-semibold text-outline">
              <button
                type="button"
                onClick={() => setGenderFilter('ALL')}
                className={`px-2.5 py-1 rounded transition-all cursor-pointer ${
                  genderFilter === 'ALL'
                    ? 'bg-white text-primary-container shadow-xs font-bold'
                    : 'hover:text-on-surface'
                }`}
              >
                {t('members:intake.filterAll', 'All')}
              </button>
              <button
                type="button"
                onClick={() => setGenderFilter('MALE')}
                className={`px-2.5 py-1 rounded transition-all cursor-pointer ${
                  genderFilter === 'MALE'
                    ? 'bg-white text-primary-container shadow-xs font-bold'
                    : 'hover:text-on-surface'
                }`}
              >
                {t('members:intake.filterMale', 'Male')}
              </button>
              <button
                type="button"
                onClick={() => setGenderFilter('FEMALE')}
                className={`px-2.5 py-1 rounded transition-all cursor-pointer ${
                  genderFilter === 'FEMALE'
                    ? 'bg-white text-primary-container shadow-xs font-bold'
                    : 'hover:text-on-surface'
                }`}
              >
                {t('members:intake.filterFemale', 'Female')}
              </button>
            </div>

            {/* Sort Order Selector */}
            <div className="flex items-center p-1 bg-surface-container-low rounded-md border border-surface-container-highest text-xs font-semibold text-outline">
              <button
                type="button"
                onClick={() => setSortOrder(SortOrder.Newest)}
                className={`px-2.5 py-1 rounded transition-all cursor-pointer ${
                  sortOrder === SortOrder.Newest
                    ? 'bg-white text-primary-container shadow-xs font-bold'
                    : 'hover:text-on-surface'
                }`}
              >
                {t('members:intake.sortNewest', 'Newest')}
              </button>
              <button
                type="button"
                onClick={() => setSortOrder(SortOrder.Oldest)}
                className={`px-2.5 py-1 rounded transition-all cursor-pointer ${
                  sortOrder === SortOrder.Oldest
                    ? 'bg-white text-primary-container shadow-xs font-bold'
                    : 'hover:text-on-surface'
                }`}
              >
                {t('members:intake.sortOldest', 'Oldest')}
              </button>
            </div>
          </div>
        </div>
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
            onOpenIntakeLinksModal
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
            onClick: () => {
              setSearchQuery('');
              setGenderFilter('ALL');
            },
          }}
        />
      ) : (
        /* Review Submissions Cards */
        <div className="flex flex-col gap-3.5">
          {filteredMembers.map((member) => {
            const age = calculateAge(member.dateOfBirth);
            const formattedPhone = formatCameroonPhone(member.phoneNumber);
            const cleanDigits = getCleanDigitsForWhatsApp(member.phoneNumber);
            const isApproving = approvingMember?.id === member.id;
            const isRejecting = rejectingMember?.id === member.id;

            return (
              <div
                key={member.id}
                className="p-5 rounded-xl border border-surface-container-highest bg-white shadow-2xs hover:border-primary-container/30 transition-all flex flex-col gap-3.5"
              >
                {/* Main Applicant Info & Action Buttons */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  {/* Avatar & Identification */}
                  <div className="flex items-start gap-3.5 min-w-0">
                    <UserAvatar
                      name={member.fullName}
                      avatarUrl={member.avatarUrl}
                      size="lg"
                      className="shrink-0"
                    />
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-on-surface">
                          {member.fullName}
                        </span>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => handleStartApprove(member)}
                            className="p-1 rounded text-outline hover:text-primary-container hover:bg-surface-container-low transition-colors cursor-pointer"
                            title={t(
                              'members:intake.editCandidateDetails',
                              'Edit member self-entry details before approving',
                            )}
                            aria-label="Edit member details"
                          >
                            <PencilSimple size={13} weight="bold" />
                          </button>
                        )}
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-on-primary-container text-primary-container border border-peach-container">
                          {t('members:intake.pendingReview', 'Pending Review')}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-surface-container-low text-on-surface-variant border border-surface-container-highest">
                          {member.gender === 'FEMALE'
                            ? t('members:intake.filterFemale', 'Female')
                            : t('members:intake.filterMale', 'Male')}
                          {age !== null
                            ? ` • ${age} ${t('members:intake.yearsOld', 'yrs')}`
                            : ''}
                        </span>
                      </div>

                      {/* Contact & Date Demographics Strip */}
                      <div className="flex items-center gap-3.5 text-xs text-outline flex-wrap mt-0.5">
                        {member.phoneNumber && (
                          <div className="flex items-center gap-1.5 font-mono text-on-surface-variant">
                            <Phone size={13} className="text-outline" />
                            <span>{formattedPhone}</span>
                            {cleanDigits && (
                              <a
                                href={`https://wa.me/${cleanDigits}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-whatsapp hover:text-whatsapp-dark ml-1 font-sans text-[11px] font-semibold cursor-pointer"
                                title="Open WhatsApp chat to verify applicant"
                              >
                                <WhatsappLogo size={14} weight="fill" />
                                <span>WhatsApp</span>
                              </a>
                            )}
                          </div>
                        )}

                        {member.dateOfBirth && (
                          <span className="flex items-center gap-1">
                            <Calendar size={13} />
                            {t('members:intake.dob', 'DOB:')}{' '}
                            {new Date(member.dateOfBirth).toLocaleDateString()}
                          </span>
                        )}

                        {member.createdAt && (
                          <span className="flex items-center gap-1 text-[11px] text-outline">
                            <Clock size={12} />
                            {t('members:intake.submitted', 'Submitted:')}{' '}
                            {new Date(member.createdAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Primary Review Action Buttons */}
                  {canWrite ? (
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => handleStartReject(member)}
                        className={`px-3 py-1.5 rounded-md border text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          isRejecting
                            ? 'bg-error text-white border-error'
                            : 'border-peach-border bg-white hover:bg-error-container text-error'
                        }`}
                      >
                        <X size={14} weight="bold" />
                        <span>{t('members:intake.reject', 'Reject')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStartApprove(member)}
                        className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs ${
                          isApproving
                            ? 'bg-[#1b3123] text-white border border-[#1b3123]'
                            : 'bg-success-text hover:bg-[#223d2b] text-white'
                        }`}
                        title="Edit member details, change town, grant app access, and validate"
                      >
                        <PencilSimple size={14} weight="bold" />
                        <span>
                          {t(
                            'members:intake.editAndApprove',
                            'Edit & Validate',
                          )}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <span className="px-2.5 py-1 rounded text-[11px] font-bold bg-surface-container-low text-outline border border-surface-container-highest self-end sm:self-center">
                      {t('members:intake.readOnlyHub', 'Read-Only Hub')}
                    </span>
                  )}
                </div>

                {/* Intake Note Callout (if submitted by prospective member) */}
                {member.intakeNote && (
                  <div className="px-3.5 py-2 rounded-lg bg-surface-container-low border border-surface-container-highest text-xs text-on-surface-variant flex items-start gap-2">
                    <span className="font-bold text-primary-container shrink-0">
                      {t('members:intake.applicantNote', 'Applicant Note:')}
                    </span>
                    <span className="italic">"{member.intakeNote}"</span>
                  </div>
                )}

                {/* REJECTION CONFIRMATION INLINE DRAWER */}
                {isRejecting && (
                  <div className="p-4 rounded-xl bg-error-container/40 border border-peach-border flex flex-col gap-3.5 animate-in fade-in slide-in-from-top-1 duration-150 mt-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-error flex items-center gap-1.5">
                        <XCircle size={16} weight="fill" />
                        {t('members:intake.rejectHeader', {
                          name: member.fullName,
                          defaultValue: `Reject Intake Submission for "${member.fullName}"`,
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={handleCancelAction}
                        className="text-outline hover:text-on-surface cursor-pointer"
                      >
                        <X size={15} />
                      </button>
                    </div>

                    <input
                      type="text"
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      placeholder={t(
                        'members:intake.rejectNotesPlaceholder',
                        'Reason for rejection (e.g. Duplicate entry, unreachable phone number)',
                      )}
                      className="h-9 px-3 rounded-md bg-white border border-peach-border text-xs text-on-surface placeholder:text-outline outline-none"
                    />

                    <div className="flex items-center justify-end gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={handleCancelAction}
                        className="px-3 py-1.5 rounded text-xs font-semibold text-outline hover:bg-black/5 cursor-pointer"
                      >
                        {t('members:intake.cancel', 'Cancel')}
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmRejection}
                        disabled={reviewMutation.isPending}
                        className="px-4 py-1.5 rounded-md bg-error hover:bg-on-error-container text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-2xs"
                      >
                        {reviewMutation.isPending ? (
                          <>
                            <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                            <span>
                              {t('members:intake.rejecting', 'Rejecting...')}
                            </span>
                          </>
                        ) : (
                          <>
                            <X size={14} weight="bold" />
                            <span>
                              {t(
                                'members:intake.confirmRejection',
                                'Confirm Rejection',
                              )}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* DEDICATED CREATIVE MODAL FOR CANDIDATE REVIEW & EDITING */}
      <EditApproveIntakeModal
        isOpen={Boolean(approvingMember)}
        candidate={approvingMember}
        availableTowns={availableTowns}
        isSubmitting={reviewMutation.isPending}
        onClose={() => setApprovingMember(null)}
        onConfirm={handleConfirmApproval}
      />
    </div>
  );
};
