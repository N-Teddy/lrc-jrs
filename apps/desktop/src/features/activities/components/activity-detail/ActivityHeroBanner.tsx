import { useTranslation } from '@jrs/client-core';
import type { IActivity } from '@jrs/shared';
import {
  Buildings,
  CalendarBlank,
  Clock,
  CloudArrowUp,
  Lock,
  MapPin,
  UserCheck,
  XCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import type { ReactNode } from 'react';
import { Button } from '../../../../components/Button';
import type {
  formatActivityDateRange,
  getActivityStatusConfig,
  getActivityTypeConfig,
} from '../../utils/activity-ui.utils';

interface ActivityHeroBannerProps {
  activity: IActivity;
  typeConfig: ReturnType<typeof getActivityTypeConfig>;
  statusConfig: ReturnType<typeof getActivityStatusConfig>;
  dateInfo: ReturnType<typeof formatActivityDateRange>;
  isParticipating: boolean;
  isLocked: boolean;
  isCancelled: boolean;
  isDayOfActivityOrLater: boolean;
  canManageActivity: boolean;
  canShowReportUi: boolean;
  reportsCount: number;
  isCurrentUserAp: boolean;
  onTrackAttendance: () => void;
  onUploadReport: () => void;
  actions?: ReactNode;
}

export const ActivityHeroBanner: React.FC<ActivityHeroBannerProps> = ({
  activity,
  typeConfig,
  statusConfig,
  dateInfo,
  isParticipating,
  isLocked,
  isCancelled,
  isDayOfActivityOrLater,
  canManageActivity,
  canShowReportUi,
  reportsCount,
  isCurrentUserAp,
  onTrackAttendance,
  onUploadReport,
  actions,
}) => {
  const { t } = useTranslation();

  return (
    <section className="bg-white rounded-xl border border-surface-container-highest shadow-xs p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
      <div className="flex flex-col gap-3 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-sm text-xs font-bold border ${typeConfig.badgeBg} ${typeConfig.badgeText} ${typeConfig.badgeBorder}`}
          >
            <typeConfig.icon size={14} weight="bold" />
            <span>{typeConfig.label}</span>
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-sm text-xs font-semibold border ${statusConfig.badgeBg} ${statusConfig.badgeText} ${statusConfig.badgeBorder}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${statusConfig.dotColor} ${
                statusConfig.isPulse ? 'animate-pulse' : ''
              }`}
            />
            <span>{statusConfig.label}</span>
          </span>

          <span className="px-2.5 py-1 rounded-sm text-xs font-mono font-bold bg-surface-container-low text-on-surface-variant border border-surface-container-highest">
            {activity.town?.name || activity.town?.code}{' '}
            {t('activities:detail.hub', 'Hub')}
          </span>

          {isParticipating && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-xs font-bold bg-brand-secondary-subtle border border-secondary-container text-brand-secondary">
              <Buildings size={13} weight="bold" />
              <span>
                {t('activities:detail.interTownHost', {
                  host:
                    activity.hostTown?.name ||
                    activity.town?.name ||
                    t('activities:detail.otherHost', 'Other'),
                  defaultValue: 'Inter-Town · Host: {{host}}',
                })}
              </span>
            </span>
          )}

          {isLocked && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-xs font-bold bg-warning-subtle border border-warning-border text-on-peach-container">
              <Lock size={13} weight="bold" />
              <span>
                {t('activities:detail.attendanceSealed', 'Attendance Sealed')}
              </span>
            </span>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-on-surface tracking-tight leading-snug">
          {activity.title}
        </h1>

        <div className="flex items-center gap-4 text-xs text-on-surface-variant flex-wrap">
          <div className="flex items-center gap-1.5">
            <CalendarBlank
              size={16}
              weight="bold"
              className="text-primary-container"
            />
            <span className="font-semibold text-on-surface">
              {dateInfo.dateRange}
            </span>
            <span className="text-outline">· {dateInfo.timeRange}</span>
          </div>

          {activity.town?.name && (
            <div className="flex items-center gap-1.5">
              <MapPin
                size={16}
                weight="fill"
                className="text-brand-secondary"
              />
              <span className="font-medium text-on-surface">
                {t('activities:detail.hostPrefix', {
                  host: activity.town.name,
                  defaultValue: 'Host: {{host}}',
                })}
              </span>
            </div>
          )}

          {activity.includedTowns && activity.includedTowns.length > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-on-surface-variant">
              <Buildings
                size={14}
                weight="duotone"
                className="text-primary-container"
              />
              <span>
                {t('activities:detail.participatingPrefix', {
                  towns: activity.includedTowns
                    .map((town) => town.name)
                    .join(', '),
                  defaultValue: 'Participating: {{towns}}',
                })}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Primary Action Button */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
        {isCancelled ? (
          <div className="h-11 px-5 rounded-md bg-error-container/60 border border-error-container text-error font-bold text-xs flex items-center justify-center gap-2 select-none shadow-2xs">
            <XCircle size={18} weight="bold" />
            <span>
              {t('activities:detail.activityCancelled', 'Activity Cancelled')}
            </span>
          </div>
        ) : !isDayOfActivityOrLater ? (
          <div
            className="h-11 px-5 rounded-md bg-surface-container-low border border-surface-container-highest text-outline font-semibold text-xs flex items-center justify-center gap-2 select-none shadow-2xs"
            title={t(
              'activities:detail.attendanceOpensOnDayTooltip',
              'Attendance roll-call opens on the day of the activity',
            )}
          >
            <Clock size={18} weight="bold" className="text-primary-container" />
            <span>
              {t(
                'activities:detail.attendanceOpensOnDay',
                'Attendance Opens on Activity Day',
              )}
            </span>
          </div>
        ) : !canManageActivity ? (
          <div
            className="h-11 px-5 rounded-md bg-surface-container-low border border-surface-container-highest text-outline font-semibold text-xs flex items-center justify-center gap-2 select-none shadow-2xs"
            title={t(
              'activities:detail.hostTownEventTooltip',
              'Attendance is managed exclusively by the host town Contact Person',
            )}
          >
            <Buildings
              size={18}
              weight="duotone"
              className="text-primary-container"
            />
            <span>
              {t('activities:detail.hostTownEvent', {
                host:
                  activity.hostTown?.name ||
                  activity.town?.name ||
                  t('activities:detail.hostFallback', 'Host'),
                defaultValue: 'Host Town Event ({{host}})',
              })}
            </span>
          </div>
        ) : (
          <Button
            variant="custom"
            type="button"
            onClick={onTrackAttendance}
            disabled={isLocked && !isCurrentUserAp}
            className={`h-11 px-5 rounded-md font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs ${
              isLocked && !isCurrentUserAp
                ? 'bg-outline/30 text-outline cursor-not-allowed'
                : 'bg-primary-container hover:bg-brand-primary-hover text-white'
            }`}
            title={
              isLocked && !isCurrentUserAp
                ? t(
                    'activities:detail.attendanceSealedTooltip',
                    'Attendance roll-call is sealed. Only an AP can modify.',
                  )
                : t(
                    'activities:detail.trackAttendanceTooltip',
                    'Open live attendance roll-call roster',
                  )
            }
          >
            <UserCheck size={18} weight="bold" />
            <span>
              {isLocked
                ? isCurrentUserAp
                  ? t(
                      'activities:detail.modifyAttendanceAp',
                      'Modify Attendance (AP Override)',
                    )
                  : t('activities:detail.attendanceSealed', 'Attendance Sealed')
                : t('activities:detail.trackAttendance', 'Track Attendance')}
            </span>
          </Button>
        )}

        {canShowReportUi && (
          <Button
            variant="custom"
            type="button"
            onClick={onUploadReport}
            className="h-11 px-4 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest text-on-surface font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
          >
            <CloudArrowUp
              size={18}
              weight="bold"
              className="text-primary-container"
            />
            <span>
              {reportsCount > 0
                ? t('activities:detail.manageReportsCount', {
                    count: reportsCount,
                    defaultValue: `Manage Reports (${reportsCount})`,
                  })
                : t('activities:detail.uploadReport', 'Upload Report')}
            </span>
          </Button>
        )}

        {actions}
      </div>
    </section>
  );
};
