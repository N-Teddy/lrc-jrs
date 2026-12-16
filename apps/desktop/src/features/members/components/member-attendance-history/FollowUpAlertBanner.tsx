import { useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import { ChatCircleText, Warning } from '@phosphor-icons/react';
import type React from 'react';
import { getWhatsAppUrl } from '../../../../shared/formatting';

interface FollowUpAlertBannerProps {
  member: IUser;
  consecutiveMissed: number;
}

export const FollowUpAlertBanner: React.FC<FollowUpAlertBannerProps> = ({
  member,
  consecutiveMissed,
}) => {
  const { t } = useTranslation('members');

  return (
    <div className="bg-on-primary-container border border-peach-border-strong rounded-xl p-5 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-lg bg-error-container text-error flex items-center justify-center shrink-0 mt-0.5">
          <Warning size={22} weight="bold" />
        </div>
        <div className="flex flex-col gap-1">
          <h4 className="text-xs font-bold text-on-peach-container uppercase tracking-wider">
            {t('attendance:followUpTitle')}
          </h4>
          <p className="text-xs text-on-surface-variant leading-relaxed">
            {member.fullName} {t('attendance:followUpHasMissed')}{' '}
            <strong className="text-error">
              {consecutiveMissed > 0
                ? t('attendance:followUpConsecutive', {
                    count: consecutiveMissed,
                  })
                : t('attendance:followUpSeveral')}
            </strong>
            . {t('attendance:followUpAdvice')}
          </p>
        </div>
      </div>

      {member.phoneNumber && (
        <a
          href={getWhatsAppUrl(
            member.phoneNumber,
            t('members:attendance.followUpWhatsapp', { name: member.fullName }),
          )}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-secondary-container hover:bg-success-border text-success-text text-xs font-bold transition-all shadow-2xs shrink-0 cursor-pointer"
        >
          <ChatCircleText size={18} weight="fill" />
          <span>{t('attendance:followUpCta')}</span>
        </a>
      )}
    </div>
  );
};
