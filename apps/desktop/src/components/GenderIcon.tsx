import { useTranslation } from '@jrs/client-core';
import type { Gender } from '@jrs/shared';
import { GenderFemale, GenderMale } from '@phosphor-icons/react';
import React from 'react';

export interface GenderIconProps {
  gender?: Gender | null;
  size?: number;
}

export const GenderIcon: React.FC<GenderIconProps> = ({
  gender,
  size = 14,
}) => {
  const { t } = useTranslation();

  if (gender === 'MALE') {
    return (
      <GenderMale
        size={size}
        weight="bold"
        className="text-sky-500"
        aria-label={t('common:genderMale')}
      />
    );
  }
  if (gender === 'FEMALE') {
    return (
      <GenderFemale
        size={size}
        weight="bold"
        className="text-rose-400"
        aria-label={t('common:genderFemale')}
      />
    );
  }
  return null;
};
