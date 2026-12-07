import { useTranslation } from '@jrs/client-core';
import { RocketLaunch, Sparkle, X } from '@phosphor-icons/react';
import type React from 'react';

export interface ComingSoonModalProps {
  isOpen: boolean;
  onClose: () => void;
  featureName?: string;
  description?: string;
}

export const ComingSoonModal: React.FC<ComingSoonModalProps> = ({
  isOpen,
  onClose,
  featureName,
  description,
}) => {
  const { t } = useTranslation();

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-white rounded-md border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Decorative Header */}
        <div className="relative px-6 pt-7 pb-5 bg-gradient-to-b from-surface-container-low via-[#fff5f2] to-white border-b border-surface-container flex flex-col items-center text-center">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/80 hover:bg-white border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface transition-all cursor-pointer shadow-2xs"
            aria-label="Close"
          >
            <X size={15} weight="bold" />
          </button>

          {/* Glowing Icon Badge */}
          <div className="relative mb-3">
            <div className="w-16 h-16 rounded-sm bg-gradient-to-br from-primary-container to-[#963c19] text-white flex items-center justify-center shadow-lg shadow-primary-container/25 ring-4 ring-peach-container/50">
              <RocketLaunch size={30} weight="fill" />
            </div>
            <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-amber-400 text-amber-950 flex items-center justify-center shadow-xs">
              <Sparkle size={13} weight="fill" />
            </div>
          </div>

          {/* Status Pill */}
          <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#ffeedd] border border-peach-container text-[11px] font-bold text-primary-container uppercase tracking-wider mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-primary-container animate-pulse" />
            {t('common:inDevelopment', 'In Development')}
          </span>

          <h3 className="text-lg font-bold text-on-surface tracking-tight">
            {t('common:comingSoonTitle', 'Coming Soon')}
          </h3>

          {featureName && (
            <p className="text-xs font-semibold text-primary-container mt-0.5">
              {featureName}
            </p>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-6 text-center space-y-4">
          <p className="text-xs text-on-surface-variant leading-relaxed">
            {description ||
              t(
                'common:comingSoonDesc',
                'This feature is currently under active development and will be available in an upcoming production release. Stay tuned for updates!',
              )}
          </p>

          <div className="p-3.5 rounded-sm bg-surface-container-low border border-surface-container-highest text-[11px] text-outline text-left flex items-start gap-2.5">
            <Sparkle
              size={16}
              weight="fill"
              className="text-primary-container shrink-0 mt-0.5"
            />
            <span>
              {t(
                'activities:reminders.comingSoonNote',
                'Automated milestone broadcasts, preparation checklists, and leadership directives per activity type are being polished for high reliability.',
              )}
            </span>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full h-10 rounded-sm bg-primary-container hover:bg-brand-primary-hover active:scale-[0.99] text-white text-xs font-bold shadow-xs transition-all cursor-pointer flex items-center justify-center"
            >
              {t('common:close', 'Got It')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
