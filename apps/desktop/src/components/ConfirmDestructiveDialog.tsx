import { useTranslation } from '@jrs/client-core';
import { Trash, Warning, X } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';

export interface ConfirmDestructiveDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called on confirm; awaited before the dialog closes. */
  onConfirm: () => void | Promise<void>;
  isConfirming: boolean;
  title: React.ReactNode;
  /** Small caption under the title in the header. */
  subtitle?: React.ReactNode;
  /** Body paragraph describing the consequence. */
  message?: React.ReactNode;
  /** Info card / details slot rendered in the body. */
  children?: React.ReactNode;
  confirmLabel?: React.ReactNode;
  confirmingLabel?: React.ReactNode;
}

export function ConfirmDestructiveDialog({
  isOpen,
  onClose,
  onConfirm,
  isConfirming,
  title,
  subtitle,
  message,
  children,
  confirmLabel,
  confirmingLabel,
}: ConfirmDestructiveDialogProps): React.ReactElement | null {
  const { t } = useTranslation();
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const busy = isConfirming || isSubmitting;

  const handleConfirm = async () => {
    setIsSubmitting(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-text-primary/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-md my-auto bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 flex items-start justify-between border-b border-surface-container bg-[#faf8f6]/50 rounded-t-xl">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-error-container border border-peach-border text-error flex items-center justify-center shrink-0 shadow-xs">
              <Warning size={22} weight="fill" />
            </div>
            <div className="flex flex-col">
              <h3 className="text-base font-bold text-on-surface">{title}</h3>
              {subtitle != null && subtitle !== '' && (
                <p className="text-xs text-outline">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-md bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-outline hover:text-on-surface transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 flex flex-col gap-4">
          {message != null && message !== '' && (
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {message}
            </p>
          )}
          {children}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-surface-container-low border-t border-surface-container-highest flex items-center justify-end gap-2.5 rounded-b-xl">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-4 py-2 rounded-md bg-white border border-surface-container-highest text-xs font-bold text-on-surface-variant hover:bg-surface-container transition-colors cursor-pointer"
          >
            {t('common:cancel')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleConfirm}
            className="px-4 py-2 bg-error hover:bg-on-error-container text-white rounded-md text-xs font-bold shadow-xs active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer flex items-center gap-2"
          >
            {busy ? (
              <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              <Trash size={15} weight="bold" />
            )}
            <span>
              {busy
                ? (confirmingLabel ?? t('common:confirming', 'Confirming...'))
                : (confirmLabel ?? t('common:confirm'))}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
