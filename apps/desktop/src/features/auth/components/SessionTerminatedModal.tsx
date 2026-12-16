import { useTranslation } from '@jrs/client-core';
import { ArrowClockwise, Fingerprint, LockKey } from '@phosphor-icons/react';
import type React from 'react';
import { SessionNoticeModal } from './SessionNoticeModal';

export function SessionTerminatedModal({
  onAcknowledge,
}: {
  onAcknowledge: () => void;
}): React.ReactElement {
  const { t } = useTranslation();
  return (
    <SessionNoticeModal
      icon={LockKey}
      iconClassName="bg-peach-container text-primary"
      badge={t('auth:sessionTerminated.guardBadge')}
      title={t('auth:sessionTerminated.title')}
      description={t('auth:sessionTerminated.desc')}
      actionIcon={ArrowClockwise}
      actionLabel={t('auth:sessionTerminated.signInAgain')}
      onAction={onAcknowledge}
    >
      <div className="flex items-center justify-center gap-2 text-outline">
        <Fingerprint size={16} weight="bold" />
        {t('auth:sessionTerminated.auditTag')}
      </div>
    </SessionNoticeModal>
  );
}
