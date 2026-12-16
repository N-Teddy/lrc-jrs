import { useTranslation } from '@jrs/client-core';
import type { IUpcomingBirthday } from '@jrs/shared';
import { WhatsappLogo } from '@phosphor-icons/react';
import { getWhatsAppUrl } from '../../../shared/formatting';

interface WhatsAppWishLinkProps {
  celebrant: IUpcomingBirthday;
  /** Shows the words next to the icon. */
  withLabel?: boolean;
}

/** Opens WhatsApp with birthday wishes already written. */
export function WhatsAppWishLink({
  celebrant,
  withLabel = false,
}: WhatsAppWishLinkProps) {
  const { t } = useTranslation();
  const name = celebrant.fullName;
  if (!celebrant.phoneNumber) return null;

  return (
    <a
      href={getWhatsAppUrl(
        celebrant.phoneNumber,
        t('dashboard:birthdays.whatsappMessage', { name }),
      )}
      target="_blank"
      rel="noreferrer"
      className={
        withLabel
          ? 'px-4 py-2 rounded-sm bg-whatsapp hover:bg-[#20bd5a] text-white font-bold text-xs shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer'
          : 'w-8 h-8 shrink-0 rounded-sm bg-brand-secondary-subtle hover:bg-whatsapp text-whatsapp-dark hover:text-white flex items-center justify-center transition-all cursor-pointer shadow-2xs'
      }
      title={t('dashboard:birthdays.whatsappTitle', { name })}
    >
      <WhatsappLogo size={16} weight="fill" />
      {withLabel && <span>{t('dashboard:celebration.whatsappCta')}</span>}
    </a>
  );
}
