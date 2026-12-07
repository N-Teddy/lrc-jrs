import type React from 'react';

export interface PageHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Right-aligned slot (buttons, filters, badges). */
  actions?: React.ReactNode;
  /** Wrapper classes; defaults to the standard bordered row layout. */
  className?: string;
  /** Classes for the title/subtitle stack. */
  contentClassName?: string;
  titleClassName?: string;
  subtitleClassName?: string;
}

const DEFAULT_WRAPPER =
  'flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-surface-container';
const DEFAULT_CONTENT = 'flex flex-col gap-0.5';
const DEFAULT_TITLE =
  'text-xl sm:text-2xl font-bold text-on-surface tracking-tight';
const DEFAULT_SUBTITLE = 'text-xs text-outline';

export function PageHeader({
  title,
  subtitle,
  actions,
  className = DEFAULT_WRAPPER,
  contentClassName = DEFAULT_CONTENT,
  titleClassName = DEFAULT_TITLE,
  subtitleClassName = DEFAULT_SUBTITLE,
}: PageHeaderProps): React.ReactElement {
  return (
    <div className={className}>
      <div className={contentClassName}>
        <h1 className={titleClassName}>{title}</h1>
        {subtitle != null && subtitle !== '' && (
          <p className={subtitleClassName}>{subtitle}</p>
        )}
      </div>
      {actions}
    </div>
  );
}
