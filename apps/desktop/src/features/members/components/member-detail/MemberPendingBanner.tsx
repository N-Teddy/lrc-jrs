import { useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import { ArrowRight, ShieldCheck } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';

interface MemberPendingBannerProps {
  member: IUser;
  onOpenReviewQueue?: () => void;
}

export const MemberPendingBanner: React.FC<MemberPendingBannerProps> = ({
  member,
  onOpenReviewQueue,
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
          {onOpenReviewQueue && (
            <Button
              variant="primary"
              size="md"
              type="button"
              onClick={onOpenReviewQueue}
              className="self-start sm:self-auto"
            >
              <span>
                {t('members:intake.goToReviewQueue', 'Go to Review Queue')}
              </span>
              <ArrowRight size={14} weight="bold" />
            </Button>
          )}
        </div>
      )}
    </>
  );
};
