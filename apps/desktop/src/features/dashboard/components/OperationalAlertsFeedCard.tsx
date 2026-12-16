import { useTranslation } from '@jrs/client-core';
import type { IOperationalAlerts, IRecentTransferItem } from '@jrs/shared';
import {
  ArrowsLeftRight,
  BellSimpleRinging,
  FileText,
  type Icon,
  LockSimple,
  ShieldCheck,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';
import { CardBadge, DashboardCard } from './DashboardCard';

interface OperationalAlertsFeedCardProps {
  alerts: IOperationalAlerts;
  transfers: IRecentTransferItem[];
  /** Left out when the person may not see the applicants. */
  onNavigateToIntake?: () => void;
  onNavigateToTransfers: () => void;
}

// The server sends the ID when a town no longer exists.
const isTownId = (name: string) => /^[0-9a-f]{24}$/i.test(name);

export const OperationalAlertsFeedCard: React.FC<
  OperationalAlertsFeedCardProps
> = ({ alerts, transfers, onNavigateToIntake, onNavigateToTransfers }) => {
  const { t } = useTranslation();
  const total =
    alerts.pendingIntakesCount +
    alerts.unsealedAttendanceCount +
    alerts.missingReportsCount;

  return (
    <DashboardCard
      icon={BellSimpleRinging}
      title={t('dashboard:alerts.title')}
      subtitle={t('dashboard:alerts.subtitle')}
      action={
        total > 0 ? (
          <CardBadge tone="warning">
            {t('dashboard:alerts.toProcess', { count: total })}
          </CardBadge>
        ) : (
          <CardBadge tone="success">{t('dashboard:alerts.upToDate')}</CardBadge>
        )
      }
      footer={[
        t('dashboard:alerts.footerLabel'),
        t('dashboard:alerts.footerStatus'),
      ]}
    >
      <div className="flex flex-col gap-4 flex-1">
        <div className="flex flex-col gap-2 empty:hidden">
          <AlertRow
            icon={ShieldCheck}
            label={t('dashboard:alerts.pendingIntakes')}
            count={alerts.pendingIntakesCount}
            onClick={onNavigateToIntake}
          />
          <AlertRow
            icon={LockSimple}
            label={t('dashboard:alerts.unsealedAttendance')}
            count={alerts.unsealedAttendanceCount}
          />
          <AlertRow
            icon={FileText}
            label={t('dashboard:alerts.missingReports')}
            count={alerts.missingReportsCount}
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-outline uppercase tracking-wider">
            <span>{t('dashboard:alerts.recentTransfers')}</span>
            <Button variant="link" onClick={onNavigateToTransfers}>
              {t('dashboard:alerts.manage')}
            </Button>
          </div>

          {transfers.length === 0 && (
            <p className="text-xs text-outline italic py-1">
              {t('dashboard:alerts.noTransfers')}
            </p>
          )}
          {transfers.slice(0, 3).map((transfer) => (
            <div
              key={transfer.id}
              className="flex items-center gap-2 text-xs p-1.5"
            >
              <ArrowsLeftRight size={13} className="text-outline shrink-0" />
              <span
                className="font-bold text-on-surface truncate flex-1"
                title={transfer.memberName}
              >
                {transfer.memberName}
              </span>
              <TownChip
                name={
                  isTownId(transfer.fromTownName)
                    ? t('dashboard:alerts.originParish')
                    : transfer.fromTownName
                }
                className="bg-surface-container text-on-surface-variant"
              />
              <span className="text-outline">→</span>
              <TownChip
                name={
                  isTownId(transfer.toTownName)
                    ? t('dashboard:alerts.hostParish')
                    : transfer.toTownName
                }
                className="bg-on-primary-container text-primary-container"
              />
            </div>
          ))}
        </div>
      </div>
    </DashboardCard>
  );
};

function TownChip({ name, className }: { name: string; className: string }) {
  return (
    <span
      className={`px-2 py-0.5 rounded-sm text-[10px] font-bold truncate max-w-24 shrink-0 ${className}`}
      title={name}
    >
      {name}
    </span>
  );
}

interface AlertRowProps {
  icon: Icon;
  label: string;
  count: number;
  /** Without it, the row only informs. */
  onClick?: () => void;
}

function AlertRow({ icon: RowIcon, label, count, onClick }: AlertRowProps) {
  if (count === 0) return null;
  const layout = 'w-full p-2.5 rounded-sm border flex items-center gap-2';
  const content = (
    <>
      <RowIcon size={16} weight="bold" className="shrink-0" />
      <span className="text-xs font-semibold truncate flex-1 text-left">
        {label}
      </span>
      <span className="px-2 py-0.5 rounded-sm bg-white/70 text-[11px] font-bold font-mono">
        {count}
      </span>
    </>
  );

  return onClick ? (
    <Button
      variant="custom"
      onClick={onClick}
      className={`${layout} bg-on-primary-container/50 border-peach-border-strong text-primary-container cursor-pointer hover:bg-on-primary-container transition-colors`}
    >
      {content}
    </Button>
  ) : (
    <div
      className={`${layout} bg-surface-container-low border-surface-container-highest text-on-surface-variant`}
    >
      {content}
    </div>
  );
}
