import { useTranslation } from '@jrs/client-core';
import type { IRegistrationLink } from '@jrs/shared';
import {
  ArrowSquareOut,
  CheckCircle,
  Hash,
  Trash,
  WhatsappLogo,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
import { CopyButton } from '../../../../components/CopyButton';
import { formatDate } from '../../../../shared/dates';
import { getWhatsAppUrl } from '../../../../shared/formatting';
import {
  getPublicLinkUrl,
  openExternalLink,
} from '../../../../shared/public-links';

interface IntakeLinkCardProps {
  link: IRegistrationLink;
  isActive: boolean;
  /** Just created: stands out from the others. */
  isNew: boolean;
  townName: string;
  onDeactivate: () => void;
}

export const IntakeLinkCard: React.FC<IntakeLinkCardProps> = ({
  link,
  isActive,
  isNew,
  townName,
  onDeactivate,
}) => {
  const { t } = useTranslation();
  const url = getPublicLinkUrl(link.token);

  return (
    <div
      className={`p-3.5 rounded-lg border flex flex-col gap-3 ${
        isNew
          ? 'bg-secondary-container/40 border-success-border'
          : isActive
            ? 'bg-white border-surface-container-highest shadow-2xs'
            : 'bg-surface-container-low/50 border-surface-container-highest opacity-75'
      }`}
    >
      {isNew && (
        <p className="flex items-center gap-2 text-success-text font-bold text-xs">
          <CheckCircle size={18} weight="fill" />
          {t('members:intakeLinks.linkCreatedTitle')}
        </p>
      )}

      <div className="flex items-center gap-2 flex-wrap text-[11px] text-outline">
        <span className="font-mono font-bold text-xs px-2 py-0.5 rounded-md bg-surface-container-low text-on-surface border border-surface-container-highest select-all">
          {link.token}
        </span>
        <span
          className={`px-2 py-0.5 rounded-sm text-[10px] font-bold border ${
            isActive
              ? 'bg-secondary-container text-success-text border-success-border'
              : 'bg-error-container text-error border-peach-border'
          }`}
        >
          {isActive
            ? t('members:intakeLinks.active')
            : t('members:intakeLinks.expired')}
        </span>
        <span>
          {t('members:intakeLinks.expires', {
            date: formatDate(link.expiresAt),
          })}
        </span>
        <span>•</span>
        <span>
          {t('members:intakeLinks.submissions', {
            count: link.usageCount ?? 0,
          })}
        </span>
      </div>

      {isActive && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <CopyButton
            showLabel
            value={url}
            label={t('members:intakeLinks.copyLink')}
          />
          <CopyButton
            showLabel
            icon={Hash}
            value={link.token}
            label={t('members:intakeLinks.copyCode')}
          />
          <Button
            variant="custom"
            onClick={() =>
              openExternalLink(
                getWhatsAppUrl(
                  null,
                  t('members:intakeLinks.whatsappMessage', {
                    town: townName,
                    url,
                    code: link.token,
                  }),
                ),
              )
            }
            className="px-2.5 py-1.5 rounded-md bg-whatsapp/10 hover:bg-whatsapp/20 border border-whatsapp/30 text-whatsapp-dark text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            title={t('members:intakeLinks.shareWhatsappTitle')}
          >
            <WhatsappLogo size={14} weight="fill" />
            {t('members:intakeLinks.share')}
          </Button>
          <Button
            variant="custom"
            onClick={() => openExternalLink(url)}
            className="px-2.5 py-1.5 rounded-md hover:bg-surface-container-low text-outline hover:text-on-surface text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            title={t('members:intakeLinks.previewTitle')}
          >
            <ArrowSquareOut size={14} />
            {t('members:intakeLinks.preview')}
          </Button>
          <Button
            variant="custom"
            onClick={onDeactivate}
            className="ml-auto p-1.5 rounded-md hover:bg-error-container text-outline hover:text-error cursor-pointer transition-colors"
            title={t('members:intakeLinks.deactivateTitle')}
            aria-label={t('members:intakeLinks.deactivateTitle')}
          >
            <Trash size={15} />
          </Button>
        </div>
      )}
    </div>
  );
};
