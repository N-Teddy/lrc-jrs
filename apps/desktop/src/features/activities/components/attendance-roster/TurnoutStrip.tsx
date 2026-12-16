import { useTranslation } from '@jrs/client-core';
import {
  type Icon,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from '@phosphor-icons/react';
import type React from 'react';
import type { AttendanceRoster } from '../../hooks/use-attendance-roster';

interface TurnoutStripProps {
  totals: AttendanceRoster['totals'];
}

/** Live figures, including marks that aren't saved yet. */
export const TurnoutStrip: React.FC<TurnoutStripProps> = ({ totals }) => {
  const { t } = useTranslation();
  const outOf = t('activities:roster.outOf', { count: totals.members });
  const tiles: {
    label: string;
    value: string | number;
    hint?: string;
    icon: Icon;
  }[] = [
    {
      label: t('attendance:metrics.totalPresent'),
      value: totals.present,
      icon: UserCheck,
    },
    {
      label: t('attendance:metrics.membersPresent'),
      value: totals.membersPresent,
      hint: outOf,
      icon: Users,
    },
    {
      label: t('attendance:metrics.guestsPresent'),
      value: totals.guestsPresent,
      icon: UserPlus,
    },
    {
      label: t('attendance:metrics.rate'),
      value: `${totals.rate}%`,
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs p-6 grid grid-cols-2 md:grid-cols-4 gap-3.5">
      {tiles.map(({ label, value, hint, icon: TileIcon }) => (
        <div
          key={label}
          className="bg-surface-container-low rounded-xl p-3.5 border border-surface-container-highest flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
              {label}
            </span>
            <TileIcon
              size={18}
              weight="duotone"
              className="text-primary-container"
            />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-extrabold text-on-surface leading-none">
              {value}
            </span>
            {hint && <span className="text-xs text-outline">{hint}</span>}
          </div>
        </div>
      ))}
    </div>
  );
};
