import { useTranslation } from '@jrs/client-core';
import { ArrowClockwise, Fingerprint, LockKey } from '@phosphor-icons/react';
import type React from 'react';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';

interface SessionTerminatedModalProps {
  isOpen: boolean;
  onAcknowledge: () => void;
}

export const SessionTerminatedModal: React.FC<SessionTerminatedModalProps> = ({
  isOpen,
  onAcknowledge,
}) => {
  const { t } = useTranslation();

  if (!isOpen) return null;

  return (
    <AppModal
      isOpen={isOpen}
      overlayClassName="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/70 p-4 backdrop-blur-[3px] animate-in fade-in duration-200"
      panelClassName="w-full max-w-md rounded-xl border border-surface-container-highest bg-white p-7 sm:p-8 shadow-2xl text-center flex flex-col items-center gap-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-title"
    >
      {/* Badge Icon */}
      <div className="w-16 h-16 rounded-xl bg-peach-container text-primary flex items-center justify-center shadow-inner">
        <LockKey size={36} weight="fill" />
      </div>

      {/* Title & Explanation */}
      <div className="flex flex-col gap-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-primary-container">
          {t('auth:sessionTerminated.guardBadge')}
        </span>
        <h2 id="session-title" className="text-xl font-bold text-on-surface">
          {t('auth:sessionTerminated.title')}
        </h2>
      </div>

      <p className="text-xs sm:text-sm leading-relaxed text-on-surface-variant">
        {t('auth:sessionTerminated.desc')}
      </p>

      {/* Audit Tag */}
      <div className="w-full bg-surface-container-low rounded-lg px-4 py-2.5 flex items-center justify-center gap-2 text-xs text-outline border border-surface-container-highest">
        <Fingerprint size={16} weight="bold" />
        <span>{t('auth:sessionTerminated.auditTag')}</span>
      </div>

      {/* Primary Action */}
      <Button
        variant="primary"
        size="lg"
        type="button"
        onClick={onAcknowledge}
        className="w-full mt-1"
      >
        <ArrowClockwise size={18} weight="bold" />
        <span>{t('auth:sessionTerminated.signInAgain')}</span>
      </Button>
    </AppModal>
  );
};
