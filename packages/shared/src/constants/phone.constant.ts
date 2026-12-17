/** A Cameroonian phone number: +237 and nine digits. */
export const CAMEROON_PHONE = {
  COUNTRY_CODE: '237',
  LOCAL_DIGITS: 9,
  /** Mobile numbers start with 6, landlines with 2. */
  FIRST_DIGITS: '26',
} as const;

const CAMEROON_LOCAL_NUMBER = new RegExp(
  `^[${CAMEROON_PHONE.FIRST_DIGITS}]\\d{${CAMEROON_PHONE.LOCAL_DIGITS - 1}}$`,
);

/** Whether these digits, without 237, can be a Cameroonian number. */
export function isCameroonLocalNumber(digits: string): boolean {
  return CAMEROON_LOCAL_NUMBER.test(digits);
}
