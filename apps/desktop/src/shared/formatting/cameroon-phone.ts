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

  return digits.slice(0, 9);
}

export function formatCameroonPhone(
  phone: string | undefined | null,
  options?: { includeCountryCode?: boolean },
): string {
  if (!phone) return '';
  const localDigits = extractCameroonLocalDigits(phone);
  if (!localDigits) return phone;

  // Format with space after first 3 digits, then after every 2 digits
  let formatted = '';
  if (localDigits.length <= 3) {
    formatted = localDigits;
  } else {
    formatted = localDigits.slice(0, 3);
    for (let i = 3; i < localDigits.length; i += 2) {
      formatted += ` ${localDigits.slice(i, i + 2)}`;
    }
  }

  return options?.includeCountryCode ? `+237 ${formatted}` : formatted;
}

export function formatCameroonPhoneInput(
  val: string | undefined | null,
): string {
  if (!val) return '';
  const localDigits = extractCameroonLocalDigits(val);
  if (localDigits.length <= 3) return localDigits;
  if (localDigits.length <= 5)
    return `${localDigits.slice(0, 3)} ${localDigits.slice(3)}`;
  if (localDigits.length <= 7)
    return `${localDigits.slice(0, 3)} ${localDigits.slice(3, 5)} ${localDigits.slice(5)}`;
  return `${localDigits.slice(0, 3)} ${localDigits.slice(3, 5)} ${localDigits.slice(5, 7)} ${localDigits.slice(7, 9)}`;
}

export function getCleanDigitsForWhatsApp(
  phone: string | undefined | null,
): string {
  if (!phone) return '';
  const localDigits = extractCameroonLocalDigits(phone);
  if (localDigits.length === 9) {
    return `237${localDigits}`;
  }
  return phone.replace(/\D/g, '');
}

/** The number to send to the server, or `null` when it isn't 9 digits long. */
export function toInternationalCameroonPhone(val: string): string | null {
  const localDigits = extractCameroonLocalDigits(val);
  return localDigits.length === 9 ? `+237${localDigits}` : null;
}
