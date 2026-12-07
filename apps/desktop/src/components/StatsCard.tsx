import type { Icon } from '@phosphor-icons/react';
import type React from 'react';
import { StatsOverviewSkeleton } from './StatsOverviewSkeleton';

export interface StatsCardProps {
  /** Uppercase card label. */
  label: React.ReactNode;
  /** Primary metric value. */
  value: React.ReactNode;
  /** Extra inline content after the value (e.g. unit, percentage, hub name). */
  unit?: React.ReactNode;
  unitClassName?: string;
  /** Value text color — defaults to `text-on-surface`. */
  valueClassName?: string;
  /** Leading icon rendered in the default icon box. */
  icon?: Icon;
  /** Classes for the icon box (bg/border/text colors). */
  iconClassName?: string;
  /**
   * Replaces the icon box entirely — use for badges, quota pills,
   * or percentage readouts.
   */
  topRight?: React.ReactNode;
  /** Bottom strip content (badge row, status line, progress bar, etc.). */
  footer?: React.ReactNode;
}

const DEFAULT_ICON_BOX =
  'w-10 h-10 rounded-lg bg-on-primary-container border border-peach-container flex items-center justify-center text-primary-container';

export const StatsCard: React.FC<StatsCardProps> = ({
  label,
  value,
  unit,
  unitClassName = 'text-xs font-semibold text-outline',
  valueClassName = 'text-on-surface',
  icon: IconCmp,
  iconClassName = DEFAULT_ICON_BOX,
  topRight,
  footer,
}) => {
  return (
    <div className="bg-white p-5 rounded-lg border border-surface-container-highest shadow-xs flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm">
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-1">
          <span className="text-[12px] font-bold text-outline uppercase tracking-wider">
            {label}
          </span>
          <div className="flex items-baseline gap-2">
            <span
              className={`text-3xl font-extrabold ${valueClassName} tracking-tight`}
            >
              {value}
            </span>
            {unit !== undefined && unit !== null && (
              <span className={unitClassName}>{unit}</span>
            )}
          </div>
        </div>
        {topRight ??
          (IconCmp ? (
            <div className={iconClassName}>
              <IconCmp size={22} weight="duotone" />
            </div>
          ) : null)}
      </div>
      {footer}
    </div>
  );
};

export interface StatsOverviewGridProps {
  isLoading?: boolean;
  /** Grid classes for the loaded state. */
  className?: string;
  /** Grid classes for the loading skeleton (defaults to `className`). */
  skeletonClassName?: string;
  children?: React.ReactNode;
}

const DEFAULT_GRID = 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4';

export const StatsOverviewGrid: React.FC<StatsOverviewGridProps> = ({
  isLoading = false,
  className = DEFAULT_GRID,
  skeletonClassName,
  children,
}) => {
  if (isLoading) {
    return (
      <StatsOverviewSkeleton
        className={skeletonClassName ?? `${className} animate-pulse`}
      />
    );
  }
  return <div className={className}>{children}</div>;
};
