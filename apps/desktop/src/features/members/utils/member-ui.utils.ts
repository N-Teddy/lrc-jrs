import type { TFunction } from '@jrs/client-core';
import type { UserRole } from '@jrs/shared';

export { calculateAge } from '../../../shared/dates';

export function getRoleDisplayInfo(
  role: UserRole | string | undefined,
  t: TFunction,
) {
  switch (role) {
    case 'AP':
      return {
        label: t('roles:ap'),
        shortLabel: t('roles:ap'),
        badgeBg: 'bg-tertiary-fixed',
        badgeText: 'text-[#881f14]',
        border: 'border-peach-border',
      };
    case 'PC':
      return {
        label: t('roles:pc'),
        shortLabel: t('roles:pc'),
        badgeBg: 'bg-peach-container',
        badgeText: 'text-on-peach-container',
        border: 'border-peach-border-strong',
      };
    default:
      return {
        label: t('roles:member'),
        shortLabel: t('members:table.member'),
        badgeBg: 'bg-surface-container',
        badgeText: 'text-on-surface-variant',
        border: 'border-surface-container-highest',
      };
  }
}
