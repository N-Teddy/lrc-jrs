import { toInternationalCameroonPhone } from './cameroon-phone';

/** Opens a WhatsApp chat. Without a phone number, WhatsApp asks who to send the message to. */
export function getWhatsAppUrl(
  phone: string | undefined | null,
  message?: string,
): string {
  const number = phone ?? '';
  const digits = (toInternationalCameroonPhone(number) ?? number).replace(
    /\D/g,
    '',
  );
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${query}`;
}
