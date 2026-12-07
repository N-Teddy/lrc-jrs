import type React from 'react';
import { useEffect } from 'react';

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
  useEffect(() => {
    if (!isOpen || !closeOnEscape || !onClose) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, onClose]);

  if (!isOpen) return null;

  const a11yProps = role
    ? {
        role,
        'aria-modal': ariaModal,
        'aria-labelledby': ariaLabelledBy,
        'aria-label': ariaLabel,
      }
    : {};

  return (
    <div
      {...a11yProps}
      className={overlayClassName}
      onClick={closeOnBackdrop && onClose ? onClose : undefined}
    >
      <div className={panelClassName} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
