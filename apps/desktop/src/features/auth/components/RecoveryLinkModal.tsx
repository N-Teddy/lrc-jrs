import { useTranslation } from '@jrs/client-core';
import type React from 'react';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';

interface RecoveryLinkModalProps {
  onContinue: () => void;
  onCancel: () => void;
}

/** Someone who is signed in confirms before leaving for a password reset. */
export function RecoveryLinkModal({
  onContinue,
  onCancel,
}: RecoveryLinkModalProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <AppModal
      isOpen
      closeOnBackdrop={false}
      aria-labelledby="recovery-link-title"
    >
      <div className="p-6">
        <h2
          id="recovery-link-title"
          className="text-base font-bold text-on-surface"
        >
          {t('auth:recoveryLink.confirmTitle')}
        </h2>
        <p className="mt-2 text-sm text-on-surface-variant">
          {t('auth:recoveryLink.confirmMessage')}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>
            {t('common:cancel')}
          </Button>
          <Button onClick={onContinue}>
            {t('auth:recoveryLink.continue')}
          </Button>
        </div>
      </div>
    </AppModal>
  );
}
