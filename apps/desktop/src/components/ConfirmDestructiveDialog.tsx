import { useTranslation } from '@jrs/client-core';
import { type Icon, Trash, Warning, X } from '@phosphor-icons/react';
import type React from 'react';
import { useId, useState } from 'react';
import { AppModal } from './AppModal';
import { Button } from './Button';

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
  confirmIcon?: Icon;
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
  confirmIcon: ConfirmIcon = Trash,
  confirmingLabel,
}: ConfirmDestructiveDialogProps): React.ReactElement | null {
  const { t } = useTranslation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const titleId = useId();

  if (!isOpen) return null;

  const busy = isConfirming || isSubmitting;

  const handleConfirm = async () => {
    setIsSubmitting(true);
    try {
      await onConfirm();
      onClose();
    } catch {
      // HttpService displays the localized API error.
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={busy ? undefined : onClose}
      closeOnBackdrop={!busy}
      closeOnEscape={!busy}
      aria-labelledby={titleId}
      overlayClassName="fixed inset-0 z-50 bg-text-primary/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
      panelClassName="relative w-full max-w-md my-auto bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-5 flex items-start justify-between border-b border-surface-container bg-[#faf8f6]/50 rounded-t-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-error-container border border-peach-border text-error flex items-center justify-center shrink-0 shadow-xs">
            <Warning size={22} weight="fill" />
          </div>
          <div className="flex flex-col">
            <h3 id={titleId} className="text-base font-bold text-on-surface">
              {title}
            </h3>
            {subtitle != null && subtitle !== '' && (
              <p className="text-xs text-outline">{subtitle}</p>
            )}
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          disabled={busy}
          aria-label={t('common:close')}
          className="w-8 h-8 rounded-md bg-surface-container-low hover:bg-surface-container text-outline hover:text-on-surface"
        >
          <X size={16} />
        </Button>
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
        <Button variant="outline" size="sm" disabled={busy} onClick={onClose}>
          {t('common:cancel')}
        </Button>
        <Button
          variant="danger"
          size="sm"
          loading={busy}
          onClick={handleConfirm}
        >
          {!busy && <ConfirmIcon size={15} weight="bold" />}
          <span>
            {busy
              ? (confirmingLabel ?? t('common:confirming'))
              : (confirmLabel ?? t('common:confirm'))}
          </span>
        </Button>
      </div>
    </AppModal>
  );
}
