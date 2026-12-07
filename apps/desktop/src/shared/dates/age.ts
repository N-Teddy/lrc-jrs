import type { DateInput } from './parse';
import { toDate } from './parse';

/**
 * Whole years between a date of birth and today.
 * Returns null for missing/unparseable input or future birth dates.
 */
export function calculateAge(dob: DateInput): number | null {
  const birthDate = toDate(dob);
  if (!birthDate) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}
