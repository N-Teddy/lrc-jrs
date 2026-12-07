import type { UserRole } from '@jrs/shared';
import { AgeCategory } from '../../../constants/enums';
import { calculateAge } from '../../../shared/dates';

export type { AgeCategory };
export { calculateAge };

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
