import { useTranslation } from '@jrs/client-core';
import { Check } from '@phosphor-icons/react';
import type React from 'react';

export const PresenceLabel: React.FC<{ isPresent: boolean }> = ({
  isPresent,
}) => {
  const { t } = useTranslation();
  return (
    <span
      className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 border ${
        isPresent
          ? 'bg-secondary-container text-success-text border-success-border'
          : 'bg-surface-container-low text-outline border-surface-container-highest'
      }`}
    >
      {isPresent && <Check size={12} weight="bold" />}
      {t(isPresent ? 'attendance:status.present' : 'attendance:status.absent')}
    </span>
  );
};
