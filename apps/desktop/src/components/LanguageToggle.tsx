import { useLanguage, useTranslation } from '@jrs/client-core';
import { Translate } from '@phosphor-icons/react';
import type React from 'react';
import { tauriStoreAdapter } from '../storage/tauri-store.adapter';
import { Button } from './Button';

interface LanguageToggleProps {
  className?: string;
  showIcon?: boolean;
  size?: 'sm' | 'md';
}

export const LanguageToggle: React.FC<LanguageToggleProps> = ({
  className = '',
  showIcon = false,
  size = 'md',
}) => {
  const { currentLanguage, setLanguage } = useLanguage(tauriStoreAdapter);
  const { t } = useTranslation();
  const isFrench = currentLanguage?.startsWith('fr');

  if (size === 'sm') {
    return (
      <div
        className={`inline-flex items-center gap-1 rounded-sm border border-surface-container-highest bg-white p-0.5 shadow-2xs select-none ${className}`}
      >
        {showIcon && (
          <div className="pl-1.5 pr-0.5 text-outline">
            <Translate size={14} weight="bold" />
          </div>
        )}
        <Button
          variant="custom"
          type="button"
          onClick={() => setLanguage('en')}
          className={`px-2 py-1 text-[11px] font-bold rounded-sm transition cursor-pointer ${
            !isFrench
              ? 'bg-primary-container text-white shadow-xs'
              : 'text-outline hover:text-on-surface hover:bg-surface-container-low'
          }`}
          title={t('common:switchToEnglish', 'Switch to English')}
          aria-label={t('common:switchToEnglish', 'Switch to English')}
        >
          EN
        </Button>
        <Button
          variant="custom"
          type="button"
          onClick={() => setLanguage('fr')}
          className={`px-2 py-1 text-[11px] font-bold rounded-sm transition cursor-pointer ${
            isFrench
              ? 'bg-primary-container text-white shadow-xs'
              : 'text-outline hover:text-on-surface hover:bg-surface-container-low'
          }`}
          title={t('common:switchToFrench', 'Passer en Français')}
          aria-label={t('common:switchToFrench', 'Passer en Français')}
        >
          FR
        </Button>
      </div>
    );
  }

  return (
    <div
      className={`h-10 inline-flex items-center gap-1.5 rounded-sm border border-surface-container-highest bg-white p-1 shadow-2xs select-none ${className}`}
    >
      {showIcon && (
        <div className="pl-2 pr-1 text-outline">
          <Translate size={16} weight="bold" />
        </div>
      )}
      <Button
        variant="custom"
        type="button"
        onClick={() => setLanguage('en')}
        className={`h-full min-w-[42px] px-3.5 flex items-center justify-center text-xs font-bold rounded-sm transition cursor-pointer ${
          !isFrench
            ? 'bg-primary-container text-white shadow-xs'
            : 'text-outline hover:text-on-surface hover:bg-surface-container-low'
        }`}
        title={t('common:switchToEnglish', 'Switch to English')}
        aria-label={t('common:switchToEnglish', 'Switch to English')}
      >
        EN
      </Button>
      <Button
        variant="custom"
        type="button"
        onClick={() => setLanguage('fr')}
        className={`h-full min-w-[42px] px-3.5 flex items-center justify-center text-xs font-bold rounded-sm transition cursor-pointer ${
          isFrench
            ? 'bg-primary-container text-white shadow-xs'
            : 'text-outline hover:text-on-surface hover:bg-surface-container-low'
        }`}
        title={t('common:switchToFrench', 'Passer en Français')}
        aria-label={t('common:switchToFrench', 'Passer en Français')}
      >
        FR
      </Button>
    </div>
  );
};
