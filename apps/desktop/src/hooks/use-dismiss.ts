import { type RefObject, useEffect, useRef } from 'react';

/**
 * Closes a menu or picker on a click outside `refs`, or on Escape.
 * Escape is marked as handled, so a modal around the menu stays open.
 */
export function useDismiss(
  refs: readonly RefObject<HTMLElement | null>[],
  onDismiss: (event: MouseEvent | KeyboardEvent) => void,
  enabled = true,
): void {
  const latest = useRef({ refs, onDismiss });
  latest.current = { refs, onDismiss };

  useEffect(() => {
    if (!enabled) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (latest.current.refs.some((ref) => ref.current?.contains(target))) {
        return;
      }
      latest.current.onDismiss(event);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      latest.current.onDismiss(event);
    };

    document.addEventListener('mousedown', handleMouseDown);
    // Capture: this runs before the listener of the modal around the menu.
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [enabled]);
}
