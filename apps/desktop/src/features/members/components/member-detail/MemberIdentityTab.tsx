import { toast, useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import {
  Check,
  Copy,
  Key,
  ShieldCheck,
  WhatsappLogo,
} from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { formatCameroonPhone } from '../../../../shared/formatting';

interface MemberIdentityTabProps {
  member: IUser;
  hasAppAccess: boolean;
  isRevoked: boolean;
  canManageMember: boolean;
  onManageAccess: (member: IUser) => void;
}

export const MemberIdentityTab: React.FC<MemberIdentityTabProps> = ({
  member,
  hasAppAccess,
  isRevoked,
  canManageMember,
  onManageAccess,
}) => {
  const { t } = useTranslation();
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const formattedPhone = formatCameroonPhone(member.phoneNumber, {
    includeCountryCode: true,
  });

  const handleCopyEmail = () => {
    if (member.email) {
      navigator.clipboard.writeText(member.email);
      setCopiedEmail(true);
      toast.success(t('common:copiedToClipboard', 'Copied to clipboard'));
      setTimeout(() => setCopiedEmail(false), 1500);
    }
  };

  const handleCopyPhone = () => {
    if (member.phoneNumber) {
      navigator.clipboard.writeText(member.phoneNumber);
      setCopiedPhone(true);
      toast.success(t('common:copiedToClipboard', 'Copied to clipboard'));
      setTimeout(() => setCopiedPhone(false), 1500);
    }
  };

  return (
    <div
      className={`grid grid-cols-1 ${hasAppAccess ? 'lg:grid-cols-3' : ''} gap-6`}
    >
      {/* Identity & Official Status */}
      <div
        className={`${hasAppAccess ? 'lg:col-span-2' : 'w-full'} flex flex-col gap-6`}
      >
        <div className="bg-white rounded-xl border border-surface-container-highest p-6 shadow-xs flex flex-col gap-5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-outline">
            {t('members:detail.identityHeader')}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
              <span className="text-outline font-medium">
                {t('members:detail.fullName')}
              </span>
              <span className="font-bold text-on-surface text-sm">
                {member.fullName}
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
              <span className="text-outline font-medium">
                {t('members:modal.gender', 'Gender')}
              </span>
              <span className="font-bold text-on-surface text-sm">
                {member.gender
                  ? t(
                      `members:gender.${member.gender.toLowerCase()}`,
                      member.gender.charAt(0) +
                        member.gender.slice(1).toLowerCase(),
                    )
                  : t('common:notRecorded', 'Not recorded')}
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
              <span className="text-outline font-medium">
                {t('members:modal.dob', 'Date of Birth')}
              </span>
              <span className="font-bold text-on-surface text-sm">
                {member.dateOfBirth
                  ? new Date(member.dateOfBirth).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })
                  : t('common:notRecorded', 'Not recorded')}
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
              <span className="text-outline font-medium">
                {t('members:modal.integrationDate', 'Integration Date')}
              </span>
              <span className="font-bold text-on-surface text-sm">
                {member.integrationDate
                  ? new Date(member.integrationDate).toLocaleDateString(
                      'en-GB',
                      {
                        month: 'long',
                        year: 'numeric',
                      },
                    )
                  : t('common:notRecorded', 'Not recorded')}
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
              <span className="text-outline font-medium">
                {t('members:table.phone', 'Phone')}
              </span>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono font-bold text-on-surface text-sm truncate">
                    {formattedPhone || '—'}
                  </span>
                  {member.isWhatsappVerified && (
                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[10px] font-bold bg-secondary-container text-success-text border border-success-border shrink-0"
                      title="WhatsApp"
                    >
                      <WhatsappLogo size={12} weight="fill" />
                      <span>WhatsApp</span>
                    </span>
                  )}
                </div>
                {member.phoneNumber && (
                  <button
                    type="button"
                    onClick={handleCopyPhone}
                    className="text-outline hover:text-primary-container transition-colors cursor-pointer shrink-0"
                    title={
                      copiedPhone
                        ? t('common:copied', 'Copied!')
                        : t('members:detail.copyPhone', 'Copy phone')
                    }
                  >
                    {copiedPhone ? (
                      <Check
                        size={14}
                        className="text-brand-secondary"
                        weight="bold"
                      />
                    ) : (
                      <Copy size={14} />
                    )}
                  </button>
                )}
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
              <span className="text-outline font-medium">
                {t('members:detail.emailAddress')}
              </span>
              <div className="flex items-center justify-between">
                <span className="font-medium text-on-surface truncate">
                  {member.email || t('common:none', 'None')}
                </span>
                {member.email && (
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="text-outline hover:text-primary-container transition-colors cursor-pointer"
                    title={
                      copiedEmail
                        ? t('common:copied', 'Copied!')
                        : t('members:detail.copyEmail')
                    }
                  >
                    <Copy size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Account Portal Credentials Side Card (Only for members with app access) */}
      {hasAppAccess && (
        <div className="flex flex-col gap-6">
          <div className="bg-white rounded-xl border border-surface-container-highest p-6 shadow-xs flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <ShieldCheck size={20} className="text-primary-container" />
              <h3 className="text-sm font-bold text-on-surface">
                {t('members:detail.credentials')}
              </h3>
            </div>

            <div className="flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-surface-container">
                <span className="text-outline">
                  {t('members:detail.portalAccount')}
                </span>
                <span
                  className={`font-bold ${
                    hasAppAccess && !isRevoked
                      ? 'text-brand-secondary'
                      : 'text-outline'
                  }`}
                >
                  {hasAppAccess && !isRevoked
                    ? t('members:detail.granted')
                    : t('members:detail.notGranted')}
                </span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-surface-container">
                <span className="text-outline">
                  {t('members:detail.accountStatus')}
                </span>
                <span
                  className={`font-bold ${
                    isRevoked
                      ? 'text-error'
                      : hasAppAccess
                        ? 'text-brand-secondary'
                        : 'text-outline'
                  }`}
                >
                  {isRevoked
                    ? t('members:detail.suspended')
                    : hasAppAccess
                      ? t('members:detail.active')
                      : t('members:detail.notGranted')}
                </span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-surface-container">
                <span className="text-outline">
                  {t('members:detail.registeredOn')}
                </span>
                <span className="font-medium text-on-surface">
                  {member.createdAt
                    ? new Date(member.createdAt).toLocaleDateString('en-GB')
                    : '—'}
                </span>
              </div>
            </div>

            {canManageMember && (
              <button
                type="button"
                onClick={() => onManageAccess(member)}
                className="w-full mt-2 py-2.5 px-4 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest text-primary-container text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Key size={16} />
                <span>{t('members:table.manageAccess')}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
