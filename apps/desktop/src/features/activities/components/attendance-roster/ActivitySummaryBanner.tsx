import { useTranslation } from '@jrs/client-core';
import { ActivityStatus, type IActivity } from '@jrs/shared';
import {
  CalendarBlank,
  MapPin,
  ShieldCheck,
  UserCheck,
  Users,
} from '@phosphor-icons/react';
import type React from 'react';
import type { useAttendanceRoster } from '../../hooks/use-attendance-roster';
import {
  formatActivityDateRange,
  getActivityTypeConfig,
} from '../../utils/activity-ui.utils';

type RosterState = ReturnType<typeof useAttendanceRoster>;

interface ActivitySummaryBannerProps {
  activity: IActivity;
  roster: RosterState;
  embedded: boolean;
}

export const ActivitySummaryBanner: React.FC<ActivitySummaryBannerProps> = ({
  activity,
  roster,
  embedded,
}) => {
  const { t } = useTranslation(['attendance', 'towns', 'common']);
  const {
    totalPresentCount,
    totalTownMembers,
    membersPresentCount,
    guestsPresentCount,
    turnoutRate,
  } = roster;
  const typeConfig = getActivityTypeConfig(activity.activityType);
  const dateInfo = formatActivityDateRange(
    activity.startDate,
    activity.endDate,
  );

  return (
    <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs p-6 flex flex-col gap-5">
      {!embedded && (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-surface-container-highest">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${typeConfig.badgeBg} ${typeConfig.badgeText} ${typeConfig.badgeBorder}`}
              >
                <span>{typeConfig.label}</span>
              </span>

              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container-low border border-surface-container-highest text-xs font-medium text-on-surface-variant">
                <MapPin
                  size={13}
                  weight="fill"
                  className="text-brand-secondary"
                />
                <span>
                  {activity.town?.name || 'Local'} Hub (
                  {activity.town?.code || 'HUB'})
                </span>
              </span>

              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container-low border border-surface-container-highest text-xs font-medium text-on-surface-variant">
                <CalendarBlank
                  size={13}
                  weight="bold"
                  className="text-primary-container"
                />
                <span>
                  {dateInfo.dateRange} · {dateInfo.timeRange}
                </span>
              </span>

              {activity.status === ActivityStatus.IN_PROGRESS && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-secondary-subtle border border-secondary-container text-xs font-bold text-brand-secondary">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary animate-ping" />
                  <span>
                    {t('activities:roster.liveSession', 'Live Session')}
                  </span>
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-on-surface tracking-tight">
              {activity.title}
            </h1>

            {activity.notes && (
              <p className="text-xs text-on-surface-variant leading-relaxed max-w-3xl">
                {activity.notes}
              </p>
            )}
          </div>

          <div className="flex flex-col items-start lg:items-end gap-1 text-xs text-outline shrink-0">
            <span className="font-mono text-[11px]">
              Hub:{' '}
              <strong className="text-on-surface">
                {activity.town?.name || 'Local'}
              </strong>
            </span>
            <span className="font-mono text-[10px]">
              ID: #{activity.id.slice(-8).toUpperCase()}
            </span>
          </div>
        </div>
      )}

      {/* 3. Live Turnout Counter Strip (Strictly 4 KPIs, No Excused) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {/* KPI 1: Total Present */}
        <div className="bg-surface-container-low rounded-xl p-3.5 border border-surface-container-highest flex flex-col justify-between">
          <div className="flex items-center justify-between text-outline">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              {t('attendance:metrics.totalPresent')}
            </span>
            <UserCheck
              size={18}
              weight="duotone"
              className="text-primary-container"
            />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-extrabold text-on-surface leading-none">
              {totalPresentCount}
            </span>
            <span className="text-xs text-brand-secondary font-semibold">
              / {totalTownMembers} Target
            </span>
          </div>
        </div>

        {/* KPI 2: Members Present */}
        <div className="bg-surface-container-low rounded-xl p-3.5 border border-surface-container-highest flex flex-col justify-between">
          <div className="flex items-center justify-between text-outline">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              {t('attendance:metrics.membersPresent')}
            </span>
            <Users
              size={18}
              weight="duotone"
              className="text-brand-secondary"
            />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-extrabold text-on-surface leading-none">
              {membersPresentCount}
            </span>
            <span className="text-xs text-outline">
              of {totalTownMembers} Town
            </span>
          </div>
        </div>

        {/* KPI 3: Guests Present */}
        <div className="bg-surface-container-low rounded-xl p-3.5 border border-surface-container-highest flex flex-col justify-between">
          <div className="flex items-center justify-between text-outline">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              {t('attendance:metrics.guestsPresent')}
            </span>
            <Users
              size={18}
              weight="duotone"
              className="text-primary-container"
            />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-extrabold text-on-surface leading-none">
              {guestsPresentCount}
            </span>
            <span className="text-xs text-brand-secondary font-semibold">
              {t('activities:roster.walkIns', 'Walk-ins')}
            </span>
          </div>
        </div>

        {/* KPI 4: Turnout Rate */}
        <div className="bg-surface-container-low rounded-xl p-3.5 border border-surface-container-highest flex flex-col justify-between">
          <div className="flex items-center justify-between text-outline">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              {t('attendance:metrics.rate')}
            </span>
            <ShieldCheck
              size={18}
              weight="duotone"
              className="text-brand-secondary"
            />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-extrabold text-primary-container leading-none">
              {turnoutRate}%
            </span>
            <span className="text-xs text-brand-secondary font-semibold">
              {t('activities:roster.active', 'Active')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
