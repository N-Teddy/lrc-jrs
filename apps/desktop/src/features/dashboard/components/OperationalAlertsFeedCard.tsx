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
import { chartColors, colors } from '../../../constants/colors';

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

  // Compute operational health score (100% when 0 alerts, scales down smoothly)
  const healthScore = Math.max(
    10,
    Math.min(100, Math.round(100 - totalAlertsCount * 1.2)),
  );

  const gaugeColor =
    healthScore >= 80
      ? colors.secondary
      : healthScore >= 50
        ? chartColors.deepOrange
        : colors.primary;

  // Semi-circle arc geometry (radius = 36 => arc length = PI * 36 ~ 113.1)
  const arcRadius = 36;
  const arcLength = Math.PI * arcRadius;
  const arcOffset = arcLength - (healthScore / 100) * arcLength;

  return (
    <div className="bg-white rounded-2xl border border-surface-container-highest shadow-xs p-5 flex flex-col justify-between transition-all hover:border-border-strong">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-surface-container">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-on-primary-container text-primary-container flex items-center justify-center border border-peach-container">
            <BellSimpleRinging size={18} weight="duotone" />
          </div>
          <div>
            <h3 className="font-bold text-xs text-on-surface">
              {t('dashboard:alerts.title', 'Alertes & Santé Opérationnelle')}
            </h3>
            <p className="text-[11px] text-outline">
              {t(
                'dashboard:alerts.subtitle',
                'Actions administratives & Mobilité',
              )}
            </p>
          </div>
        </div>

        {totalAlertsCount > 0 ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-tertiary-fixed text-tertiary text-[10px] font-bold border border-peach-border-strong">
            {t('dashboard:alerts.toProcess', {
              count: totalAlertsCount,
              defaultValue: '{{count}} à traiter',
            })}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-secondary-subtle text-brand-secondary text-[10px] font-bold border border-secondary-container">
            {t('dashboard:alerts.upToDate', 'À jour')}
          </span>
        )}
      </div>

      <div className="py-3 flex flex-col gap-4 flex-1">
        {/* Visual Diagram: Semi-Circular Operational Health Meter */}
        <div className="p-3 rounded-sm bg-gradient-to-r from-surface-container-low/70 via-white to-surface-container-low/70 border border-surface-container-highest flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
              {t('dashboard:alerts.complianceIndex', 'Indice de Conformité')}
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span
                className="text-xl font-black font-mono leading-none"
                style={{ color: gaugeColor }}
              >
                {healthScore}%
              </span>
              <span className="text-[11px] font-semibold text-on-surface-variant">
                {healthScore >= 80
                  ? t('dashboard:alerts.scoreExcellent', 'Excellente tenue')
                  : healthScore >= 50
                    ? t(
                        'dashboard:alerts.scoreRecommended',
                        'Actions recommandées',
                      )
                    : t(
                        'dashboard:alerts.scoreRequired',
                        'Vérifications requises',
                      )}
              </span>
            </div>
            <p className="text-[10px] text-outline mt-1">
              {totalAlertsCount === 0
                ? t(
                    'dashboard:alerts.allArchived',
                    'Tous les registres et rapports sont archivés.',
                  )
                : t('dashboard:alerts.pendingFormalities', {
                    count: totalAlertsCount,
                    defaultValue:
                      '{{count}} formalité(s) administrative(s) en attente.',
                  })}
            </p>
          </div>

          {/* SVG Semi-Circle Dial */}
          <div className="relative w-24 h-14 shrink-0 flex items-end justify-center overflow-hidden">
            <svg viewBox="0 0 100 56" className="w-24 h-14">
              {/* Background Arc */}
              <path
                d="M 14 50 A 36 36 0 0 1 86 50"
                fill="none"
                stroke={colors.containerHighest}
                strokeWidth="7"
                strokeLinecap="round"
              />
              {/* Colored Gauge Fill Arc */}
              <path
                d="M 14 50 A 36 36 0 0 1 86 50"
                fill="none"
                stroke={gaugeColor}
                strokeWidth="7"
                strokeDasharray={arcLength}
                strokeDashoffset={arcOffset}
                strokeLinecap="round"
                className="transition-all duration-700 ease-out"
              />
            </svg>
          </div>
        </div>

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
                    'Registres de présence non scellés',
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
                    'Rapports Drive en attente de dépôt',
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
                {t('dashboard:alerts.manage', 'Gérer')}
              </Button>
            )}
          </div>

          {transfers.length === 0 ? (
            <p className="text-xs text-outline italic py-1">
              {t(
                'dashboard:alerts.noTransfers',
                'Aucun transfert récent entre paroisses.',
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
                  className="flex items-center justify-between gap-2 text-xs text-on-surface-variant p-1.5 rounded-lg hover:bg-surface-container-low transition-colors"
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
                      className="bg-surface-container px-2 py-0.5 rounded-md text-on-surface-variant truncate max-w-[80px]"
                      title={cleanFrom}
                    >
                      {cleanFrom}
                    </span>
                    <span className="text-outline">→</span>
                    <span
                      className="bg-on-primary-container text-primary-container px-2 py-0.5 rounded-md font-bold truncate max-w-[80px]"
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
          {t('dashboard:alerts.footerStatus', 'Vérifications actives')}
        </span>
      </div>
    </div>
  );
};
