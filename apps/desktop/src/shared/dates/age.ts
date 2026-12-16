import { calculateAge as countYears } from '@jrs/shared';
import type { DateInput } from './parse';
import { toDate } from './parse';

/**
 * Whole years between a date of birth and today.
 * Returns null for missing/unparseable input or future birth dates.
 */
export function calculateAge(dob: DateInput): number | null {
  const birthDate = toDate(dob);
  const age = birthDate ? countYears(birthDate) : -1;
  return age >= 0 ? age : null;
}
