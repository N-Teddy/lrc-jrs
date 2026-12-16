// biome-ignore-all lint/a11y/useAriaPropsSupportedByRole: AppModal supports dialog roles through its role prop.
import type React from 'react';
import { useEffect, useRef } from 'react';

export interface AppModalProps {
  isOpen: boolean;
  /** Omit for non-dismissible modals (e.g. forced session expiry). */
  onClose?: () => void;
  children: React.ReactNode;
  /** Full overlay (scrim) class list. */
  overlayClassName?: string;
  /** Full panel class list. */
  panelClassName?: string;
  /** Close when the backdrop is clicked (default true). */
  closeOnBackdrop?: boolean;
  /** Close on Escape key (default false — opt in per modal). */
  closeOnEscape?: boolean;
  role?: React.AriaRole;
  'aria-modal'?: boolean | 'true' | 'false';
  'aria-labelledby'?: string;
  'aria-label'?: string;
}

const DEFAULT_OVERLAY =
  'fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200';
const DEFAULT_PANEL =
  'relative w-full max-w-md my-auto bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden';

/** Open windows, the last one on top. Only that one listens to the keyboard. */
const openModals: object[] = [];

export function AppModal({
  isOpen,
  onClose,
  children,
  overlayClassName = DEFAULT_OVERLAY,
  panelClassName = DEFAULT_PANEL,
  closeOnBackdrop = true,
  closeOnEscape = false,
  role,
  'aria-modal': ariaModal,
  'aria-labelledby': ariaLabelledBy,
  'aria-label': ariaLabel,
}: AppModalProps): React.ReactElement | null {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusableSelector =
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const firstFocusable = panel?.querySelector<HTMLElement>(focusableSelector);
    (firstFocusable ?? panel)?.focus();

    const modal = {};
    openModals.push(modal);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (openModals[openModals.length - 1] !== modal) return;

      if (event.key === 'Escape') {
        // A menu or picker inside the modal closes first (see useDismiss).
        if (closeOnEscape && !event.defaultPrevented) onCloseRef.current?.();
        return;
      }

      if (event.key !== 'Tab' || !panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(focusableSelector),
      ).filter((element) => element.getClientRects().length > 0);

      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === panel)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      openModals.splice(openModals.indexOf(modal), 1);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, closeOnEscape]);

  if (!isOpen) return null;

  return (
    <div
      className={overlayClassName}
      onClick={closeOnBackdrop && onClose ? onClose : undefined}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role={role ?? 'dialog'}
        aria-modal={ariaModal ?? true}
        aria-labelledby={ariaLabelledBy}
        aria-label={ariaLabel}
        className={panelClassName}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
