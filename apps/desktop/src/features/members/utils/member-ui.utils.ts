import type { UserRole } from '@jrs/shared';
import { AgeCategory } from '../../../constants/enums';

export type { AgeCategory };

export function calculateAge(
  dob: string | Date | undefined | null,
): number | null {
  if (!dob) return null;
  const birthDate = new Date(dob);
  if (Number.isNaN(birthDate.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

export function getAgeCategory(age: number | null): AgeCategory {
  if (age === null) return AgeCategory.Unknown;
  if (age < 18) return AgeCategory.Underage;
  if (age <= 30) return AgeCategory.EligibleJr;
  return AgeCategory.Senior;
}

export function getRoleDisplayInfo(role: UserRole | string | undefined) {
  switch (role) {
    case 'AP':
      return {
        label: 'AP',
        shortLabel: 'AP',
        badgeBg: 'bg-tertiary-fixed',
        badgeText: 'text-[#881f14]',
        border: 'border-peach-border',
      };
    case 'PC':
      return {
        label: 'PC',
        shortLabel: 'PC',
        badgeBg: 'bg-peach-container',
        badgeText: 'text-on-peach-container',
        border: 'border-peach-border-strong',
      };
    default:
      return {
        label: 'JR Member',
        shortLabel: 'Member',
        badgeBg: 'bg-surface-container',
        badgeText: 'text-on-surface-variant',
        border: 'border-surface-container-highest',
      };
  }
}
