import { useTranslation } from '@jrs/client-core';
import { type Icon, X } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from './Button';

interface ModalHeaderProps {
  icon: Icon;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** The button is disabled without it, e.g. while the window is saving. */
  onClose?: () => void;
  /** Pass the same id as the modal's `aria-labelledby`. */
  titleId?: string;
}

export function ModalHeader({
  icon: HeaderIcon,
  title,
  subtitle,
  onClose,
  titleId,
}: ModalHeaderProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="p-6 pb-4 flex items-start justify-between gap-4 border-b border-surface-container shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-11 h-11 rounded-lg bg-on-primary-container border border-peach-container flex items-center justify-center text-primary-container shrink-0">
          <HeaderIcon size={24} weight="duotone" />
        </div>
        <div className="flex flex-col min-w-0">
          <h2 id={titleId} className="text-base font-bold text-on-surface">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-outline">{subtitle}</p>}
        </div>
      </div>
      <Button
        variant="custom"
        onClick={onClose}
        disabled={!onClose}
        aria-label={t('common:close')}
        className="w-8 h-8 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <X size={16} />
      </Button>
    </div>
  );
}
