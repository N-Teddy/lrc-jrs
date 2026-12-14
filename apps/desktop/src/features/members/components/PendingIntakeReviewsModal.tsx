import {
  usePendingReviewsQuery,
  useReviewMemberMutation,
  useTownContext,
  useTranslation,
} from '@jrs/client-core';
import { calculateAge, type IUser } from '@jrs/shared';
import {
  Calendar,
  Clock,
  PencilSimple,
  Phone,
  ShieldCheck,
  Warning,
  X,
  XCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import emptyIntakeSvg from '../../../assets/illustrations/empty-intake.svg';
import { EmptyState, UserAvatar } from '../../../components';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';
import { formatDate } from '../../../shared/dates';
import { formatCameroonPhone } from '../../../shared/formatting';
import { EditApproveIntakeModal } from './EditApproveIntakeModal';

interface PendingIntakeReviewsModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeTownId?: string;
  activeTownName: string;
}

export const PendingIntakeReviewsModal: React.FC<
  PendingIntakeReviewsModalProps
> = ({ isOpen, onClose, activeTownId, activeTownName }) => {
  const { t } = useTranslation();
  const { availableTowns = [], canWrite } = useTownContext();

  // Action State
  const [approvingMember, setApprovingMember] = useState<IUser | null>(null);
  const [rejectingMember, setRejectingMember] = useState<IUser | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  // Queries & Mutations
  const { data: pendingMembers = [], isLoading } = usePendingReviewsQuery(
    activeTownId,
    { enabled: isOpen && canWrite },
  );
  const reviewMutation = useReviewMemberMutation();

  if (!isOpen || !canWrite) return null;

  const handleStartApprove = (member: IUser) => {
    if (!canWrite) return;
    setApprovingMember(member);
    setRejectingMember(null);
    setActionError(null);
  };

  const handleConfirmApproval = async (editedData: {
    fullName: string;
    townId: string;
    phoneNumber: string;
    email?: string;
    gender: 'MALE' | 'FEMALE';
    dateOfBirth: string;
    grantAppAccess: boolean;
    reviewNotes?: string;
  }) => {
    if (!canWrite || !approvingMember) return;
    setActionError(null);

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
    } catch (err: any) {
      setActionError(
        err?.message ||
          t('members:intake.rejectError', 'Failed to reject submission.'),
      );
    }
  };

  return (
    <>
      <AppModal
        isOpen={isOpen}
        onClose={onClose}
        overlayClassName="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
        panelClassName="relative w-full max-w-[760px] my-auto bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden max-h-[90vh]"
      >
        {/* Header */}
        <div className="p-6 pb-4 flex items-start justify-between border-b border-surface-container bg-gradient-to-r from-white via-white to-surface-container-low">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-on-primary-container border border-peach-container flex items-center justify-center text-primary-container shrink-0 shadow-2xs">
              <ShieldCheck size={24} weight="duotone" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-on-surface">
                  {t('members:intake.modalTitle', 'Review Intake Submissions')}
                </h2>
                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-surface-container-low text-primary-container border border-surface-container-highest">
                  {t('members:intake.pendingCount', {
                    count: pendingMembers.length,
                    defaultValue: `${pendingMembers.length} Pending`,
                  })}
                </span>
              </div>
              <p className="text-xs text-outline">
                {t('members:intake.modalSubtitle', {
                  town: activeTownName,
                  defaultValue: `Applicants who entered their details via invitation link for ${activeTownName}. Review & approve before accepting into the directory.`,
                })}
              </p>
            </div>
          </div>
          <Button
            variant="custom"
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface transition-colors cursor-pointer"
          >
            <X size={18} />
          </Button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 flex flex-col gap-4">
          {actionError && (
            <div className="p-3.5 rounded-lg bg-error-container border border-peach-border text-error text-xs font-semibold flex items-center gap-2">
              <Warning size={18} className="shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {isLoading ? (
            <div className="py-12 text-center text-xs text-outline flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-primary-container/30 border-t-primary-container rounded-full animate-spin" />
              <span>
                {t(
                  'members:intake.checking',
                  'Checking pending submissions...',
                )}
              </span>
            </div>
          ) : pendingMembers.length === 0 ? (
            <EmptyState
              size="sm"
              imageSrc={emptyIntakeSvg}
              imageAlt="No pending submissions"
              title={t(
                'members:intake.allCaughtUpTitle',
                'No Submissions Pending Review',
              )}
              description={t(
                'members:intake.allCaughtUpDescShort',
                'All member submissions for this hub have been processed.',
              )}
            />
          ) : (
            <div className="flex flex-col gap-3">
              {pendingMembers.map((member) => {
                const age = calculateAge(member.dateOfBirth);

                return (
                  <div
                    key={member.id}
                    className="p-4 rounded-xl border border-surface-container-highest bg-white shadow-2xs hover:border-primary-container/30 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                  >
                    {/* Member Info */}
                    <div className="flex items-start gap-3.5 min-w-0">
                      <UserAvatar
                        name={member.fullName}
                        avatarUrl={member.avatarUrl}
                        size="md"
                        className="shrink-0"
                      />
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-on-surface">
                            {member.fullName}
                          </span>
                          <Button
                            variant="custom"
                            type="button"
                            onClick={() => handleStartApprove(member)}
                            className="p-1 -ml-1 rounded text-outline hover:text-success-text hover:bg-[#eaf4ec] transition-colors cursor-pointer"
                            title={t(
                              'members:intake.editProfileTooltip',
                              'Edit member self-entry details before approving',
                            )}
                          >
                            <PencilSimple size={13} weight="bold" />
                          </Button>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-on-primary-container text-primary-container border border-peach-container">
                            {t(
                              'members:intake.pendingReview',
                              'Pending Review',
                            )}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-surface-container-low text-on-surface-variant">
                            {member.gender === 'FEMALE'
                              ? t('members:intake.filterFemale', 'Female')
                              : t('members:intake.filterMale', 'Male')}{' '}
                            • {age} {t('members:intake.yearsOld', 'yrs')}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-xs text-outline flex-wrap">
                          <span className="flex items-center gap-1 font-mono text-on-surface-variant">
                            <Phone size={13} />
                            {formatCameroonPhone(member.phoneNumber)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar size={13} />
                            {t('members:intake.dob', 'DOB:')}{' '}
                            {formatDate(member.dateOfBirth)}
                          </span>
                          {member.createdAt && (
                            <span className="flex items-center gap-1 text-[11px] text-outline/80">
                              <Clock size={12} />
                              {t('members:intake.submitted', 'Submitted:')}{' '}
                              {formatDate(member.createdAt)}
                            </span>
                          )}
                        </div>

                        {member.intakeNote && (
                          <div className="mt-1 px-2.5 py-1 rounded bg-surface-container-low border border-surface-container-highest text-[11px] text-on-surface-variant">
                            <strong>
                              {t('members:intake.applicantNote', 'Note:')}
                            </strong>{' '}
                            {member.intakeNote}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <Button
                        variant="custom"
                        type="button"
                        onClick={() => {
                          setRejectingMember(member);
                          setApprovingMember(null);
                          setReviewNotes('');
                        }}
                        className="px-3 py-1.5 rounded-md border border-peach-border bg-white hover:bg-error-container text-error text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                      >
                        <X size={14} weight="bold" />
                        <span>{t('members:intake.reject', 'Reject')}</span>
                      </Button>

                      <Button
                        variant="custom"
                        type="button"
                        onClick={() => handleStartApprove(member)}
                        className="px-3.5 py-1.5 rounded-md bg-success-text hover:bg-[#223d2b] text-white text-xs font-bold shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        <PencilSimple size={14} weight="bold" />
                        <span>
                          {t('members:intake.editAndApprove', 'Edit & Approve')}
                        </span>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* REJECTION CONFIRMATION DRAWER */}
          {rejectingMember && (
            <div className="mt-2 p-4 rounded-xl bg-error-container/40 border border-peach-border flex flex-col gap-3 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-error flex items-center gap-1.5">
                  <XCircle size={16} weight="fill" />
                  {t('members:intake.rejectHeader', {
                    name: rejectingMember.fullName,
                    defaultValue: `Reject Submission for "${rejectingMember.fullName}"`,
                  })}
                </span>
                <Button
                  variant="custom"
                  type="button"
                  onClick={() => setRejectingMember(null)}
                  className="text-outline hover:text-on-surface cursor-pointer"
                >
                  <X size={15} />
                </Button>
              </div>

              <Input
                variant="default"
                size="sm"
                type="text"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder={t(
                  'members:intake.rejectNotesPlaceholder',
                  'Reason for rejection (e.g. Invalid phone number, duplicate)',
                )}
                className="bg-white"
              />

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  variant="custom"
                  type="button"
                  onClick={() => setRejectingMember(null)}
                  className="h-10 px-4 rounded-sm text-xs font-semibold text-outline hover:bg-black/5 cursor-pointer"
                >
                  {t('members:intake.cancel', 'Cancel')}
                </Button>
                <Button
                  variant="danger"
                  size="md"
                  type="button"
                  onClick={handleConfirmRejection}
                  disabled={reviewMutation.isPending}
                >
                  {reviewMutation.isPending
                    ? t('members:intake.rejecting', 'Rejecting...')
                    : t('members:intake.confirmRejection', 'Confirm Rejection')}
                </Button>
              </div>
            </div>
          )}
        </div>
      </AppModal>

      {/* DEDICATED CREATIVE MODAL FOR CANDIDATE REVIEW & EDITING */}
      <EditApproveIntakeModal
        isOpen={canWrite && Boolean(approvingMember)}
        candidate={approvingMember}
        availableTowns={availableTowns}
        isSubmitting={reviewMutation.isPending}
        onClose={() => setApprovingMember(null)}
        onConfirm={handleConfirmApproval}
      />
    </>
  );
};
