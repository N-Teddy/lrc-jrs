import { useTranslation } from '@jrs/client-core';
import type { IDashboardKpis } from '@jrs/shared';
import {
  CalendarBlank,
  ChartLineUp,
  Sparkle,
  Users,
} from '@phosphor-icons/react';
import type React from 'react';
import { colors } from '../../../constants/colors';

interface DashboardKpiBannerProps {
  kpis: IDashboardKpis;
}

export const DashboardKpiBanner: React.FC<DashboardKpiBannerProps> = ({
  kpis,
}) => {
  const { t } = useTranslation();

  // 1. Members JR ratio
  const totalMbrs = Math.max(1, kpis.totalMembers);
  const jrSharePct = Math.round((kpis.activeJrCount / totalMbrs) * 100);
  const pcSharePct = Math.max(
    0,
    Math.round((kpis.activePcCount / totalMbrs) * 100),
  );

  // 2. Attendance radial gauge constants (r = 15 => circumference ~ 94.25)
  const attendanceCircumference = 2 * Math.PI * 15;
  const clampedRate = Math.min(100, Math.max(0, kpis.averageAttendanceRate));
  const attendanceOffset =
    attendanceCircumference - (clampedRate / 100) * attendanceCircumference;

  // 3. Guest ratio radial gauge
  const guestRate = Math.min(100, Math.max(0, kpis.guestAttendanceRate));
  const guestCircumference = 2 * Math.PI * 15;
  const guestOffset =
    guestCircumference - (guestRate / 100) * guestCircumference;

  // 4. Activity status proportion
  const totalActivities =
    kpis.upcomingActivitiesCount + kpis.completedActivitiesCount;
  const completedPct =
    totalActivities > 0
      ? Math.round((kpis.completedActivitiesCount / totalActivities) * 100)
      : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
      {/* 1. Community Members Card with Proportional Segment Meter */}
      <div className="bg-white rounded-2xl border border-surface-container-highest shadow-xs p-4 flex flex-col justify-between transition-all hover:border-border-strong hover:shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold text-outline uppercase tracking-wider">
              {t('dashboard:kpis.communityMembers', 'Membres Communauté')}
            </p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <h4 className="text-2xl font-black text-on-surface font-mono">
                {kpis.totalMembers}
              </h4>
              <span className="text-[11px] text-outline">
                {t('dashboard:kpis.registered', 'inscrits')}
              </span>
            </div>
          </div>
          <div className="w-9 h-9 rounded-sm bg-on-primary-container text-primary-container flex items-center justify-center border border-peach-container shrink-0">
            <Users size={20} weight="duotone" />
          </div>
        </div>

        {/* Visual Diagram: Horizontal Segmented Balance Bar */}
        <div className="mt-3">
          <div className="flex items-center justify-between text-[10px] font-semibold text-on-surface-variant mb-1">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-primary-container" />
              <span>
                {kpis.activeJrCount} JR ({jrSharePct}%)
              </span>
            </span>
            <span className="flex items-center gap-1">
              <span>
                {kpis.activePcCount} PC ({pcSharePct}%)
              </span>
              <span className="w-2 h-2 rounded-full bg-on-surface-variant" />
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-surface-container-low flex overflow-hidden border border-surface-container-highest">
            <div
              style={{ width: `${jrSharePct}%` }}
              className="bg-primary-container transition-all duration-500"
              title={t('dashboard:kpis.jrTooltip', {
                count: kpis.activeJrCount,
                defaultValue: 'Jeunes Relais: {{count}}',
              })}
            />
            <div
              style={{ width: `${pcSharePct}%` }}
              className="bg-on-surface-variant transition-all duration-500"
              title={t('dashboard:kpis.pcTooltip', {
                count: kpis.activePcCount,
                defaultValue: 'Personnes Contact: {{count}}',
              })}
            />
          </div>
        </div>
      </div>

      {/* 2. Turnout Rate with Radial Donut Gauge */}
      <div className="bg-white rounded-2xl border border-surface-container-highest shadow-xs p-4 flex flex-col justify-between transition-all hover:border-border-strong hover:shadow-2xs">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-outline uppercase tracking-wider">
              {t('dashboard:kpis.attendanceRate', 'Taux d’Assiduité')}
            </p>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <h4 className="text-2xl font-black text-brand-secondary font-mono">
                {kpis.averageAttendanceRate}%
              </h4>
            </div>
            <p className="text-[11px] text-on-surface-variant mt-1 font-medium">
              {kpis.averageAttendanceRate >= 75
                ? t(
                    'dashboard:kpis.attendanceExcellent',
                    'Excellente assiduité',
                  )
                : kpis.averageAttendanceRate >= 50
                  ? t(
                      'dashboard:kpis.attendanceRegular',
                      'Participation régulière',
                    )
                  : t(
                      'dashboard:kpis.attendanceLow',
                      'Participation à dynamiser',
                    )}
            </p>
          </div>

          {/* Visual Diagram: Circular SVG Radial Ring Gauge */}
          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <svg className="w-12 h-12 -rotate-90" viewBox="0 0 36 36">
              <circle
                cx="18"
                cy="18"
                r="15"
                fill="none"
                stroke={colors.secondarySubtle}
                strokeWidth="3.5"
              />
              <circle
                cx="18"
                cy="18"
                r="15"
                fill="none"
                stroke={colors.secondary}
                strokeWidth="3.5"
                strokeDasharray={attendanceCircumference}
                strokeDashoffset={attendanceOffset}
                strokeLinecap="round"
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center text-brand-secondary">
              <ChartLineUp size={16} weight="bold" />
            </div>
          </div>
        </div>

        <div className="mt-2.5 pt-2 border-t border-surface-container flex items-center justify-between text-[11px] text-outline">
          <span>{t('dashboard:kpis.avgSessions', 'Moyenne des séances')}</span>
          <span className="font-semibold text-brand-secondary">
            {t('dashboard:kpis.parishRegularity', 'Régularité paroissiale')}
          </span>
        </div>
      </div>

      {/* 3. External Reach & Guests with Circular Reach Gauge */}
      <div className="bg-white rounded-2xl border border-surface-container-highest shadow-xs p-4 flex flex-col justify-between transition-all hover:border-border-strong hover:shadow-2xs">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-outline uppercase tracking-wider">
              {t('dashboard:kpis.outreachGuests', 'Rayonnement & Invités')}
            </p>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <h4 className="text-2xl font-black text-primary-container font-mono">
                {kpis.totalGuestsReached}
              </h4>
              <span className="text-[11px] text-outline">
                {t('dashboard:kpis.guests', 'invités')}
              </span>
            </div>
            <p className="text-[11px] text-on-surface-variant mt-1 font-medium">
              {t('dashboard:kpis.audienceShare', {
                rate: kpis.guestAttendanceRate,
                defaultValue: '{{rate}}% de l’audience',
              })}
            </p>
          </div>

          {/* Visual Diagram: Circular Radial Outreach Gauge */}
          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <svg className="w-12 h-12 -rotate-90" viewBox="0 0 36 36">
              <circle
                cx="18"
                cy="18"
                r="15"
                fill="none"
                stroke={colors.primarySubtle}
                strokeWidth="3.5"
              />
              <circle
                cx="18"
                cy="18"
                r="15"
                fill="none"
                stroke={colors.primary}
                strokeWidth="3.5"
                strokeDasharray={guestCircumference}
                strokeDashoffset={guestOffset}
                strokeLinecap="round"
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center text-primary-container">
              <Sparkle size={16} weight="fill" />
            </div>
          </div>
        </div>

        <div className="mt-2.5 pt-2 border-t border-surface-container flex items-center justify-between text-[11px] text-outline">
          <span>
            {t('dashboard:kpis.externalOutreach', 'Ouverture extérieure')}
          </span>
          <span className="font-semibold text-primary-container">
            {t('dashboard:kpis.activeEvangelization', 'Évangélisation active')}
          </span>
        </div>
      </div>

      {/* 4. Upcoming Activities with Dial Meter */}
      <div className="bg-white rounded-2xl border border-surface-container-highest shadow-xs p-4 flex flex-col justify-between transition-all hover:border-border-strong hover:shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold text-outline uppercase tracking-wider">
              {t('dashboard:kpis.plannedActivities', 'Activités Planifiées')}
            </p>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <h4 className="text-2xl font-black text-on-surface font-mono">
                {kpis.upcomingActivitiesCount}
              </h4>
              <span className="text-[11px] text-outline">
                {t('dashboard:kpis.upcoming', 'à venir')}
              </span>
            </div>
          </div>
          <div className="w-9 h-9 rounded-sm bg-surface-container-low text-on-surface-variant flex items-center justify-center border border-surface-container-highest shrink-0">
            <CalendarBlank size={20} weight="duotone" />
          </div>
        </div>

        {/* Visual Diagram: Mini Progress Track for Session Pipeline */}
        <div className="mt-3">
          <div className="flex items-center justify-between text-[10px] text-on-surface-variant mb-1 font-semibold">
            <span>
              {t('dashboard:kpis.completedCount', {
                count: kpis.completedActivitiesCount,
                defaultValue: '{{count}} complétées',
              })}
            </span>
            <span>
              {t('dashboard:kpis.pendingCount', {
                count: kpis.upcomingActivitiesCount,
                defaultValue: '{{count}} en attente',
              })}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-surface-container-low overflow-hidden border border-surface-container-highest">
            <div
              style={{ width: `${completedPct}%` }}
              className="h-full bg-brand-secondary transition-all duration-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
