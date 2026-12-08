import { useTranslation } from '@jrs/client-core';
import type { IRegistrationLink } from '@jrs/shared';
import {
  ArrowSquareOut,
  Check,
  Copy,
  Hash,
  WhatsappLogo,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
import type { CopiedItem } from './intake-links.utils';

interface CreatedLinkBannerProps {
  link: IRegistrationLink;
  copiedItem: CopiedItem | null;
  onCopyLink: (token: string, id: string) => void;
  onCopyCode: (token: string, id: string) => void;
  onShareWhatsApp: (link: IRegistrationLink) => void;
  onPreview: (token: string) => void;
}

export const CreatedLinkBanner: React.FC<CreatedLinkBannerProps> = ({
  link,
  copiedItem,
  onCopyLink,
  onCopyCode,
  onShareWhatsApp,
  onPreview,
}) => {
  const { t } = useTranslation();

  return (
    <div className="p-4 rounded-xl bg-secondary-container/40 border border-success-border flex flex-col gap-2.5">
      <div className="flex items-center gap-2 text-success-text font-bold text-xs">
        <Check size={18} weight="bold" />
        <span>
          {t(
            'members:intakeLinks.linkCreatedTitle',
            'Invitation Link Generated Successfully!',
          )}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 p-2 bg-white rounded-lg border border-success-border">
        <div className="flex items-center gap-2 flex-1 min-w-[180px] px-1 font-mono text-xs">
          <span className="text-outline">
            {t('members:intakeLinks.codeLabel', 'Code:')}
          </span>
          <span className="font-bold text-on-surface select-all">
            {link.token}
          </span>
        </div>
        <Button
          variant="custom"
          type="button"
          onClick={() => onCopyLink(link.token, 'new-link')}
          className="px-3 py-1.5 rounded-md bg-primary-container text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-brand-primary-hover transition-colors"
        >
          {copiedItem?.id === 'new-link' && copiedItem?.type === 'link' ? (
            <>
              <Check size={14} weight="bold" />
              <span>{t('members:intakeLinks.copiedLink', 'Copied Link')}</span>
            </>
          ) : (
            <>
              <Copy size={14} weight="bold" />
              <span>{t('members:intakeLinks.copyLink', 'Copy Link')}</span>
            </>
          )}
        </Button>
        <Button
          variant="custom"
          type="button"
          onClick={() => onCopyCode(link.token, 'new-code')}
          className="px-3 py-1.5 rounded-md bg-white border border-surface-container-highest text-on-surface-variant text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-surface-container-low transition-colors"
        >
          {copiedItem?.id === 'new-code' && copiedItem?.type === 'code' ? (
            <>
              <Check size={14} weight="bold" className="text-success-text" />
              <span>{t('members:intakeLinks.copiedCode', 'Copied Code')}</span>
            </>
          ) : (
            <>
              <Hash size={14} weight="bold" />
              <span>{t('members:intakeLinks.copyCode', 'Copy Code')}</span>
            </>
          )}
        </Button>
        <Button
          variant="custom"
          type="button"
          onClick={() => onShareWhatsApp(link)}
          className="px-3 py-1.5 rounded-md bg-whatsapp text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-[#20ba5a] transition-colors"
        >
          <WhatsappLogo size={15} weight="fill" />
          <span>WhatsApp</span>
        </Button>
        <Button
          variant="custom"
          type="button"
          onClick={() => onPreview(link.token)}
          className="px-2.5 py-1.5 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest text-outline hover:text-on-surface text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
          title={t(
            'members:intakeLinks.previewTitle',
            'Preview Intake Form in Browser',
          )}
        >
          <ArrowSquareOut size={15} />
          <span>{t('members:intakeLinks.preview', 'Preview')}</span>
        </Button>
      </div>
    </div>
  );
};
