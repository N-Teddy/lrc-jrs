import { useTranslation } from '@jrs/client-core';
import { ShieldCheck, UserCheck, UserPlus, Users } from '@phosphor-icons/react';
import type React from 'react';
import { StatTile } from '../../../../components';
import type { AttendanceRoster } from '../../hooks/use-attendance-roster';

interface TurnoutStripProps {
  totals: AttendanceRoster['totals'];
}

/** Live figures, including marks that aren't saved yet. */
export const TurnoutStrip: React.FC<TurnoutStripProps> = ({ totals }) => {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
      <StatTile
        label={t('attendance:metrics.totalPresent')}
        value={totals.present}
        icon={UserCheck}
      />
      <StatTile
        label={t('attendance:metrics.membersPresent')}
        value={totals.membersPresent}
        hint={t('activities:roster.outOf', { count: totals.members })}
        icon={Users}
      />
      <StatTile
        label={t('attendance:metrics.guestsPresent')}
        value={totals.guestsPresent}
        icon={UserPlus}
      />
      <StatTile
        label={t('attendance:metrics.rate')}
        value={`${totals.rate}%`}
        icon={ShieldCheck}
      />
    </div>
  );
};
