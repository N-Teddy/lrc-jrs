import { useTranslation } from '@jrs/client-core';
import { UserRole } from '@jrs/shared';
import type React from 'react';

const COLORS: Record<UserRole, string> = {
  [UserRole.AP]: 'bg-tertiary-fixed text-[#881f14] border-peach-border',
  [UserRole.PC]:
    'bg-peach-container text-on-peach-container border-peach-border-strong',
  [UserRole.MEMBER]:
    'bg-surface-container text-on-surface-variant border-surface-container-highest',
};

const LABELS = {
  [UserRole.AP]: 'roles:ap',
  [UserRole.PC]: 'roles:pc',
  [UserRole.MEMBER]: 'roles:member',
} as const;

export function RoleBadge({ role }: { role: UserRole }): React.ReactElement {
  const { t } = useTranslation();
  return (
    <span
      className={`inline-flex items-center w-fit px-2 py-0.5 rounded-sm text-[11px] font-bold whitespace-nowrap border ${COLORS[role]}`}
    >
      {t(LABELS[role])}
    </span>
  );
}
