import { useTranslation } from '@jrs/client-core';
import { DotsThreeVertical, type Icon } from '@phosphor-icons/react';
import type React from 'react';
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDismiss } from '../hooks/use-dismiss';
import { Button } from './Button';

export interface RowAction {
  label: string;
  icon: Icon;
  onClick: () => void;
  tone?: 'default' | 'positive' | 'danger';
}

const TONES = {
  default: 'text-on-surface hover:bg-surface-container-low',
  positive: 'text-brand-secondary hover:bg-brand-secondary-subtle',
  danger: 'text-error hover:bg-error-container/40',
};

const GAP = 4;

interface RowActionMenuProps {
  /** Actions that don't apply can be `false`. */
  items: (RowAction | false)[];
}

/** The ⋮ button of a table row or card. The menu is drawn above the whole page, so a short table can't cut it off. */
export function RowActionMenu({
  items,
}: RowActionMenuProps): React.ReactElement {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const close = () => setIsOpen(false);

  useDismiss(
    [buttonRef, menuRef],
    (event) => {
      close();
      if (event.type === 'keydown') {
        buttonRef.current?.querySelector('button')?.focus();
      }
    },
    isOpen,
  );

  // Below the button, or above it when there is no room. Follows it on scroll.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const place = () => {
      const menu = menuRef.current;
      const anchor = buttonRef.current?.getBoundingClientRect();
      if (!menu || !anchor) return;
      const height = menu.offsetHeight;
      const fitsBelow = anchor.bottom + GAP + height <= window.innerHeight;
      menu.style.top = `${fitsBelow ? anchor.bottom + GAP : Math.max(GAP, anchor.top - GAP - height)}px`;
      menu.style.right = `${document.documentElement.clientWidth - anchor.right}px`;
    };
    place();
    menuRef.current?.querySelector('button')?.focus({ preventScroll: true });
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [isOpen]);

  const handleArrowKeys = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const buttons = [...event.currentTarget.querySelectorAll('button')];
    const current = buttons.indexOf(
      document.activeElement as HTMLButtonElement,
    );
    const step = event.key === 'ArrowDown' ? 1 : -1;
    buttons[(current + step + buttons.length) % buttons.length]?.focus();
  };

  return (
    // Rows and cards open on click, and the menu's clicks reach them too.
    <div
      ref={buttonRef}
      className="inline-flex shrink-0"
      onClick={(event) => event.stopPropagation()}
    >
      <Button
        variant="custom"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={t('common:actions')}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className="w-7 h-7 rounded-md text-outline hover:text-primary-container hover:bg-[#eddcd5] flex items-center justify-center transition-colors cursor-pointer"
      >
        <DotsThreeVertical size={16} weight="bold" />
      </Button>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            tabIndex={-1}
            onKeyDown={handleArrowKeys}
            className="fixed z-40 min-w-48 w-max py-1 bg-white rounded-xl border border-surface-container-highest shadow-lg flex flex-col animate-in fade-in duration-100"
          >
            {items.map(
              (item) =>
                item && (
                  <Button
                    key={item.label}
                    variant="custom"
                    role="menuitem"
                    onClick={() => {
                      close();
                      item.onClick();
                    }}
                    className={`w-full px-3 py-2 text-left text-xs flex items-center gap-2 font-medium cursor-pointer whitespace-nowrap ${TONES[item.tone ?? 'default']}`}
                  >
                    <item.icon size={15} />
                    <span>{item.label}</span>
                  </Button>
                ),
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
