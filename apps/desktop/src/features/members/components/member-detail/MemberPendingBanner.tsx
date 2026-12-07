import { useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import { ArrowRight, ShieldCheck } from '@phosphor-icons/react';
import type React from 'react';

interface MemberPendingBannerProps {
  member: IUser;
  onBack: () => void;
}

export const MemberPendingBanner: React.FC<MemberPendingBannerProps> = ({
  member,
  onBack,
}) => {
  const { t } = useTranslation();

  return (
    <>
      {/* Pending Intake Banner */}
      {member.intakeStatus === 'PENDING_REVIEW' && (
        <div className="p-4 rounded-xl bg-gradient-to-r from-on-primary-container via-white to-white border border-peach-container shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary-container text-white flex items-center justify-center shrink-0 shadow-2xs">
              <ShieldCheck size={22} weight="fill" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-on-surface flex items-center gap-2">
                <span>
                  {t(
                    'members:intake.pendingReviewAlertTitle',
                    'Pending Member Self-Entry',
                  )}
                </span>
                <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-error-container text-error">
                  {t(
                    'members:intake.awaitingApproval',
                    'Awaiting Verification',
                  )}
                </span>
              </h4>
              <p className="text-[11px] text-outline">
                {t(
                  'members:intake.pendingReviewAlertDesc',
                  'This profile was submitted via member self-entry and is awaiting leader verification.',
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 rounded-md bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer flex items-center gap-1.5 self-start sm:self-auto"
          >
            <span>
              {t('members:intake.goToReviewQueue', 'Go to Review Queue')}
            </span>
            <ArrowRight size={14} weight="bold" />
          </button>
        </div>
      )}
    </>
  );
};
