import type React from 'react';

export interface FilterToolbarProps {
  /** Primary filter controls rendered in the left wrap (search, selects, toggles). */
  children: React.ReactNode;
  /** Right-aligned controls (view switcher, primary actions). */
  actions?: React.ReactNode;
  /** Extra card classes — supply radius (`rounded-sm`/`rounded-xl`) here. */
  className?: string;
  /** Override the left controls wrap classes. */
  controlsClassName?: string;
  /** Override the right actions wrap classes. */
  actionsClassName?: string;
}

const DEFAULT_CARD =
  'bg-white border border-surface-container-highest shadow-xs p-4 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3';
const DEFAULT_CONTROLS = 'flex flex-wrap items-center gap-2.5 flex-1';
const DEFAULT_ACTIONS =
  'flex items-center gap-2.5 self-end xl:self-auto shrink-0';

export function FilterToolbar({
  children,
  actions,
  className = '',
  controlsClassName = DEFAULT_CONTROLS,
  actionsClassName = DEFAULT_ACTIONS,
}: FilterToolbarProps): React.ReactElement {
  return (
    <div className={`${DEFAULT_CARD} ${className}`}>
      <div className={controlsClassName}>{children}</div>
      {actions != null && <div className={actionsClassName}>{actions}</div>}
    </div>
  );
}
