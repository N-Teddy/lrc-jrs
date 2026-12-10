import { useEffect, useRef } from 'react';
import { AppModal } from '../../components/AppModal';
import { SettingsFeature } from './SettingsFeature';

export function SettingsModal({
  isOpen,
  onClose,
  onChangePassword,
  onOpenUpdates,
}: {
  isOpen: boolean;
  onClose: () => void;
  onChangePassword: () => void;
  onOpenUpdates?: () => void;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    contentRef.current?.querySelector('button')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      const expandedSelect = contentRef.current?.querySelector(
        '[aria-haspopup="listbox"][aria-expanded="true"]',
      );
      // Let the select close its menu before dismissing the settings dialog.
      if (event.key === 'Escape' && !expandedSelect) {
        event.preventDefault();
        onClose();
      }
      if (event.key !== 'Tab' || !contentRef.current) return;
      const selector =
        'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';
      const elements = [
        ...contentRef.current.querySelectorAll<HTMLElement>(selector),
      ];
      const visible = elements.filter(
        (element) => element.getClientRects().length > 0,
      );
      const first = visible[0];
      const last = visible[visible.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected)
        previousFocus.focus();
    };
  }, [isOpen, onClose]);

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-dialog-title"
      panelClassName="relative flex h-[min(640px,calc(100dvh-48px))] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-surface-container-highest bg-white text-on-surface shadow-2xl"
    >
      <div ref={contentRef} className="min-h-0 flex-1">
        {isOpen && (
          <SettingsFeature
            onClose={onClose}
            onChangePassword={() => {
              onClose();
              onChangePassword();
            }}
            onOpenUpdates={
              onOpenUpdates
                ? () => {
                    onClose();
                    onOpenUpdates();
                  }
                : undefined
            }
          />
        )}
      </div>
    </AppModal>
  );
}
