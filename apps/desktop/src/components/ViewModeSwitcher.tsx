import type { Icon, IconWeight } from '@phosphor-icons/react';
import type React from 'react';
import { ViewMode } from '../constants/enums';
import { Button } from './Button';

export interface ViewModeOption<M extends string = ViewMode> {
  mode: M;
  icon: Icon;
  /** Already-translated tooltip/label. */
  label: string;
}

export interface ViewModeSwitcherProps<M extends string = ViewMode> {
  value: M;
  onChange: (mode: M) => void;
  options: ViewModeOption<M>[];
  /** 'toolbar' = h-10 bar with w-8 buttons (filter toolbars); 'compact' = small inline switcher (drive explorer). */
  variant?: 'toolbar' | 'compact';
  iconSize?: number;
  activeIconWeight?: IconWeight;
  inactiveIconWeight?: IconWeight;
  /** Override the active/inactive button classes (e.g. activities uses a different inactive tone). */
  activeClassName?: string;
  inactiveClassName?: string;
  className?: string;
}

const VARIANT_STYLES = {
  toolbar: {
    container: 'h-10 flex items-center gap-1 p-1 rounded-sm',
    button:
      'w-8 h-8 rounded-sm flex items-center justify-center transition-all cursor-pointer',
    active: 'bg-white text-primary-container shadow-xs font-bold',
    inactive: 'text-outline hover:text-on-surface',
    defaultIconSize: 18,
    defaultActiveWeight: 'bold' as IconWeight,
    defaultInactiveWeight: 'regular' as IconWeight,
  },
  compact: {
    container: 'flex items-center gap-1 p-1 rounded-sm',
    button: 'p-1.5 rounded-sm transition-colors cursor-pointer',
    active: 'bg-white text-primary-container shadow-2xs',
    inactive: 'text-outline hover:text-on-surface',
    defaultIconSize: 16,
    defaultActiveWeight: 'bold' as IconWeight,
    defaultInactiveWeight: 'bold' as IconWeight,
  },
} as const;

export function ViewModeSwitcher<M extends string = ViewMode>({
  value,
  onChange,
  options,
  variant = 'toolbar',
  iconSize,
  activeIconWeight,
  inactiveIconWeight,
  activeClassName,
  inactiveClassName,
  className = '',
}: ViewModeSwitcherProps<M>): React.ReactElement {
  const styles = VARIANT_STYLES[variant];
  const size = iconSize ?? styles.defaultIconSize;

  return (
    <div
      className={`${styles.container} bg-surface-container-low border border-surface-container-highest ${className}`}
    >
      {options.map(({ mode, icon: IconCmp, label }) => {
        const isActive = value === mode;
        return (
          <Button
            variant="custom"
            key={mode}
            type="button"
            onClick={() => onChange(mode)}
            title={label}
            className={`${styles.button} ${
              isActive
                ? (activeClassName ?? styles.active)
                : (inactiveClassName ?? styles.inactive)
            }`}
          >
            <IconCmp
              size={size}
              weight={
                isActive
                  ? (activeIconWeight ?? styles.defaultActiveWeight)
                  : (inactiveIconWeight ?? styles.defaultInactiveWeight)
              }
            />
          </Button>
        );
      })}
    </div>
  );
}
