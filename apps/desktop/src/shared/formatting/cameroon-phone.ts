import { CAMEROON_PHONE, isCameroonLocalNumber } from '@jrs/shared';

const { COUNTRY_CODE, LOCAL_DIGITS } = CAMEROON_PHONE;

/** Cameroon phone number formatting helpers (+237 / 6XX XXX XX XX). */

export function extractCameroonLocalDigits(
  val: string | undefined | null,
): string {
  if (!val) return '';
  const trimmed = val.trim();
  let digits = trimmed.replace(/\D/g, '');

  // Strip international prefix (00237 or 237) if prefix is explicitly present
  if (trimmed.startsWith('+237') || trimmed.startsWith('00237')) {
    if (digits.startsWith('00237')) {
      digits = digits.slice(5);
    } else if (digits.startsWith('237')) {
      digits = digits.slice(3);
    }
  } else if (digits.length >= 11 && digits.startsWith('237')) {
    digits = digits.slice(3);
  }

  return digits.slice(0, LOCAL_DIGITS);
}

/** e.g. "693 08 71 59", also while the number is still being typed. */
function groupDigits(localDigits: string): string {
  const pairs = localDigits.slice(3).match(/\d{1,2}/g) ?? [];
  return [localDigits.slice(0, 3), ...pairs].join(' ');
}

export function formatCameroonPhone(
  phone: string | undefined | null,
  options?: { includeCountryCode?: boolean },
): string {
  if (!phone) return '';
  const localDigits = extractCameroonLocalDigits(phone);
  if (!localDigits) return phone;

  const formatted = groupDigits(localDigits);
  return options?.includeCountryCode
    ? `+${COUNTRY_CODE} ${formatted}`
    : formatted;
}

export function formatCameroonPhoneInput(
  val: string | undefined | null,
): string {
  return groupDigits(extractCameroonLocalDigits(val));
}

/**
 * The number to send to the server, or `null` while it is not a Cameroonian
 * number: nine digits starting with 6 (mobile) or 2 (landline).
 */
export function toInternationalCameroonPhone(val: string): string | null {
  const localDigits = extractCameroonLocalDigits(val);
  return isCameroonLocalNumber(localDigits)
    ? `+${COUNTRY_CODE}${localDigits}`
    : null;
}
