import type { Icon } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from './Button';

export interface SegmentedTab<T extends string> {
  id: T;
  label: React.ReactNode;
  icon?: Icon;
  count?: number;
  /** Shows the count in red until the tab is opened. */
  isUrgent?: boolean;
}

interface SegmentedTabsProps<T extends string> {
  /** Tabs that don't apply can be `false`. */
  tabs: (SegmentedTab<T> | false)[];
  activeId: T;
  onChange: (id: T) => void;
  size?: keyof typeof SIZES;
}

const SIZES = {
  sm: 'px-3.5 py-1.5',
  lg: 'px-5 py-2',
};

/** A row of options, one of them selected. For page tabs and short filters. */
export function SegmentedTabs<T extends string>({
  tabs,
  activeId,
  onChange,
  size = 'sm',
}: SegmentedTabsProps<T>): React.ReactElement {
  return (
    <div className="w-fit p-1 flex flex-wrap items-center gap-1 bg-surface-container-low border border-surface-container-highest rounded-sm">
      {tabs.map((tab) => {
        if (!tab) return null;
        const isActive = tab.id === activeId;
        return (
          <Button
            key={tab.id}
            variant="custom"
            aria-pressed={isActive}
            onClick={() => onChange(tab.id)}
            className={`flex items-center gap-2 ${SIZES[size]} rounded-sm border text-xs font-bold transition-all cursor-pointer ${
              isActive
                ? 'bg-white text-primary-container border-surface-container-highest shadow-xs'
                : 'text-outline border-transparent hover:text-on-surface-variant hover:bg-surface-container'
            }`}
          >
            {tab.icon && (
              <tab.icon size={16} weight={isActive ? 'fill' : 'regular'} />
            )}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                  isActive
                    ? 'bg-on-primary-container text-primary-container'
                    : tab.isUrgent
                      ? 'bg-error-container text-error'
                      : 'bg-surface-container-highest text-on-surface-variant'
                }`}
              >
                {tab.count}
              </span>
            )}
          </Button>
        );
      })}
    </div>
  );
}
