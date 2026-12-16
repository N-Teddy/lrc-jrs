import { useLanguage, useTranslation } from '@jrs/client-core';
import { Translate } from '@phosphor-icons/react';
import type React from 'react';
import { tauriStoreAdapter } from '../storage/tauri-store.adapter';
import { Button } from './Button';

const LANGUAGES = [
  { code: 'en', labelKey: 'common:switchToEnglish' },
  { code: 'fr', labelKey: 'common:switchToFrench' },
] as const;

export const LanguageToggle: React.FC<{ showIcon?: boolean }> = ({
  showIcon = false,
}) => {
  const { currentLanguage, setLanguage } = useLanguage(tauriStoreAdapter);
  const { t } = useTranslation();

  return (
    <div className="h-10 inline-flex items-center gap-1.5 rounded-sm border border-surface-container-highest bg-white p-1 shadow-2xs select-none">
      {showIcon && (
        <div className="pl-2 pr-1 text-outline">
          <Translate size={16} weight="bold" />
        </div>
      )}
      {LANGUAGES.map(({ code, labelKey }) => {
        const isCurrent = code === (currentLanguage === 'fr' ? 'fr' : 'en');
        return (
          <Button
            key={code}
            variant="custom"
            type="button"
            onClick={() => setLanguage(code)}
            className={`h-full min-w-[42px] px-3.5 flex items-center justify-center text-xs font-bold rounded-sm transition cursor-pointer ${
              isCurrent
                ? 'bg-primary-container text-white shadow-xs'
                : 'text-outline hover:text-on-surface hover:bg-surface-container-low'
            }`}
            title={t(labelKey)}
            aria-label={t(labelKey)}
            aria-pressed={isCurrent}
          >
            {code.toUpperCase()}
          </Button>
        );
      })}
    </div>
  );
};
