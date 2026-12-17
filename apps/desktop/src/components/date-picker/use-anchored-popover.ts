import { type RefObject, useLayoutEffect } from 'react';

const GAP = 6;

/**
 * Places a `position: fixed` popover under its trigger, or above it when there
 * is no room below. Drawn above the page, a modal or a scrolling panel can't cut
 * it off. Follows the trigger on scroll and resize, and when its own size
 * changes.
 */
export function useAnchoredPopover(
  anchorRef: RefObject<HTMLElement | null>,
  popoverRef: RefObject<HTMLElement | null>,
  isOpen: boolean,
): void {
  useLayoutEffect(() => {
    if (!isOpen) return;
    const place = () => {
      const popover = popoverRef.current;
      const anchor = anchorRef.current?.getBoundingClientRect();
      if (!popover || !anchor) return;
      const height = popover.offsetHeight;
      const width = popover.offsetWidth;
      const viewportHeight = window.innerHeight;
      const viewportWidth = document.documentElement.clientWidth;

      const below = anchor.bottom + GAP;
      const above = anchor.top - GAP - height;
      const top =
        below + height <= viewportHeight
          ? below
          : above >= 0
            ? above
            : Math.max(GAP, viewportHeight - height - GAP);
      const left = Math.max(
        GAP,
        Math.min(anchor.left, viewportWidth - width - GAP),
      );
      popover.style.top = `${top}px`;
      popover.style.left = `${left}px`;
    };

    place();
    const resizeObserver = new ResizeObserver(place);
    if (popoverRef.current) resizeObserver.observe(popoverRef.current);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [isOpen, anchorRef, popoverRef]);
}
