import { toast, useTranslation } from '@jrs/client-core';
import type { IUpdateMemberAccessDto, IUser } from '@jrs/shared';
import {
  ChatCircleText,
  Copy,
  EnvelopeSimple,
  Globe,
  Key,
  LockKey,
  PaperPlaneTilt,
  Prohibit,
  X,
} from '@phosphor-icons/react';
import React, { useEffect, useState } from 'react';
import { formatCameroonPhone } from '../../../shared/formatting';

interface ManageAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  member: IUser | null;
  onUpdateAccess: (id: string, dto: IUpdateMemberAccessDto) => Promise<any>;
}

export const ManageAccessModal: React.FC<ManageAccessModalProps> = ({
  isOpen,
  onClose,
  member,
  onUpdateAccess,
}) => {
  const { t } = useTranslation(['members', 'access', 'common']);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [inviteChannel, setInviteChannel] = useState<'whatsapp' | 'email'>(
    'email',
  );
  const [preferredLanguage, setPreferredLanguage] = useState<'fr' | 'en'>('fr');

  // Update default channel and language when member changes
  useEffect(() => {
    if (member) {
      setInviteChannel(member.isWhatsappVerified ? 'whatsapp' : 'email');
      setPreferredLanguage(member.preferredLanguage || 'fr');
    }
  }, [member]);

  if (!isOpen || !member) return null;

  const hasAppAccess = member.account?.hasAppAccess ?? false;
  const isRevoked = member.account?.isAccessRevoked ?? false;
  const isActive = hasAppAccess && !isRevoked;
  const isTemporaryPassword = member.isTemporaryPassword ?? false;

  const handleResendCredentials = async () => {
    setIsSubmitting(true);
    try {
      await onUpdateAccess(member.id, {
        resendInvite: true,
        preferredLanguage,
      });
    } catch {
      // HttpService displays the localized API error.
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInviteToApp = async () => {
    setIsSubmitting(true);
    try {
      await onUpdateAccess(member.id, {
        hasAppAccess: true,
        channel: inviteChannel,
        preferredLanguage,
      });
    } catch {
      // HttpService displays the localized API error.
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async () => {
    setIsSubmitting(true);
    try {
      const nextRevoked = !isRevoked;
      await onUpdateAccess(member.id, {
        isAccessRevoked: nextRevoked,
      });
    } catch {
      // HttpService displays the localized API error.
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-text-primary/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[560px] my-auto bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 pb-4 flex items-start justify-between border-b border-surface-container">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-on-primary-container border border-peach-container flex items-center justify-center text-primary-container shrink-0">
              <Key size={24} weight="duotone" />
            </div>
            <div className="flex flex-col">
              <h2 className="text-base font-bold text-on-surface">
                {t('members:accessModal.title')}
              </h2>
              <p className="text-xs text-outline">
                {t('members:accessModal.subtitle', { name: member.fullName })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 flex flex-col gap-4">
          {/* Account Status Card */}
          <div className="p-4 rounded-xl bg-surface-container-low border border-surface-container-highest flex flex-col gap-3">
            <div className="flex items-center justify-between pb-2 border-b border-surface-container-highest">
              <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
                {t('members:accessModal.accountStatus', 'Account Status')}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm text-[11px] font-bold ${
                  isActive
                    ? 'bg-secondary-container text-success-text'
                    : 'bg-error-container text-error'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isActive ? 'bg-brand-secondary' : 'bg-error'
                  }`}
                />
                {isActive
                  ? t('members:accessModal.active', 'Active')
                  : isRevoked
                    ? t('members:accessModal.suspended', 'Suspended')
                    : t('members:accessModal.noAppAccess', 'No App Access')}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-outline text-[11px] block">
                  {t(
                    'members:accessModal.loginIdentifier',
                    'Login Identifier (Phone)',
                  )}
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="font-mono font-bold text-on-surface">
                    {formatCameroonPhone(member.phoneNumber)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(member.phoneNumber);
                      toast.success(
                        t('common:copiedToClipboard', 'Copied to clipboard'),
                      );
                    }}
                    title={t('common:copy', 'Copy')}
                    className="p-1 rounded text-outline hover:text-primary-container hover:bg-on-primary-container transition-colors cursor-pointer"
                  >
                    <Copy size={13} weight="bold" />
                  </button>
                </div>
              </div>
              <div>
                <span className="text-outline text-[11px] block">
                  {t('members:accessModal.registeredEmail', 'Registered Email')}
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="font-medium text-on-surface truncate block">
                    {member.email || t('members:accessModal.none', 'None')}
                  </span>
                  {member.email && (
                    <button
                      type="button"
                      onClick={() => {
                        if (member.email) {
                          navigator.clipboard.writeText(member.email);
                          toast.success(
                            t(
                              'common:copiedToClipboard',
                              'Copied to clipboard',
                            ),
                          );
                        }
                      }}
                      title={t('common:copy', 'Copy')}
                      className="p-1 rounded text-outline hover:text-primary-container hover:bg-on-primary-container transition-colors cursor-pointer shrink-0"
                    >
                      <Copy size={13} weight="bold" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {!hasAppAccess ? (
            <div className="p-4 rounded-xl bg-white border border-surface-container-highest flex flex-col gap-3 shadow-2xs">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-surface-container-low border border-surface-container-highest flex items-center justify-center text-primary-container shrink-0">
                  <PaperPlaneTilt size={20} weight="duotone" />
                </div>
                <div className="flex flex-col">
                  <h4 className="text-xs font-bold text-on-surface">
                    {t('members:accessModal.inviteToApp', 'Invite to App')}
                  </h4>
                  <p className="text-[11px] text-on-surface-variant mt-0.5 leading-relaxed">
                    {t(
                      'members:accessModal.inviteDesc',
                      'Grant this member access to the application and send them login credentials.',
                    )}
                  </p>
                </div>
              </div>

              {/* Preferred Language for Invitation */}
              <div className="flex flex-col gap-1.5 mt-2">
                <span className="text-[11px] font-bold text-outline flex items-center gap-1">
                  <Globe size={13} />
                  {t(
                    'members:accessModal.preferredLanguage',
                    'Preferred Language',
                  )}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPreferredLanguage('fr')}
                    className={`py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                      preferredLanguage === 'fr'
                        ? 'bg-on-primary-container text-primary-container border-peach-container'
                        : 'bg-surface-container-low text-on-surface-variant border-surface-container-highest'
                    }`}
                  >
                    <span>🇫🇷</span>
                    <span>{t('members:accessModal.french', 'Français')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreferredLanguage('en')}
                    className={`py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                      preferredLanguage === 'en'
                        ? 'bg-on-primary-container text-primary-container border-peach-container'
                        : 'bg-surface-container-low text-on-surface-variant border-surface-container-highest'
                    }`}
                  >
                    <span>🇬🇧</span>
                    <span>{t('members:accessModal.english', 'English')}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-2">
                <button
                  type="button"
                  onClick={() =>
                    member.isWhatsappVerified && setInviteChannel('whatsapp')
                  }
                  disabled={!member.isWhatsappVerified}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-xs font-bold transition-all border ${
                    inviteChannel === 'whatsapp'
                      ? 'bg-secondary-container text-success-text border-success-border'
                      : 'bg-surface-container-low text-outline border-surface-container-highest opacity-60'
                  }`}
                >
                  <ChatCircleText size={16} weight="fill" />
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => member.email && setInviteChannel('email')}
                  disabled={!member.email}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-xs font-bold transition-all border ${
                    inviteChannel === 'email'
                      ? 'bg-on-primary-container text-primary-container border-peach-container'
                      : 'bg-surface-container-low text-outline border-surface-container-highest opacity-60'
                  }`}
                >
                  <EnvelopeSimple size={16} weight="fill" />
                  Email
                </button>
              </div>

              <button
                type="button"
                disabled={
                  isSubmitting || (!member.isWhatsappVerified && !member.email)
                }
                onClick={handleInviteToApp}
                className="w-full mt-2 py-2 px-4 rounded-md bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <PaperPlaneTilt size={16} weight="bold" />
                <span>
                  {isSubmitting
                    ? t('members:accessModal.sending', 'Sending...')
                    : t(
                        'members:accessModal.sendInvitation',
                        'Send Invitation',
                      )}
                </span>
              </button>
            </div>
          ) : (
            <>
              {/* Action 1: Resend Temporary Password (Only if temp password is still active) */}
              {isTemporaryPassword && (
                <div className="p-4 rounded-xl bg-white border border-surface-container-highest flex flex-col gap-3 shadow-2xs">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-surface-container-low border border-surface-container-highest flex items-center justify-center text-primary-container shrink-0">
                      <LockKey size={20} weight="duotone" />
                    </div>
                    <div className="flex flex-col">
                      <h4 className="text-xs font-bold text-on-surface">
                        {t(
                          'members:accessModal.resendTempPassword',
                          'Generate & Resend Temporary Password',
                        )}
                      </h4>
                      <p className="text-[11px] text-on-surface-variant mt-0.5 leading-relaxed">
                        {t(
                          'members:accessModal.resendDesc',
                          "Generates a fresh single-use password valid for 48 hours and sends it immediately to the member's WhatsApp and Email address.",
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Language selector for resending */}
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-[11px] font-bold text-outline flex items-center gap-1">
                      <Globe size={13} />
                      {t(
                        'members:accessModal.preferredLanguage',
                        'Preferred Language',
                      )}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreferredLanguage('fr')}
                        className={`px-2.5 py-1 rounded text-xs font-semibold border transition-all cursor-pointer ${
                          preferredLanguage === 'fr'
                            ? 'bg-on-primary-container text-primary-container border-peach-container'
                            : 'bg-surface-container-low text-on-surface-variant border-surface-container-highest'
                        }`}
                      >
                        🇫🇷 FR
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreferredLanguage('en')}
                        className={`px-2.5 py-1 rounded text-xs font-semibold border transition-all cursor-pointer ${
                          preferredLanguage === 'en'
                            ? 'bg-on-primary-container text-primary-container border-peach-container'
                            : 'bg-surface-container-low text-on-surface-variant border-surface-container-highest'
                        }`}
                      >
                        🇬🇧 EN
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleResendCredentials}
                    className="w-full py-2 px-4 rounded-md bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <PaperPlaneTilt size={16} weight="bold" />
                    <span>
                      {isSubmitting
                        ? t(
                            'members:accessModal.resending',
                            'Dispatching credentials...',
                          )
                        : t(
                            'members:accessModal.resendAction',
                            'Resend Temporary Password',
                          )}
                    </span>
                  </button>
                </div>
              )}

              {/* Action 2: Suspend / Reactivate */}
              <div className="p-4 rounded-xl bg-white border border-surface-container-highest flex flex-col gap-3 shadow-2xs">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                      !isRevoked
                        ? 'bg-error-container text-error border-peach-border'
                        : 'bg-secondary-container text-success-text border-success-border'
                    }`}
                  >
                    <Prohibit size={20} weight="bold" />
                  </div>
                  <div className="flex flex-col">
                    <h4 className="text-xs font-bold text-on-surface">
                      {t(
                        'members:accessModal.suspendTitle',
                        'Account Suspension & Status',
                      )}
                    </h4>
                    <p className="text-[11px] text-on-surface-variant mt-0.5 leading-relaxed">
                      {t(
                        'members:accessModal.suspendDesc',
                        'Temporarily lock portal access without deleting the registry profile.',
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleToggleActive}
                  className={`w-full py-2 px-4 rounded-md text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 border ${
                    !isRevoked
                      ? 'bg-white hover:bg-error-container text-error border-peach-border'
                      : 'bg-brand-secondary hover:bg-[#3d5b45] text-white border-brand-secondary'
                  }`}
                >
                  <span>
                    {!isRevoked
                      ? t('members:accessModal.suspendAction', 'Suspend Access')
                      : t(
                          'members:accessModal.reactivateAction',
                          'Reactivate Access',
                        )}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-surface-container-low border-t border-surface-container-highest flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md bg-white border border-surface-container-highest text-xs font-bold text-on-surface-variant hover:bg-surface-container transition-colors cursor-pointer"
          >
            {t('common:close', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
};
