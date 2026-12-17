import { CAMEROON_PHONE, ErrorCode, isCameroonLocalNumber } from '@jrs/shared';
import { BadRequestAppException } from '../exceptions/app.exception';

const { COUNTRY_CODE, LOCAL_DIGITS } = CAMEROON_PHONE;
const FOREIGN_PHONE = new RegExp(`^(?!${COUNTRY_CODE})\\d{8,15}$`);

/** Whether stored digits are a valid number: Cameroonian or foreign. */
function isValidPhone(digits: string): boolean {
  return digits.startsWith(COUNTRY_CODE)
    ? isCameroonLocalNumber(digits.slice(COUNTRY_CODE.length))
    : FOREIGN_PHONE.test(digits);
}

export const PhoneSanitizer = {
  /**
   * Normalizes a phone number into international digits without '+' or symbols.
   * Examples:
   *   "+237 693 08 71 59" -> "237693087159"
   *   "693087159" (9 digits starting with 6 or 2) -> "237693087159"
   *   "00237693087159" -> "237693087159"
   */
  toInternationalDigits(input: string): string {
    if (!input) return '';
    let digits = input.replace(/\D/g, '');

    // Strip leading 00
    if (digits.startsWith('00')) {
      digits = digits.slice(2);
    }

    // Cameroon 9 digits (starts with 6 or 2)
    if (isCameroonLocalNumber(digits)) {
      digits = `${COUNTRY_CODE}${digits}`;
    }

    return digits;
  },

  /**
   * The same, or an error when the number can't be real: 237 then nine digits
   * starting with 6 or 2 for Cameroon, 8 to 15 digits for other countries. A
   * number written without + or 00 and at most nine digits long is read as
   * Cameroonian, so a wrong local number is refused, never kept as foreign.
   */
  require(input: string): string {
    const written = (input ?? '').trim();
    const digits = PhoneSanitizer.toInternationalDigits(written);
    const looksLocal =
      !/^(\+|00)/.test(written) &&
      written.replace(/\D/g, '').length <= LOCAL_DIGITS;
    const valid = looksLocal
      ? digits.startsWith(COUNTRY_CODE) && isValidPhone(digits)
      : isValidPhone(digits);
    if (!valid) {
      throw new BadRequestAppException(ErrorCode.PHONE_INVALID);
    }
    return digits;
  },

  /**
   * Masks a phone number for privacy display (e.g. "237••••••159").
   */
  maskPhoneNumber(phone: string): string {
    const sanitized = PhoneSanitizer.toInternationalDigits(phone);
    if (sanitized.length <= 6) return sanitized;
    const start = sanitized.slice(0, 3);
    const end = sanitized.slice(-3);
    return `${start}••••••${end}`;
  },
};
