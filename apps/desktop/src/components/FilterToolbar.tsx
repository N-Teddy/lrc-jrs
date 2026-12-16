import type React from 'react';

interface FilterToolbarProps {
  /** The filters, on the left. */
  children: React.ReactNode;
  /** View switcher and main buttons, on the right. */
  actions?: React.ReactNode;
  className?: string;
}

export function FilterToolbar({
  children,
  actions,
  className = '',
}: FilterToolbarProps): React.ReactElement {
  return (
    <div
      className={`bg-white border border-surface-container-highest shadow-xs p-4 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-2.5 flex-1">
        {children}
      </div>
      {actions != null && (
        <div className="flex items-center gap-2.5 self-end xl:self-auto shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
