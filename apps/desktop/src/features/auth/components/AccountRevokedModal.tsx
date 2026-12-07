import { useTranslation } from '@jrs/client-core';
import {
  ChatCircleText,
  EnvelopeSimple,
  ShieldWarning,
  SignOut,
} from '@phosphor-icons/react';
import type React from 'react';
import { AppModal } from '../../../components/AppModal';

interface AccountRevokedModalProps {
  isOpen: boolean;
  onAcknowledge: () => void;
}

export const AccountRevokedModal: React.FC<AccountRevokedModalProps> = ({
  isOpen,
  onAcknowledge,
}) => {
  const { t } = useTranslation();

  if (!isOpen) return null;

  return (
    <AppModal
      isOpen={isOpen}
      overlayClassName="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/70 p-4 backdrop-blur-[3px] animate-fadeIn"
      panelClassName="w-full max-w-md rounded-xl border border-surface-container-highest bg-white p-7 sm:p-8 shadow-2xl text-center flex flex-col items-center gap-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-revoked-title"
    >
      {/* Badge Icon */}
      <div className="w-16 h-16 rounded-xl bg-tertiary-fixed text-tertiary flex items-center justify-center shadow-inner">
        <ShieldWarning size={36} weight="fill" />
      </div>

      {/* Title & Explanation */}
      <div className="flex flex-col gap-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-error">
          {t('auth:accountRevoked.badge')}
        </span>
        <h2 id="revoked-title" className="text-xl font-bold text-on-surface">
          {t('auth:accountRevoked.title')}
        </h2>
      </div>

      <p className="text-xs sm:text-sm leading-relaxed text-on-surface-variant">
        {t('auth:accountRevoked.desc')}
      </p>

      {/* Contact details card */}
      <div className="w-full bg-surface-container-low rounded-lg p-4 text-left flex flex-col gap-2.5 border border-surface-container-highest">
        <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
          {t('auth:accountRevoked.deskTitle')}
        </span>
        <div className="flex items-center gap-2.5 text-xs font-medium text-on-surface">
          <EnvelopeSimple size={18} weight="bold" className="text-primary" />
          <a href="mailto:support@lrc-jrs.org" className="hover:underline">
            support@lrc-jrs.org
          </a>
        </div>
        <div className="flex items-center gap-2.5 text-xs font-medium text-on-surface">
          <ChatCircleText size={18} weight="bold" className="text-secondary" />
          <span>
            {t('auth:supportWhatsapp', 'WhatsApp: +237 690-00-11-22')}
          </span>
        </div>
      </div>

      {/* Action Button */}
      <button
        type="button"
        onClick={onAcknowledge}
        className="w-full py-3 px-6 rounded-md bg-primary-container text-white text-sm font-semibold shadow-md hover:bg-primary active:scale-[0.99] transition flex items-center justify-center gap-2 mt-1 cursor-pointer"
      >
        <SignOut size={18} weight="bold" />
        <span>{t('auth:accountRevoked.returnToSignIn')}</span>
      </button>
    </AppModal>
  );
};
