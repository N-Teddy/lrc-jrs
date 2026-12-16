import { useTranslation } from '@jrs/client-core';
import {
  ChatCircleText,
  EnvelopeSimple,
  ShieldWarning,
  SignOut,
} from '@phosphor-icons/react';
import type React from 'react';
import { SessionNoticeModal } from './SessionNoticeModal';

export function AccountRevokedModal({
  onAcknowledge,
}: {
  onAcknowledge: () => void;
}): React.ReactElement {
  const { t } = useTranslation();
  return (
    <SessionNoticeModal
      icon={ShieldWarning}
      iconClassName="bg-tertiary-fixed text-tertiary"
      badge={t('auth:accountRevoked.badge')}
      title={t('auth:accountRevoked.title')}
      description={t('auth:accountRevoked.desc')}
      actionIcon={SignOut}
      actionLabel={t('auth:accountRevoked.returnToSignIn')}
      onAction={onAcknowledge}
    >
      <div className="text-left flex flex-col gap-2.5 font-medium text-on-surface">
        <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
          {t('auth:accountRevoked.deskTitle')}
        </span>
        <div className="flex items-center gap-2.5">
          <EnvelopeSimple size={18} weight="bold" className="text-primary" />
          <a href="mailto:support@lrc-jrs.org" className="hover:underline">
            support@lrc-jrs.org
          </a>
        </div>
        <div className="flex items-center gap-2.5">
          <ChatCircleText size={18} weight="bold" className="text-secondary" />
          {t('auth:supportWhatsapp')}
        </div>
      </div>
    </SessionNoticeModal>
  );
}
