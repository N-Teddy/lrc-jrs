import { useTranslation } from '@jrs/client-core';
import { Check, Copy, type Icon } from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useState } from 'react';
import { copyText } from '../shared/clipboard';
import { Button } from './Button';

interface CopyButtonProps {
  value: string;
  label: string;
  /** Shows the label next to the icon. Otherwise it is only a tooltip. */
  showLabel?: boolean;
  icon?: Icon;
  className?: string;
}

/** Copies a value and shows a check mark for a moment. */
export function CopyButton({
  value,
  label,
  showLabel = false,
  icon: CopyIcon = Copy,
  className = showLabel
    ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white hover:bg-surface-container-low border border-surface-container-highest text-xs font-bold text-on-surface-variant transition-colors cursor-pointer'
    : 'p-1 rounded-sm text-outline hover:text-primary-container hover:bg-surface-container-low transition-colors cursor-pointer shrink-0',
}: CopyButtonProps): React.ReactElement {
  const { t } = useTranslation();
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const text = isCopied ? t('common:copied') : label;
  return (
    <Button
      variant="custom"
      onClick={async () => setIsCopied(await copyText(value))}
      title={showLabel ? undefined : text}
      aria-label={showLabel ? undefined : text}
      className={className}
    >
      {isCopied ? (
        <Check size={14} weight="bold" className="text-brand-secondary" />
      ) : (
        <CopyIcon size={14} />
      )}
      {showLabel && <span>{text}</span>}
    </Button>
  );
}
