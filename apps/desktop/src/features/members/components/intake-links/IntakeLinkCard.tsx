import { useTranslation } from '@jrs/client-core';
import type { IRegistrationLink } from '@jrs/shared';
import { Check, Copy, Hash, Trash, WhatsappLogo } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
import { formatDate } from '../../../../shared/dates';
import type { CopiedItem } from './intake-links.utils';

interface IntakeLinkCardProps {
  link: IRegistrationLink;
  isExpired: boolean;
  copiedItem: CopiedItem | null;
  onCopyLink: (token: string, id: string) => void;
  onCopyCode: (token: string, id: string) => void;
  onShareWhatsApp: (link: IRegistrationLink) => void;
  onDeactivate: (linkId: string) => void;
}

export const IntakeLinkCard: React.FC<IntakeLinkCardProps> = ({
  link,
  isExpired,
  copiedItem,
  onCopyLink,
  onCopyCode,
  onShareWhatsApp,
  onDeactivate,
}) => {
  const { t } = useTranslation('members');

  return (
    <div
      className={`p-3.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
        isExpired
          ? 'bg-surface-container-low/50 border-surface-container-highest opacity-75'
          : 'bg-white border-surface-container-highest hover:border-primary-container/40 shadow-2xs'
      }`}
    >
      <div className="flex flex-col gap-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-mono font-bold text-xs px-2 py-0.5 rounded-md bg-surface-container-low text-on-surface border border-surface-container-highest select-all">
            {link.token}
          </span>
          <span
            className={`px-2 py-0.5 rounded-sm text-[10px] font-bold ${
              isExpired
                ? 'bg-error-container text-error border border-peach-border'
                : 'bg-secondary-container text-success-text border border-success-border'
            }`}
          >
            {isExpired
              ? t('members:intakeLinks.expired', 'Expired')
              : t('members:intakeLinks.active', 'Active')}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-outline flex-wrap mt-0.5">
          <span>
            {t('members:intakeLinks.expires', {
              date: formatDate(link.expiresAt),
              defaultValue: 'Expires: {{date}}',
            })}
          </span>
          <span>•</span>
          <span>
            {t('members:intakeLinks.submissions', {
              count: link.usageCount ?? 0,
              defaultValue: '{{count}} submissions',
            })}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto flex-wrap">
        {!isExpired && (
          <>
            <Button
              variant="custom"
              type="button"
              onClick={() => onCopyLink(link.token, link.id)}
              className="px-2.5 py-1.5 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest text-xs font-bold text-on-surface-variant flex items-center gap-1 cursor-pointer transition-colors"
              title={t(
                'members:intakeLinks.copyLinkTitle',
                'Copy invitation link',
              )}
            >
              {copiedItem?.id === link.id && copiedItem?.type === 'link' ? (
                <Check size={13} className="text-success-text" />
              ) : (
                <Copy size={13} />
              )}
              <span>
                {copiedItem?.id === link.id && copiedItem?.type === 'link'
                  ? t('members:intakeLinks.copiedLink', 'Copied Link')
                  : t('members:intakeLinks.copyLink', 'Copy Link')}
              </span>
            </Button>

            <Button
              variant="custom"
              type="button"
              onClick={() => onCopyCode(link.token, link.id)}
              className="px-2.5 py-1.5 rounded-md bg-white hover:bg-surface-container-low border border-surface-container-highest text-xs font-bold text-on-surface-variant flex items-center gap-1 cursor-pointer transition-colors"
              title={t(
                'members:intakeLinks.copyCodeTitle',
                'Copy invitation code',
              )}
            >
              {copiedItem?.id === link.id && copiedItem?.type === 'code' ? (
                <Check size={13} className="text-success-text" />
              ) : (
                <Hash size={13} />
              )}
              <span>
                {copiedItem?.id === link.id && copiedItem?.type === 'code'
                  ? t('members:intakeLinks.copiedCode', 'Copied Code')
                  : t('members:intakeLinks.copyCode', 'Copy Code')}
              </span>
            </Button>

            <Button
              variant="custom"
              type="button"
              onClick={() => onShareWhatsApp(link)}
              className="px-2.5 py-1.5 rounded-md bg-whatsapp/10 hover:bg-whatsapp/20 border border-whatsapp/30 text-whatsapp-dark text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
              title={t(
                'members:intakeLinks.shareWhatsappTitle',
                'Share via WhatsApp',
              )}
            >
              <WhatsappLogo size={14} weight="fill" />
              <span>{t('members:intakeLinks.share', 'Share')}</span>
            </Button>
          </>
        )}
        {!isExpired && (
          <Button
            variant="custom"
            type="button"
            onClick={() => onDeactivate(link.id)}
            className="p-1.5 rounded-md hover:bg-error-container text-outline hover:text-error cursor-pointer transition-colors"
            title={t('members:intakeLinks.deactivateTitle', 'Deactivate link')}
          >
            <Trash size={15} />
          </Button>
        )}
      </div>
    </div>
  );
};
