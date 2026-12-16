import type React from 'react';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  /** On the right of the title. */
  actions?: React.ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: PageHeaderProps): React.ReactElement {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-surface-container">
      <div className="flex flex-col gap-0.5 min-w-0">
        <h1 className="text-xl sm:text-2xl font-bold text-on-surface tracking-tight">
          {title}
        </h1>
        <p className="text-xs text-outline">{subtitle}</p>
      </div>
      {actions && <div className="lg:shrink-0">{actions}</div>}
    </div>
  );
}
