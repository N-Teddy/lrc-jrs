import { useTranslation } from '@jrs/client-core';
import type { IOperationalAlerts, IRecentTransferItem } from '@jrs/shared';
import {
  ArrowsLeftRight,
  BellSimpleRinging,
  FileText,
  LockSimple,
  ShieldCheck,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';

interface OperationalAlertsFeedCardProps {
  alerts: IOperationalAlerts;
  transfers: IRecentTransferItem[];
  onNavigateToIntake?: () => void;
  onNavigateToTransfers?: () => void;
}

export const OperationalAlertsFeedCard: React.FC<
  OperationalAlertsFeedCardProps
> = ({ alerts, transfers, onNavigateToIntake, onNavigateToTransfers }) => {
  const { t } = useTranslation();
  const totalAlertsCount =
    alerts.pendingIntakesCount +
    alerts.unsealedAttendanceCount +
    alerts.missingReportsCount;

  return (
    <div className="bg-white rounded-sm border border-surface-container-highest shadow-xs p-5 flex flex-col justify-between transition-all hover:border-border-strong">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-surface-container">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-sm bg-on-primary-container text-primary-container flex items-center justify-center border border-peach-container">
            <BellSimpleRinging size={18} weight="duotone" />
          </div>
          <div>
            <h3 className="font-bold text-xs text-on-surface">
              {t('dashboard:alerts.title', 'Alertes & SantÃ© OpÃ©rationnelle')}
            </h3>
            <p className="text-[11px] text-outline">
              {t(
                'dashboard:alerts.subtitle',
                'Actions administratives & MobilitÃ©',
              )}
            </p>
          </div>
        </div>

        {totalAlertsCount > 0 ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-tertiary-fixed text-tertiary text-[10px] font-bold border border-peach-border-strong">
            {t('dashboard:alerts.toProcess', {
              count: totalAlertsCount,
              defaultValue: '{{count}} Ã  traiter',
            })}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-secondary-subtle text-brand-secondary text-[10px] font-bold border border-secondary-container">
            {t('dashboard:alerts.upToDate', 'Ã€ jour')}
          </span>
        )}
      </div>

      <div className="py-3 flex flex-col gap-4 flex-1">
        {/* Operational Attention Items */}
        <div className="flex flex-col gap-2">
          {/* Pending Intakes */}
          {alerts.pendingIntakesCount > 0 && (
            <div
              onClick={onNavigateToIntake}
              className="p-2.5 rounded-sm bg-[#fff5f2] border border-peach-border-strong flex items-center justify-between gap-2.5 cursor-pointer hover:bg-on-primary-container transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck
                  size={16}
                  weight="fill"
                  className="text-primary-container shrink-0"
                />
                <span className="text-xs font-bold text-on-surface truncate">
                  {t(
                    'dashboard:alerts.pendingIntakes',
                    'Admissions en attente de validation',
                  )}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-sm bg-primary-container text-white text-[11px] font-bold shrink-0 font-mono">
                {alerts.pendingIntakesCount}
              </span>
            </div>
          )}

          {/* Unsealed Attendance */}
          {alerts.unsealedAttendanceCount > 0 && (
            <div className="p-2.5 rounded-sm bg-surface-container-low border border-surface-container-highest flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <LockSimple
                  size={16}
                  weight="bold"
                  className="text-outline shrink-0"
                />
                <span className="text-xs text-on-surface-variant truncate">
                  {t(
                    'dashboard:alerts.unsealedAttendance',
                    'Registres de prÃ©sence non scellÃ©s',
                  )}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-sm bg-surface-container text-on-surface-variant text-[11px] font-bold shrink-0 font-mono">
                {alerts.unsealedAttendanceCount}
              </span>
            </div>
          )}

          {/* Missing Drive Reports */}
          {alerts.missingReportsCount > 0 && (
            <div className="p-2.5 rounded-sm bg-surface-container-low border border-surface-container-highest flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <FileText
                  size={16}
                  weight="bold"
                  className="text-outline shrink-0"
                />
                <span className="text-xs text-on-surface-variant truncate">
                  {t(
                    'dashboard:alerts.missingReports',
                    'Rapports Drive en attente de dÃ©pÃ´t',
                  )}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-sm bg-surface-container text-on-surface-variant text-[11px] font-bold shrink-0 font-mono">
                {alerts.missingReportsCount}
              </span>
            </div>
          )}
        </div>

        {/* Recent Transfers Sub-section with Clean Town Badges */}
        <div className="pt-2 border-t border-surface-container flex flex-col gap-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-outline uppercase tracking-wider">
            <span>
              {t('dashboard:alerts.recentTransfers', 'Derniers Transferts')}
            </span>
            {onNavigateToTransfers && (
              <Button
                variant="custom"
                type="button"
                onClick={onNavigateToTransfers}
                className="text-primary-container hover:underline normal-case cursor-pointer text-xs"
              >
                {t('dashboard:alerts.manage', 'GÃ©rer')}
              </Button>
            )}
          </div>

          {transfers.length === 0 ? (
            <p className="text-xs text-outline italic py-1">
              {t(
                'dashboard:alerts.noTransfers',
                'Aucun transfert rÃ©cent entre paroisses.',
              )}
            </p>
          ) : (
            transfers.slice(0, 3).map((tr) => {
              // Sanitize town name if it's a 24-character hex ObjectId
              const cleanFrom = /^[0-9a-fA-F]{24}$/.test(tr.fromTownName)
                ? t('dashboard:alerts.originParish', 'Paroisse origine')
                : tr.fromTownName;
              const cleanTo = /^[0-9a-fA-F]{24}$/.test(tr.toTownName)
                ? t('dashboard:alerts.hostParish', 'Paroisse accueil')
                : tr.toTownName;

              return (
                <div
                  key={tr.id}
                  className="flex items-center justify-between gap-2 text-xs text-on-surface-variant p-1.5 rounded-sm hover:bg-surface-container-low transition-colors"
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1 truncate">
                    <ArrowsLeftRight
                      size={13}
                      className="text-outline shrink-0"
                    />
                    <span className="font-bold text-on-surface truncate">
                      {tr.memberName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] font-semibold shrink-0">
                    <span
                      className="bg-surface-container px-2 py-0.5 rounded-sm text-on-surface-variant truncate max-w-[80px]"
                      title={cleanFrom}
                    >
                      {cleanFrom}
                    </span>
                    <span className="text-outline">â†’</span>
                    <span
                      className="bg-on-primary-container text-primary-container px-2 py-0.5 rounded-sm font-bold truncate max-w-[80px]"
                      title={cleanTo}
                    >
                      {cleanTo}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="pt-2.5 border-t border-surface-container flex items-center justify-between text-[11px] text-outline">
        <span>
          {t('dashboard:alerts.footerLabel', 'Coordination paroissiale')}
        </span>
        <span className="font-semibold text-primary-container">
          {t('dashboard:alerts.footerStatus', 'VÃ©rifications actives')}
        </span>
      </div>
    </div>
  );
};
