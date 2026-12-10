import type { Icon, IconWeight } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from './Button';

export interface SegmentedTabBadge {
  content: React.ReactNode;
  /** Replaces the default badge base classes when provided. */
  baseClassName?: string;
  activeClassName?: string;
  inactiveClassName?: string;
}

export interface SegmentedTab<M extends string = string> {
  id: M;
  label: React.ReactNode;
  icon?: Icon;
  iconSize?: number;
  activeIconWeight?: IconWeight;
  inactiveIconWeight?: IconWeight;
  /** Optional count/status badge rendered inside the tab button. */
  badge?: SegmentedTabBadge;
  disabled?: boolean;
  /** Extra classes appended to the tab button (e.g. min-width, justify-center). */
  className?: string;
}

export interface SegmentedTabsProps<M extends string = string> {
  tabs: SegmentedTab<M>[];
  activeId: M;
  onChange: (id: M) => void;
  /** 'sm' = px-3.5 py-1.5; 'md' = px-4 py-1.5; 'lg' = px-5 py-2. All rounded-sm. */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Extra classes for the segmented container. The base provides only
   * `flex items-center gap-1.5 bg-surface-container-low border` — supply
   * radius, padding, border color, and shadow here to match local styling.
   */
  containerClassName?: string;
  activeClassName?: string;
  inactiveClassName?: string;
}

const SIZE_STYLES = {
  sm: 'px-3.5 py-1.5 rounded-sm',
  md: 'px-4 py-1.5 rounded-sm',
  lg: 'px-5 py-2 rounded-sm',
} as const;

const DEFAULT_ACTIVE =
  'bg-white text-primary-container shadow-xs border border-surface-container-highest';
const DEFAULT_INACTIVE =
  'text-outline hover:text-on-surface-variant hover:bg-surface-container border border-transparent';
const DEFAULT_BADGE_BASE = 'px-1.5 py-0.5 rounded-full text-[10px] font-bold';
const DEFAULT_BADGE_ACTIVE = 'bg-on-primary-container text-primary-container';
const DEFAULT_BADGE_INACTIVE =
  'bg-surface-container-highest text-on-surface-variant';

export function SegmentedTabs<M extends string = string>({
  tabs,
  activeId,
  onChange,
  size = 'md',
  containerClassName = '',
  activeClassName = DEFAULT_ACTIVE,
  inactiveClassName = DEFAULT_INACTIVE,
}: SegmentedTabsProps<M>): React.ReactElement {
  return (
    <div
      className={`flex items-center gap-1.5 bg-surface-container-low border ${containerClassName}`}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeId;
        const IconCmp = tab.icon;
        return (
          <Button
            variant="custom"
            key={tab.id}
            type="button"
            disabled={tab.disabled}
            onClick={() => onChange(tab.id)}
            className={`flex items-center gap-2 ${SIZE_STYLES[size]} text-xs font-bold transition-all cursor-pointer ${
              isActive ? activeClassName : inactiveClassName
            } ${tab.disabled ? 'opacity-50 cursor-not-allowed' : ''} ${tab.className ?? ''}`}
          >
            {IconCmp && (
              <IconCmp
                size={tab.iconSize ?? 16}
                weight={
                  isActive
                    ? (tab.activeIconWeight ?? 'fill')
                    : (tab.inactiveIconWeight ?? 'regular')
                }
              />
            )}
            <span>{tab.label}</span>
            {tab.badge && (
              <span
                className={`${tab.badge.baseClassName ?? DEFAULT_BADGE_BASE} ${
                  isActive
                    ? (tab.badge.activeClassName ?? DEFAULT_BADGE_ACTIVE)
                    : (tab.badge.inactiveClassName ?? DEFAULT_BADGE_INACTIVE)
                }`}
              >
                {tab.badge.content}
              </span>
            )}
          </Button>
        );
      })}
    </div>
  );
}
