import type { Icon } from '@phosphor-icons/react';
import type React from 'react';
import { QueryErrorNotice } from './QueryErrorNotice';
import { StatsOverviewSkeleton } from './StatsOverviewSkeleton';

const ICON_TONES = {
  primary:
    'bg-on-primary-container border-peach-container text-primary-container',
  neutral:
    'bg-surface-container-low border-surface-container-highest text-on-surface-variant',
  success: 'bg-secondary-container/40 border-success-border text-success-text',
  warning: 'bg-warning-subtle border-warning-border text-on-peach-container',
  error: 'bg-error-container border-peach-border text-error',
};

interface StatsCardProps {
  label: React.ReactNode;
  value: React.ReactNode;
  /** Shown after the value, e.g. a unit or a percentage. */
  unit?: React.ReactNode;
  unitClassName?: string;
  valueClassName?: string;
  icon?: Icon;
  iconTone?: keyof typeof ICON_TONES;
  /** Takes the place of the icon, e.g. a badge or a percentage. */
  topRight?: React.ReactNode;
  footer?: React.ReactNode;
}

/** A large figure at the top of a page. */
export function StatsCard({
  label,
  value,
  unit,
  unitClassName = 'font-semibold text-outline',
  valueClassName = 'text-on-surface',
  icon: CardIcon,
  iconTone = 'primary',
  topRight,
  footer,
}: StatsCardProps): React.ReactElement {
  return (
    <div className="bg-white p-5 rounded-lg border border-surface-container-highest shadow-xs flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-xs font-bold text-outline uppercase tracking-wider">
            {label}
          </span>
          <div className="flex items-baseline gap-x-2 flex-wrap">
            <span
              className={`text-3xl font-extrabold tracking-tight ${valueClassName}`}
            >
              {value}
            </span>
            {unit != null && (
              <span className={`text-xs ${unitClassName}`}>{unit}</span>
            )}
          </div>
        </div>
        {topRight ??
          (CardIcon && (
            <div
              className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${ICON_TONES[iconTone]}`}
            >
              <CardIcon size={22} weight="duotone" />
            </div>
          ))}
      </div>
      {footer}
    </div>
  );
}

interface StatsNoteProps {
  /** A dot is shown without it. */
  icon?: Icon;
  /** Text colour. */
  className?: string;
  children: React.ReactNode;
}

/** One line of explanation under a figure. */
export function StatsNote({
  icon: NoteIcon,
  className = 'text-on-surface-variant',
  children,
}: StatsNoteProps): React.ReactElement {
  return (
    <div
      className={`flex items-center gap-1.5 text-xs font-semibold ${className}`}
    >
      {NoteIcon ? (
        <NoteIcon size={14} weight="fill" className="shrink-0" />
      ) : (
        <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
      )}
      <span>{children}</span>
    </div>
  );
}

/** A share of a whole, drawn as a bar. */
export function ShareBar({ percent }: { percent: number }): React.ReactElement {
  return (
    <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
      <div
        className="h-full rounded-full bg-primary-container transition-all duration-500"
        style={{ width: `${Math.min(100, percent)}%` }}
      />
    </div>
  );
}

interface StatTileProps {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: Icon;
}

/** A small figure inside a page. */
export function StatTile({
  label,
  value,
  hint,
  icon: TileIcon,
}: StatTileProps): React.ReactElement {
  return (
    <div className="bg-white rounded-lg p-3.5 border border-surface-container-highest shadow-2xs flex flex-col justify-between gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
          {label}
        </span>
        {TileIcon && (
          <TileIcon
            size={18}
            weight="duotone"
            className="text-primary-container shrink-0"
          />
        )}
      </div>
      <div className="flex items-baseline gap-x-2 flex-wrap">
        <span className="text-xl font-extrabold text-on-surface">{value}</span>
        {hint && <span className="text-xs text-outline">{hint}</span>}
      </div>
    </div>
  );
}

interface StatsOverviewGridProps {
  isLoading?: boolean;
  /** Shows a notice with a retry button above the cards. */
  onRetry?: () => void;
  children: React.ReactNode;
}

export function StatsOverviewGrid({
  isLoading = false,
  onRetry,
  children,
}: StatsOverviewGridProps): React.ReactElement {
  if (isLoading) return <StatsOverviewSkeleton />;
  const grid = (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {children}
    </div>
  );
  return onRetry ? (
    <div className="flex flex-col gap-3">
      <QueryErrorNotice onRetry={onRetry} />
      {grid}
    </div>
  ) : (
    grid
  );
}
