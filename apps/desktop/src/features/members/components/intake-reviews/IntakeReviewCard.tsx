import { useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import {
  Calendar,
  Clock,
  PencilSimple,
  Phone,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { UserAvatar } from '../../../../components';
import { Button } from '../../../../components/Button';
import { calculateAge, formatDate } from '../../../../shared/dates';
import {
  formatCameroonPhone,
  getWhatsAppUrl,
} from '../../../../shared/formatting';
import { RejectIntakeForm } from './RejectIntakeForm';

interface IntakeReviewCardProps {
  member: IUser;
  canWrite: boolean;
  onApprove: (member: IUser) => void;
}

export const IntakeReviewCard: React.FC<IntakeReviewCardProps> = ({
  member,
  canWrite,
  onApprove,
}) => {
  const { t } = useTranslation();
  const [isRejecting, setIsRejecting] = useState(false);
  const age = calculateAge(member.dateOfBirth);
  const formattedPhone = formatCameroonPhone(member.phoneNumber);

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
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-on-primary-container text-primary-container border border-peach-container">
                {t('members:intake.pendingReview')}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-surface-container-low text-on-surface-variant border border-surface-container-highest">
                {member.gender === 'FEMALE'
                  ? t('members:gender.female')
                  : member.gender === 'MALE'
                    ? t('members:gender.male')
                    : t('members:intake.genderUnknown')}
                {age !== null
                  ? ` • ${age} ${t('members:intake.yearsOld')}`
                  : ''}
              </span>
            </div>

            {/* Contact & Date Demographics Strip */}
            <div className="flex items-center gap-3.5 text-xs text-outline flex-wrap mt-0.5">
              {member.phoneNumber && (
                <div className="flex items-center gap-1.5 font-mono text-on-surface-variant">
                  <Phone size={13} className="text-outline" />
                  <span>{formattedPhone}</span>
                  {formattedPhone && (
                    <a
                      href={getWhatsAppUrl(member.phoneNumber)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-whatsapp hover:text-whatsapp-dark ml-1 font-sans text-[11px] font-semibold cursor-pointer"
                      title={t('members:intake.whatsappVerifyTitle')}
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
                  {t('members:intake.dob')} {formatDate(member.dateOfBirth)}
                </span>
              )}

              {member.createdAt && (
                <span className="flex items-center gap-1 text-[11px] text-outline">
                  <Clock size={12} />
                  {t('members:intake.submitted')} {formatDate(member.createdAt)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Primary Review Action Buttons */}
        {canWrite ? (
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <Button
              variant="dangerOutline"
              onClick={() => setIsRejecting(!isRejecting)}
              aria-expanded={isRejecting}
            >
              <X size={14} weight="bold" />
              <span>{t('members:intake.reject')}</span>
            </Button>
            <Button onClick={() => onApprove(member)}>
              <PencilSimple size={14} weight="bold" />
              <span>{t('members:intake.editAndApprove')}</span>
            </Button>
          </div>
        ) : (
          <span className="px-2.5 py-1 rounded text-[11px] font-bold bg-surface-container-low text-outline border border-surface-container-highest self-end sm:self-center">
            {t('members:intake.readOnlyHub')}
          </span>
        )}
      </div>

      {/* Intake Note Callout (if submitted by prospective member) */}
      {member.intakeNote && (
        <div className="px-3.5 py-2 rounded-lg bg-surface-container-low border border-surface-container-highest text-xs text-on-surface-variant flex items-start gap-2">
          <span className="font-bold text-primary-container shrink-0">
            {t('members:intake.applicantNote')}
          </span>
          <span className="italic">"{member.intakeNote}"</span>
        </div>
      )}

      {isRejecting && (
        <RejectIntakeForm
          applicant={member}
          onCancel={() => setIsRejecting(false)}
        />
      )}
    </div>
  );
};
