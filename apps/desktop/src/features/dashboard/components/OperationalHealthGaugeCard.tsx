import { useTranslation } from '@jrs/client-core';
import type { IOperationalAlerts } from '@jrs/shared';
import type React from 'react';
import { Button } from '../../../components/Button';

interface OperationalHealthGaugeCardProps {
  alerts: IOperationalAlerts;
  onOpenAlerts?: () => void;
}

export const OperationalHealthGaugeCard: React.FC<
  OperationalHealthGaugeCardProps
> = ({ alerts, onOpenAlerts }) => {
  const { t } = useTranslation();
  const pendingCount =
    alerts.pendingIntakesCount +
    alerts.unsealedAttendanceCount +
    alerts.missingReportsCount;

  return (
    <div className="flex items-center justify-between gap-4 rounded-sm border border-surface-container-highest bg-white p-5 shadow-sm">
      <div>
        <span className="block text-[11px] font-bold uppercase tracking-wider text-outline">
          {t('dashboard:health.pendingTitle', 'Pending operational items')}
        </span>
        <div className="mt-1 flex items-baseline gap-2">
          <strong className="text-2xl font-black text-on-surface">
            {pendingCount}
          </strong>
          <span className="text-xs text-on-surface-variant">
            {t('dashboard:health.pendingCount', 'items need attention')}
          </span>
        </div>
      </div>
      {onOpenAlerts && (
        <Button variant="outline" type="button" onClick={onOpenAlerts}>
          {t('dashboard:health.reviewItems', 'Review items')}
        </Button>
      )}
    </div>
  );
};
