import type { Icon } from '@phosphor-icons/react';
import type React from 'react';

const ICON_TONES = {
  primary:
    'bg-on-primary-container text-primary-container border-peach-container',
  success:
    'bg-brand-secondary-subtle text-brand-secondary border-secondary-container',
};

const BADGE_TONES = {
  neutral:
    'bg-surface-container-low text-outline border-surface-container-highest',
  warning: 'bg-tertiary-fixed text-tertiary border-peach-border-strong',
  success: ICON_TONES.success,
};

interface DashboardCardProps {
  icon: Icon;
  iconTone?: keyof typeof ICON_TONES;
  title: React.ReactNode;
  subtitle: React.ReactNode;
  /** Shown on the right of the title. */
  action?: React.ReactNode;
  /** A hint on the left, then a short label on the right. */
  footer?: [hint: string, label?: string];
  children: React.ReactNode;
}

/** The frame of every card on the dashboard. */
export function DashboardCard({
  icon: CardIcon,
  iconTone = 'primary',
  title,
  subtitle,
  action,
  footer,
  children,
}: DashboardCardProps): React.ReactElement {
  return (
    <section className="@container h-full bg-white rounded-sm border border-surface-container-highest shadow-xs p-5 flex flex-col transition-all hover:border-border-strong">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pb-3 border-b border-surface-container">
        <div className="flex items-center gap-2.5 min-w-0 flex-1 basis-44">
          <div
            className={`w-8 h-8 rounded-sm border flex items-center justify-center shrink-0 ${ICON_TONES[iconTone]}`}
          >
            <CardIcon size={18} weight="duotone" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-xs text-on-surface">{title}</h3>
            <p className="text-[11px] text-outline">{subtitle}</p>
          </div>
        </div>
        {action}
      </div>

      <div className="flex-1 flex flex-col justify-center py-4">{children}</div>

      {footer && (
        <div className="pt-2.5 border-t border-surface-container flex items-center justify-between gap-3 text-[11px] text-outline">
          <span>{footer[0]}</span>
          <span className="font-semibold text-primary-container text-right">
            {footer[1]}
          </span>
        </div>
      )}
    </section>
  );
}

interface CardBadgeProps {
  tone?: keyof typeof BADGE_TONES;
  children: React.ReactNode;
}

/** A short figure or status in the corner of a card. */
export function CardBadge({
  tone = 'neutral',
  children,
}: CardBadgeProps): React.ReactElement {
  return (
    <span
      className={`shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full border text-[10px] font-bold ${BADGE_TONES[tone]}`}
    >
      {children}
    </span>
  );
}
