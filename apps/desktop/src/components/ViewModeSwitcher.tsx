import type { Icon } from '@phosphor-icons/react';
import type React from 'react';
import type { ViewMode } from '../constants/enums';
import { Button } from './Button';

interface ViewModeSwitcherProps<M extends ViewMode> {
  value: M;
  onChange: (mode: M) => void;
  options: {
    mode: M;
    icon: Icon;
    /** Already translated. */
    label: string;
  }[];
}

export function ViewModeSwitcher<M extends ViewMode>({
  value,
  onChange,
  options,
}: ViewModeSwitcherProps<M>): React.ReactElement {
  return (
    <div className="h-10 flex items-center gap-1 p-1 rounded-sm bg-surface-container-low border border-surface-container-highest">
      {options.map(({ mode, icon: IconCmp, label }) => {
        const isActive = value === mode;
        return (
          <Button
            variant="custom"
            key={mode}
            type="button"
            onClick={() => onChange(mode)}
            title={label}
            aria-label={label}
            aria-pressed={isActive}
            className={`w-8 h-8 rounded-sm flex items-center justify-center transition-all cursor-pointer ${
              isActive
                ? 'bg-white text-primary-container shadow-xs'
                : 'text-outline hover:text-on-surface'
            }`}
          >
            <IconCmp size={18} weight={isActive ? 'bold' : 'regular'} />
          </Button>
        );
      })}
    </div>
  );
}
