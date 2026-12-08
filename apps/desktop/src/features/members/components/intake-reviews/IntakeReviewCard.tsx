import { useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import {
  Calendar,
  Clock,
  PencilSimple,
  Phone,
  WhatsappLogo,
  X,
  XCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import { UserAvatar } from '../../../../components';
import { Button } from '../../../../components/Button';
import { formatDate } from '../../../../shared/dates';
import {
  formatCameroonPhone,
  getCleanDigitsForWhatsApp,
} from '../../../../shared/formatting';
import { calculateAge } from '../../utils/member-ui.utils';

interface IntakeReviewCardProps {
  member: IUser;
  canWrite: boolean;
  isApproving: boolean;
  isRejecting: boolean;
  reviewNotes: string;
  onReviewNotesChange: (value: string) => void;
  onStartApprove: (member: IUser) => void;
  onStartReject: (member: IUser) => void;
  onCancelAction: () => void;
  onConfirmRejection: () => void;
  isSubmitting: boolean;
}

export const IntakeReviewCard: React.FC<IntakeReviewCardProps> = ({
  member,
  canWrite,
  isApproving,
  isRejecting,
  reviewNotes,
  onReviewNotesChange,
  onStartApprove,
  onStartReject,
  onCancelAction,
  onConfirmRejection,
  isSubmitting,
}) => {
  const { t } = useTranslation();
  const age = calculateAge(member.dateOfBirth);
  const formattedPhone = formatCameroonPhone(member.phoneNumber);
  const cleanDigits = getCleanDigitsForWhatsApp(member.phoneNumber);

  return (
    <div className="p-5 rounded-xl border border-surface-container-highest bg-white shadow-2xs hover:border-primary-container/30 transition-all flex flex-col gap-3.5">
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
                <Button
                  variant="custom"
                  type="button"
                  onClick={() => onStartApprove(member)}
                  className="p-1 rounded text-outline hover:text-primary-container hover:bg-surface-container-low transition-colors cursor-pointer"
                  title={t(
                    'members:intake.editCandidateDetails',
                    'Edit member self-entry details before approving',
                  )}
                  aria-label={t(
                    'members:intake.editDetails',
                    'Edit member details',
                  )}
                >
                  <PencilSimple size={13} weight="bold" />
                </Button>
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
                      title={t(
                        'members:intake.whatsappVerifyTitle',
                        'Open WhatsApp chat to verify applicant',
                      )}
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
                  {formatDate(member.dateOfBirth)}
                </span>
              )}

              {member.createdAt && (
                <span className="flex items-center gap-1 text-[11px] text-outline">
                  <Clock size={12} />
                  {t('members:intake.submitted', 'Submitted:')}{' '}
                  {formatDate(member.createdAt)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Primary Review Action Buttons */}
        {canWrite ? (
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <Button
              variant="custom"
              type="button"
              onClick={() => onStartReject(member)}
              className={`px-3 py-1.5 rounded-md border text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                isRejecting
                  ? 'bg-error text-white border-error'
                  : 'border-peach-border bg-white hover:bg-error-container text-error'
              }`}
            >
              <X size={14} weight="bold" />
              <span>{t('members:intake.reject', 'Reject')}</span>
            </Button>

            <Button
              variant="custom"
              type="button"
              onClick={() => onStartApprove(member)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs ${
                isApproving
                  ? 'bg-[#1b3123] text-white border border-[#1b3123]'
                  : 'bg-success-text hover:bg-[#223d2b] text-white'
              }`}
              title={t(
                'members:intake.editApproveTitle',
                'Edit member details, change town, grant app access, and validate',
              )}
            >
              <PencilSimple size={14} weight="bold" />
              <span>
                {t('members:intake.editAndApprove', 'Edit & Validate')}
              </span>
            </Button>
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
            <Button
              variant="custom"
              type="button"
              onClick={onCancelAction}
              className="text-outline hover:text-on-surface cursor-pointer"
            >
              <X size={15} />
            </Button>
          </div>

          <input
            type="text"
            value={reviewNotes}
            onChange={(e) => onReviewNotesChange(e.target.value)}
            placeholder={t(
              'members:intake.rejectNotesPlaceholder',
              'Reason for rejection (e.g. Duplicate entry, unreachable phone number)',
            )}
            className="h-9 px-3 rounded-md bg-white border border-peach-border text-xs text-on-surface placeholder:text-outline outline-none"
          />

          <div className="flex items-center justify-end gap-2 pt-0.5">
            <Button
              variant="custom"
              type="button"
              onClick={onCancelAction}
              className="px-3 py-1.5 rounded text-xs font-semibold text-outline hover:bg-black/5 cursor-pointer"
            >
              {t('members:intake.cancel', 'Cancel')}
            </Button>
            <Button
              variant="danger"
              size="md"
              type="button"
              onClick={onConfirmRejection}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span>{t('members:intake.rejecting', 'Rejecting...')}</span>
                </>
              ) : (
                <>
                  <X size={14} weight="bold" />
                  <span>
                    {t('members:intake.confirmRejection', 'Confirm Rejection')}
                  </span>
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
