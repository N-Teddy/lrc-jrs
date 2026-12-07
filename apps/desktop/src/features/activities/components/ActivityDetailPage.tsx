import {
  useAttendanceQuery,
  useAuth,
  useDeleteActivityReportMutation,
  useLockAttendanceMutation,
  useTownContext,
  useTranslation,
  useUnlockAttendanceMutation,
  useUpdateActivityMutation,
} from '@jrs/client-core';
import {
  ActivityStatus,
  AttendanceStatus,
  AttendeeType,
  type IActivity,
  type IActivityReport,
} from '@jrs/shared';
import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowSquareOut,
  Buildings,
  CalendarBlank,
  Clock,
  ClockCounterClockwise,
  CloudArrowUp,
  Eye,
  FileDoc,
  FilePdf,
  FileText,
  HardDrives,
  Info,
  Lock,
  LockOpen,
  MapPin,
  PencilSimple,
  Plus,
  Trash,
  UserCheck,
  WarningCircle,
  X,
  XCircle,
} from '@phosphor-icons/react';
import { openUrl } from '@tauri-apps/plugin-opener';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import emptyDriveJpg from '../../../assets/illustrations/empty-drive.jpg';
import { EmptyState } from '../../../components';
import { ActivityDetailTab } from '../../../constants/enums';
import {
  formatActivityDateRange,
  getActivityStatusConfig,
  getActivityTypeConfig,
} from '../utils/activity-ui.utils';
import { ActivityAttendanceRoster } from './ActivityAttendanceRoster';
import { ActivityHistoryTimeline } from './ActivityHistoryTimeline';
import { ActivityReportUploadModal } from './ActivityReportUploadModal';
import { CancelActivityModal } from './CancelActivityModal';
import { DriveFilePreviewModal } from './DriveFilePreviewModal';

interface ActivityDetailPageProps {
  activity: IActivity;
  onBack: () => void;
  onTrackAttendance?: (activity: IActivity) => void;
  onEditActivity: (activity: IActivity) => void;
  onDeleteActivity?: (activity: IActivity) => void;
  isPrivileged: boolean;
  initialTab?: ActivityDetailTab;
}

export const ActivityDetailPage: React.FC<ActivityDetailPageProps> = ({
  activity,
  onBack,
  onTrackAttendance: _onTrackAttendance,
  onEditActivity,
  onDeleteActivity,
  isPrivileged,
  initialTab = ActivityDetailTab.Overview,
}) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { canWrite, activeTownId } = useTownContext();
  const isHostTown =
    !activeTownId || activeTownId === (activity.hostTownId || activity.townId);
  const isParticipating = Boolean(
    activeTownId &&
      !isHostTown &&
      activity.includedTownIds?.includes(activeTownId),
  );
  const canManageActivity = canWrite && (isHostTown || isPrivileged);

  const [activeTabState, setActiveTab] =
    useState<ActivityDetailTab>(initialTab);

  const history = activity.changeHistory || [];

  useEffect(() => {
    if (initialTab === ActivityDetailTab.History && history.length === 0) {
      setActiveTab(ActivityDetailTab.Overview);
    } else if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, history.length]);

  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [reportToDelete, setReportToDelete] = useState<IActivityReport | null>(
    null,
  );
  const [previewFile, setPreviewFile] = useState<IActivityReport | null>(null);
  const [lockPromptOpen, setLockPromptOpen] = useState(false);
  const [lockReason, setLockReason] = useState('');

  // Attendance live data
  const { data: attendanceData } = useAttendanceQuery(activity.id);

  const lockMutation = useLockAttendanceMutation();
  const unlockMutation = useUnlockAttendanceMutation();
  const deleteReportMutation = useDeleteActivityReportMutation();
  const updateActivityMutation = useUpdateActivityMutation();

  const isCurrentUserAp = user?.role === 'AP';
  const isLocked = Boolean(
    activity.isAttendanceLocked || attendanceData?.isLocked,
  );

  const now = new Date();
  const startDate = new Date(activity.startDate);
  const startDay = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate(),
    0,
    0,
    0,
    0,
  );
  const todayDay = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0,
  );
  const isDayOfActivityOrLater = todayDay.getTime() >= startDay.getTime();
  const isCancelled = activity.status === ActivityStatus.CANCELLED;
  const isScheduled = activity.status === ActivityStatus.SCHEDULED;
  const isPastActivity = now >= new Date(activity.endDate);
  const isCompleted = activity.status === ActivityStatus.COMPLETED;
  const isFinished = isCompleted || isPastActivity;
  const canShowReportUi = isCompleted && isPastActivity && !isCancelled;
  const canShowCheckInBanner =
    isLocked || (!isScheduled && !isCancelled && isDayOfActivityOrLater);

  // Existing reports list
  const reports: IActivityReport[] = useMemo(() => {
    if (activity.reports && activity.reports.length > 0) {
      return activity.reports;
    }
    return activity.report?.fileId ? [activity.report] : [];
  }, [activity.reports, activity.report]);

  const canShowReportTab = canShowReportUi && reports.length > 0;

  const activeTab =
    (!isDayOfActivityOrLater &&
      activeTabState === ActivityDetailTab.Attendance) ||
    (activeTabState === ActivityDetailTab.History && history.length === 0) ||
    (activeTabState === ActivityDetailTab.Report && !canShowReportTab)
      ? ActivityDetailTab.Overview
      : activeTabState;

  const handleCancelActivity = () => {
    setIsCancelModalOpen(true);
  };

  const handleConfirmCancel = async () => {
    await updateActivityMutation.mutateAsync({
      id: activity.id,
      dto: {
        status: ActivityStatus.CANCELLED,
        changeReason: t(
          'activities:detail.cancelReason',
          'Activity cancelled by coordinator',
        ),
      },
    });
    setIsCancelModalOpen(false);
  };

  const handleUndoCancel = async () => {
    await updateActivityMutation.mutateAsync({
      id: activity.id,
      dto: {
        status: ActivityStatus.SCHEDULED,
        changeReason: t(
          'activities:detail.restoreReason',
          'Activity cancellation reversed and restored',
        ),
      },
    });
  };

  // Attendees & Turnout KPIs
  const attendees = attendanceData?.attendees || [];
  const summary = attendanceData?.summary || {
    totalPresent: 0,
    membersPresent: 0,
    guestsPresent: 0,
  };

  const membersCount = attendees.filter(
    (a) => a.attendeeType === AttendeeType.MEMBER,
  ).length;
  const absentCount = attendees.filter(
    (a) =>
      a.attendeeType === AttendeeType.MEMBER &&
      a.status === AttendanceStatus.ABSENT,
  ).length;
  const turnoutPercent =
    membersCount > 0
      ? Math.round((summary.membersPresent / membersCount) * 100)
      : 0;

  const typeConfig = getActivityTypeConfig(activity.activityType, t);
  const statusConfig = getActivityStatusConfig(activity.status, t);
  const dateInfo = formatActivityDateRange(
    activity.startDate,
    activity.endDate,
  );

  const handleToggleLock = async () => {
    try {
      if (isLocked) {
        if (!isCurrentUserAp) return;
        await unlockMutation.mutateAsync({
          activityId: activity.id,
          reason:
            lockReason.trim() ||
            t(
              'activities:detail.lockPrompt.apOverrideDefaultReason',
              'AP Administrative Override',
            ),
        });
      } else {
        await lockMutation.mutateAsync({
          activityId: activity.id,
          reason:
            lockReason.trim() ||
            t(
              'activities:detail.lockPrompt.rollCallFinalizedReason',
              'Roll call finalized',
            ),
        });
      }
      setLockPromptOpen(false);
      setLockReason('');
    } catch {
      // Handled by mutation error toast
    }
  };

  const getFileIcon = (filename: string) => {
    const ext = filename.split('.').pop()?.toLowerCase();
    if (ext === 'pdf')
      return <FilePdf size={28} className="text-error" weight="fill" />;
    if (ext === 'doc' || ext === 'docx')
      return <FileDoc size={28} className="text-[#0284c7]" weight="fill" />;
    return (
      <FileText size={28} className="text-primary-container" weight="fill" />
    );
  };

  return (
    <div className="w-full flex flex-col gap-6 animate-in fade-in duration-200">
      {/* 1. Top Navigation & Breadcrumbs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-bold text-outline hover:text-on-surface transition-colors cursor-pointer self-start"
        >
          <ArrowLeft size={16} weight="bold" />
          <span>
            {t('activities:detail.backToActivities', 'Back to Activities')}
          </span>
        </button>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          {canManageActivity && !isFinished && (
            <button
              type="button"
              onClick={() => onEditActivity(activity)}
              className="px-3.5 py-1.5 rounded-md bg-white border border-surface-container-highest hover:bg-surface-container-low text-xs font-bold text-on-surface transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <PencilSimple size={14} weight="bold" />
              <span>
                {t('activities:detail.editActivity', 'Edit Activity')}
              </span>
            </button>
          )}

          {canManageActivity && !isCompleted && !isCancelled && (
            <button
              type="button"
              onClick={handleCancelActivity}
              className="px-3.5 py-1.5 rounded-md bg-white border border-error-container hover:bg-error-container/40 text-xs font-bold text-error transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <XCircle size={14} weight="bold" />
              <span>
                {t('activities:detail.cancelActivity', 'Cancel Activity')}
              </span>
            </button>
          )}

          {canManageActivity && isCancelled && (
            <button
              type="button"
              onClick={handleUndoCancel}
              className="px-3.5 py-1.5 rounded-md bg-white border border-secondary-container hover:bg-brand-secondary-subtle text-xs font-bold text-brand-secondary transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <ArrowCounterClockwise size={14} weight="bold" />
              <span>
                {t('activities:detail.restoreActivity', 'Restore Activity')}
              </span>
            </button>
          )}

          {/* Delete action is forbidden before activity start date per item 3 */}
          {canManageActivity &&
            isPrivileged &&
            isDayOfActivityOrLater &&
            onDeleteActivity && (
              <button
                type="button"
                onClick={() => onDeleteActivity(activity)}
                className="px-3.5 py-1.5 rounded-md bg-white border border-error-container hover:bg-error-container/40 text-xs font-bold text-error transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Trash size={14} weight="bold" />
                <span>{t('common:delete', 'Delete')}</span>
              </button>
            )}
        </div>
      </div>

      {/* Cancelled Alert Banner */}
      {isCancelled && (
        <div className="p-4 rounded-xl bg-error-container/60 border border-error-container flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-error">
            <XCircle size={20} weight="fill" />
            <span className="font-bold">
              {t(
                'activities:detail.activityCancelledNotice',
                'This activity has been cancelled.',
              )}
            </span>
          </div>
          {canManageActivity && (
            <button
              type="button"
              onClick={handleUndoCancel}
              className="px-3.5 py-1.5 rounded-md bg-white border border-error-container text-error font-bold hover:bg-error-container transition-colors cursor-pointer self-start sm:self-auto flex items-center gap-1.5"
            >
              <ArrowCounterClockwise size={14} weight="bold" />
              <span>
                {t(
                  'activities:detail.undoCancelAndRestore',
                  'Undo Cancel & Restore',
                )}
              </span>
            </button>
          )}
        </div>
      )}

      {/* 2. Activity Hero Banner */}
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
                    towns: activity.includedTowns.map((t) => t.name).join(', '),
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
              <Clock
                size={18}
                weight="bold"
                className="text-primary-container"
              />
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
            <button
              type="button"
              onClick={() => setActiveTab(ActivityDetailTab.Attendance)}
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
                    : t(
                        'activities:detail.attendanceSealed',
                        'Attendance Sealed',
                      )
                  : t('activities:detail.trackAttendance', 'Track Attendance')}
              </span>
            </button>
          )}

          {canShowReportUi && (
            <button
              type="button"
              onClick={() => setIsReportModalOpen(true)}
              className="h-11 px-4 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest text-on-surface font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
            >
              <CloudArrowUp
                size={18}
                weight="bold"
                className="text-primary-container"
              />
              <span>
                {reports.length > 0
                  ? t('activities:detail.manageReportsCount', {
                      count: reports.length,
                      defaultValue: `Manage Reports (${reports.length})`,
                    })
                  : t('activities:detail.uploadReport', 'Upload Report')}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* 3. Centralized Segmented Pill Tab Bar */}
      <div className="flex justify-center w-full">
        <div className="inline-flex p-1 rounded-lg bg-surface-container-low border border-surface-container-highest shadow-2xs gap-1">
          <button
            type="button"
            onClick={() => setActiveTab(ActivityDetailTab.Overview)}
            className={`px-4 py-2 rounded-md text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === ActivityDetailTab.Overview
                ? 'bg-white text-on-surface shadow-2xs border border-surface-container-highest/60'
                : 'text-outline hover:text-on-surface'
            }`}
          >
            <Info size={15} weight="bold" />
            <span>{t('activities:detail.tabs.overview', 'Overview')}</span>
          </button>

          {/* Attendance tab ONLY appears on or after the day of the activity */}
          {isDayOfActivityOrLater && (
            <button
              type="button"
              onClick={() => setActiveTab(ActivityDetailTab.Attendance)}
              className={`px-4 py-2 rounded-md text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === ActivityDetailTab.Attendance
                  ? 'bg-white text-on-surface shadow-2xs border border-surface-container-highest/60'
                  : 'text-outline hover:text-on-surface'
              }`}
            >
              <UserCheck size={15} weight="bold" />
              <span>
                {t('activities:detail.tabs.attendance', {
                  count: summary.totalPresent,
                  defaultValue: `Attendance (${summary.totalPresent})`,
                })}
              </span>
            </button>
          )}

          {/* Strictly conditional Report Tab - ONLY visible if activity completed, past, and has reports */}
          {canShowReportTab && (
            <button
              type="button"
              onClick={() => setActiveTab(ActivityDetailTab.Report)}
              className={`px-4 py-2 rounded-md text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === ActivityDetailTab.Report
                  ? 'bg-white text-on-surface shadow-2xs border border-surface-container-highest/60'
                  : 'text-outline hover:text-on-surface'
              }`}
            >
              <HardDrives size={15} weight="bold" />
              <span>
                {t('activities:detail.tabs.reportsCount', {
                  count: reports.length,
                  defaultValue: `Activity Reports (${reports.length})`,
                })}
              </span>
            </button>
          )}

          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab(ActivityDetailTab.History)}
              className={`px-4 py-2 rounded-md text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === ActivityDetailTab.History
                  ? 'bg-white text-on-surface shadow-2xs border border-surface-container-highest/60'
                  : 'text-outline hover:text-on-surface'
              }`}
            >
              <ClockCounterClockwise size={15} weight="bold" />
              <span>
                {t('activities:detail.tabs.history', {
                  count: history.length,
                  defaultValue: `Audit History (${history.length})`,
                })}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* 4. Tab Content Area */}

      {/* TAB 1: OVERVIEW */}
      {activeTab === ActivityDetailTab.Overview && (
        <div className="flex flex-col gap-6 animate-in fade-in duration-150">
          {/* Turnout KPI Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl p-5 border border-surface-container-highest shadow-2xs flex flex-col justify-between">
              <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
                {t('activities:detail.kpis.turnoutRate', 'Turnout Rate')}
              </span>
              <div className="text-3xl font-black text-on-surface mt-2">
                {turnoutPercent}%
              </div>
              <span className="text-[11px] text-outline mt-1">
                {t(
                  'activities:detail.kpis.registeredYouth',
                  'of registered hub youth',
                )}
              </span>
            </div>

            <div className="bg-white rounded-xl p-5 border border-surface-container-highest shadow-2xs flex flex-col justify-between">
              <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
                {t('activities:detail.kpis.totalPresent', 'Total Present')}
              </span>
              <div className="text-3xl font-black text-success-text mt-2">
                {summary.totalPresent}
              </div>
              <span className="text-[11px] text-on-surface-variant mt-1">
                {t('activities:detail.kpis.presentBreakdown', {
                  members: summary.membersPresent,
                  guests: summary.guestsPresent,
                  defaultValue: `${summary.membersPresent} members + ${summary.guestsPresent} guests`,
                })}
              </span>
            </div>

            <div className="bg-white rounded-xl p-5 border border-surface-container-highest shadow-2xs flex flex-col justify-between">
              <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
                {t('activities:detail.kpis.membersAbsent', 'Members Absent')}
              </span>
              <div className="text-3xl font-black text-error mt-2">
                {absentCount}
              </div>
              <span className="text-[11px] text-outline mt-1">
                {t('activities:detail.kpis.homeMembers', 'home hub members')}
              </span>
            </div>

            <div className="bg-white rounded-xl p-5 border border-surface-container-highest shadow-2xs flex flex-col justify-between">
              <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
                {t('activities:detail.kpis.externalGuests', 'External Guests')}
              </span>
              <div className="text-3xl font-black text-primary-container mt-2">
                {summary.guestsPresent}
              </div>
              <span className="text-[11px] text-outline mt-1">
                {t(
                  'activities:detail.kpis.visitorsWelcomed',
                  'visitors welcomed',
                )}
              </span>
            </div>
          </div>

          {/* Lock Status & Roll Call Banner */}
          {canShowCheckInBanner && (
            <div
              className={`p-4 sm:p-5 rounded-xl border flex items-center justify-between gap-4 flex-wrap shadow-2xs max-w-2xl ${
                isLocked
                  ? 'bg-[#fffbf2] border-[#fde8bb] text-on-peach-container'
                  : 'bg-success-subtle border-secondary-container text-success-text'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                    isLocked
                      ? 'bg-warning-border text-on-peach-container'
                      : 'bg-secondary-container text-success-text'
                  }`}
                >
                  {isLocked ? (
                    <Lock size={22} weight="bold" />
                  ) : (
                    <LockOpen size={22} weight="bold" />
                  )}
                </div>
                <div className="flex flex-col">
                  <span className="font-bold text-sm">
                    {isLocked
                      ? t(
                          'activities:detail.lockBanner.sealedTitle',
                          'Attendance Finalized & Sealed',
                        )
                      : t(
                          'activities:detail.lockBanner.openTitle',
                          'Attendance Open for Check-In',
                        )}
                  </span>
                  <span className="text-xs opacity-85">
                    {isLocked
                      ? t('activities:detail.lockBanner.sealedSubtitle', {
                          name:
                            activity.attendanceLockedByName ||
                            t('common:roles.administrator', 'Administrator'),
                          defaultValue: `Locked by ${activity.attendanceLockedByName || 'Administrator'} • Edits disabled without AP override`,
                        })
                      : t(
                          'activities:detail.lockBanner.openSubtitle',
                          'Active check-in session • Changes are autosaved to hub record',
                        )}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {isLocked
                  ? isCurrentUserAp && (
                      <button
                        type="button"
                        onClick={() => setLockPromptOpen(true)}
                        className="px-3.5 py-1.5 rounded-md bg-white border border-warning-border text-xs font-bold text-on-peach-container hover:bg-[#fffbf0] transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                      >
                        <LockOpen size={14} weight="bold" />
                        <span>
                          {t(
                            'activities:detail.lockBanner.unlockAp',
                            'Unlock (AP Override)',
                          )}
                        </span>
                      </button>
                    )
                  : isPrivileged && (
                      <button
                        type="button"
                        onClick={() => setLockPromptOpen(true)}
                        className="px-4 py-2 rounded-md bg-success-text hover:bg-[#233f2c] text-xs font-bold text-white transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                      >
                        <Lock size={15} weight="bold" />
                        <span>
                          {t(
                            'activities:detail.lockBanner.finalizeAndLock',
                            'Finalize & Lock Attendance',
                          )}
                        </span>
                      </button>
                    )}
              </div>
            </div>
          )}

          {/* Lock / Unlock Confirmation Prompt */}
          {canShowCheckInBanner && lockPromptOpen && (
            <div className="p-5 rounded-xl bg-white border-2 border-primary-container shadow-md flex flex-col gap-3 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-on-surface flex items-center gap-2">
                  <WarningCircle
                    size={16}
                    weight="bold"
                    className="text-primary-container"
                  />
                  <span>
                    {isLocked
                      ? t(
                          'activities:detail.lockPrompt.confirmUnlockTitle',
                          'Confirm AP Attendance Unlock',
                        )
                      : t(
                          'activities:detail.lockPrompt.confirmLockTitle',
                          'Confirm Finalizing Attendance',
                        )}
                  </span>
                </h4>
                <button
                  type="button"
                  onClick={() => setLockPromptOpen(false)}
                  className="text-outline hover:text-on-surface text-xs cursor-pointer"
                >
                  {t('common:cancel', 'Cancel')}
                </button>
              </div>
              <p className="text-xs text-on-surface-variant">
                {isLocked
                  ? t(
                      'activities:detail.lockPrompt.unlockWarning',
                      'Unlocking this attendance will allow coordinators to alter member check-in states. An audit record will be logged with your administrator credentials.',
                    )
                  : t(
                      'activities:detail.lockPrompt.lockWarning',
                      'Once locked, attendance records cannot be modified without an AP administrative override. Ensure all member and guest attendance is accurate.',
                    )}
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={lockReason}
                  onChange={(e) => setLockReason(e.target.value)}
                  placeholder={
                    isLocked
                      ? t(
                          'activities:detail.lockPrompt.unlockPlaceholder',
                          'Reason for AP override (e.g. Late check-in correction)...',
                        )
                      : t(
                          'activities:detail.lockPrompt.lockPlaceholder',
                          'Notes (Optional)...',
                        )
                  }
                  className="flex-1 px-3.5 py-2 text-xs rounded-md bg-surface-container-low border border-surface-container-highest focus:outline-none focus:border-primary-container"
                />
                <button
                  type="button"
                  onClick={handleToggleLock}
                  disabled={lockMutation.isPending || unlockMutation.isPending}
                  className={`px-4 py-2 rounded-md text-xs font-bold text-white transition-colors cursor-pointer shrink-0 ${
                    isLocked
                      ? 'bg-primary-container hover:bg-brand-primary-hover'
                      : 'bg-success-text hover:bg-[#233f2c]'
                  }`}
                >
                  {isLocked
                    ? t(
                        'activities:detail.lockPrompt.confirmUnlock',
                        'Confirm Unlock',
                      )
                    : t(
                        'activities:detail.lockPrompt.confirmLock',
                        'Confirm & Seal',
                      )}
                </button>
              </div>
            </div>
          )}

          {/* Agenda & Notes Card */}
          <div className="bg-white rounded-xl border border-surface-container-highest p-6 shadow-xs flex flex-col gap-3">
            <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
              <Info
                size={16}
                weight="bold"
                className="text-primary-container"
              />
              <span>
                {t('activities:detail.notes.title', 'Activity Agenda & Notes')}
              </span>
            </h3>
            {activity.notes ? (
              <p className="text-xs text-on-surface-variant leading-relaxed whitespace-pre-wrap bg-surface-container-low/40 p-4 rounded-lg border border-surface-container">
                {activity.notes}
              </p>
            ) : (
              <p className="text-xs text-outline italic">
                {t(
                  'activities:detail.notes.empty',
                  'No supplementary notes or agenda items recorded for this activity.',
                )}
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ATTENDANCE (Inline interactive roster) */}
      {activeTab === ActivityDetailTab.Attendance && (
        <ActivityAttendanceRoster
          activity={activity}
          isPrivileged={isPrivileged}
          embedded={true}
        />
      )}

      {/* TAB 3: ACTIVITY REPORTS (STRICTLY IF COMPLETED & PAST) */}
      {canShowReportUi && activeTab === ActivityDetailTab.Report && (
        <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs p-6 sm:p-8 flex flex-col gap-6 animate-in fade-in duration-150">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-container pb-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center shrink-0">
                <HardDrives size={24} weight="duotone" />
              </div>
              <div className="flex flex-col">
                <h3 className="text-base font-bold text-on-surface">
                  {t('activities:detail.reportsTab.title', {
                    count: reports.length,
                    defaultValue: `Google Drive Activity Reports (${reports.length})`,
                  })}
                </h3>
                <p className="text-xs text-outline">
                  {t(
                    'activities:detail.reportsTab.subtitle',
                    'Archived activity minutes, attendance summaries, photos, and documents.',
                  )}
                </p>
              </div>
            </div>

            {isPrivileged && (
              <button
                type="button"
                onClick={() => setIsReportModalOpen(true)}
                className="px-4 py-2.5 rounded-md bg-primary-container hover:bg-brand-primary-hover text-xs font-bold text-white transition-all flex items-center gap-2 shadow-2xs cursor-pointer self-start sm:self-auto"
              >
                <Plus size={15} weight="bold" />
                <span>
                  {reports.length > 0
                    ? t(
                        'activities:detail.reportsTab.uploadMore',
                        'Upload More Reports',
                      )
                    : t(
                        'activities:detail.reportsTab.uploadReports',
                        'Upload Reports',
                      )}
                </span>
              </button>
            )}
          </div>

          {reports.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-lg bg-surface-container-low/60 border border-surface-container-highest flex items-center gap-3">
                <div className="w-9 h-9 rounded-md bg-white border border-surface-container-highest text-primary-container flex items-center justify-center font-bold text-xs">
                  {reports.length}
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
                    {t(
                      'activities:detail.reportsTab.totalDocuments',
                      'Total Documents',
                    )}
                  </span>
                  <span className="text-xs font-semibold text-on-surface">
                    {t('activities:detail.reportsTab.filesArchived', {
                      count: reports.length,
                      defaultValue: `${reports.length} files archived`,
                    })}
                  </span>
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-surface-container-low/60 border border-surface-container-highest flex items-center gap-3">
                <div className="w-9 h-9 rounded-md bg-white border border-surface-container-highest text-primary-container flex items-center justify-center font-bold text-xs">
                  MB
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
                    {t('activities:detail.reportsTab.totalSize', 'Total Size')}
                  </span>
                  <span className="text-xs font-semibold text-on-surface">
                    {t('activities:detail.reportsTab.mbStored', {
                      size: (
                        reports.reduce((acc, r) => acc + (r.fileSize || 0), 0) /
                        (1024 * 1024)
                      ).toFixed(2),
                      defaultValue: `${(reports.reduce((acc, r) => acc + (r.fileSize || 0), 0) / (1024 * 1024)).toFixed(2)} MB stored`,
                    })}
                  </span>
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-surface-container-low/60 border border-surface-container-highest flex items-center gap-3">
                <div className="w-9 h-9 rounded-md bg-white border border-surface-container-highest text-primary-container flex items-center justify-center">
                  <Clock size={16} weight="bold" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
                    {t(
                      'activities:detail.reportsTab.latestUpload',
                      'Latest Upload',
                    )}
                  </span>
                  <span className="text-xs font-semibold text-on-surface">
                    {reports[reports.length - 1]?.uploadedAt
                      ? new Date(
                          reports[reports.length - 1].uploadedAt,
                        ).toLocaleDateString()
                      : t('activities:detail.reportsTab.recently', 'Recently')}
                  </span>
                </div>
              </div>
            </div>
          )}

          {reports.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {reports.map((rep) => (
                <div
                  key={rep.fileId}
                  className="p-5 rounded-lg bg-white border border-surface-container-highest hover:border-primary-container/40 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between gap-3 group"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-10 h-10 rounded-lg bg-surface-container-low flex items-center justify-center shrink-0 border border-surface-container-highest text-primary-container">
                        {getFileIcon(rep.filename)}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isPrivileged && (
                          <button
                            type="button"
                            onClick={() => setReportToDelete(rep)}
                            className="p-1.5 rounded-md text-error/70 hover:text-error hover:bg-error-container/40 transition-colors cursor-pointer"
                            title={t(
                              'activities:detail.reportsTab.deleteTooltip',
                              'Delete this report from Google Drive',
                            )}
                          >
                            <Trash size={15} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <h4
                        className="font-bold text-sm text-on-surface line-clamp-1 group-hover:text-primary-container transition-colors"
                        title={rep.filename}
                      >
                        {rep.filename}
                      </h4>
                      <div className="flex items-center gap-1.5 text-[11px] text-outline flex-wrap mt-1">
                        <span>
                          {rep.uploadedByName ||
                            t(
                              'activities:detail.reportsTab.coordinatorFallback',
                              'Coordinator',
                            )}
                        </span>
                        <span>•</span>
                        <span>
                          {rep.uploadedAt
                            ? new Date(rep.uploadedAt).toLocaleDateString()
                            : t(
                                'activities:detail.reportsTab.recently',
                                'Recently',
                              )}
                        </span>
                        {rep.fileSize && (
                          <>
                            <span>•</span>
                            <span>
                              {(rep.fileSize / 1024 / 1024).toFixed(2)} MB
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {rep.summary && (
                      <div className="p-3 rounded-md bg-surface-container-low/40 border border-surface-container text-xs text-on-surface-variant leading-relaxed line-clamp-2">
                        {rep.summary}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-surface-container">
                    <button
                      type="button"
                      onClick={() => setPreviewFile(rep)}
                      className="flex-1 py-2 px-3.5 rounded-md bg-primary-container hover:bg-[#9c421f] text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                    >
                      <Eye size={15} weight="bold" />
                      <span>
                        {t(
                          'activities:detail.reportsTab.previewFile',
                          'Preview File',
                        )}
                      </span>
                    </button>
                    {rep.webViewLink && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = rep.webViewLink;
                          if (!target) return;
                          openUrl(target).catch(() => {
                            window.open(
                              target,
                              '_blank',
                              'noopener,noreferrer',
                            );
                          });
                        }}
                        className="p-2 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest text-on-surface transition-all flex items-center justify-center shadow-2xs cursor-pointer"
                        title={t(
                          'activities:detail.reportsTab.openInDriveTooltip',
                          'Open in Google Drive (External Browser)',
                        )}
                      >
                        <ArrowSquareOut size={16} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              size="sm"
              imageSrc={emptyDriveJpg}
              imageAlt="No reports attached"
              title={t(
                'activities:detail.reportsTab.noReportsTitle',
                'No Reports Attached Yet',
              )}
              description={t(
                'activities:detail.reportsTab.noReportsDesc',
                'No session minutes or reports attached yet.',
              )}
              primaryAction={
                isPrivileged
                  ? {
                      label: t(
                        'activities:detail.reportsTab.uploadActivityReports',
                        'Upload Activity Reports',
                      ),
                      onClick: () => setIsReportModalOpen(true),
                    }
                  : undefined
              }
            />
          )}
        </div>
      )}

      {/* TAB 4: AUDIT HISTORY */}
      {activeTab === ActivityDetailTab.History && (
        <ActivityHistoryTimeline activity={activity} />
      )}

      {/* Report Upload Modal Dialog */}
      {isReportModalOpen && (
        <ActivityReportUploadModal
          isOpen={isReportModalOpen}
          onClose={() => setIsReportModalOpen(false)}
          activity={activity}
          isPrivileged={isPrivileged}
        />
      )}

      {/* Direct Report Delete Confirmation Modal */}
      {reportToDelete && (
        <div className="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-xl border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col">
            <div className="p-6 border-b border-surface-container flex items-start justify-between bg-[#fffbf9]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-lg bg-error-container border border-[#ffb4ab] text-error flex items-center justify-center shrink-0">
                  <Trash size={22} weight="bold" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-on-surface">
                    {t(
                      'activities:detail.deleteReportModal.title',
                      'Delete Report File',
                    )}
                  </h3>
                  <p className="text-xs text-outline truncate max-w-xs">
                    {reportToDelete.filename}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReportToDelete(null)}
                className="w-8 h-8 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-4">
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {t(
                  'activities:detail.deleteReportModal.desc',
                  'Are you sure you want to permanently delete this report file from Google Drive and remove it from this activity record?',
                )}
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-surface-container">
                <button
                  type="button"
                  onClick={() => setReportToDelete(null)}
                  className="px-4 py-2 rounded-md bg-white border border-surface-container-highest text-on-surface-variant font-bold text-xs hover:bg-surface-container-low cursor-pointer"
                >
                  {t('common:cancel', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteReportMutation.mutateAsync({
                        activityId: activity.id,
                        fileId: reportToDelete.fileId,
                      });
                      setReportToDelete(null);
                    } catch {
                      // Handled by mutation error state
                    }
                  }}
                  disabled={deleteReportMutation.isPending}
                  className="px-5 py-2 rounded-md bg-error hover:bg-on-error-container text-white font-bold text-xs shadow-xs cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Trash size={14} weight="bold" />
                  <span>
                    {deleteReportMutation.isPending
                      ? t(
                          'activities:detail.deleteReportModal.deleting',
                          'Deleting...',
                        )
                      : t(
                          'activities:detail.deleteReportModal.confirm',
                          'Confirm Delete',
                        )}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Google Drive Document In-App Preview Modal */}
      <DriveFilePreviewModal
        isOpen={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        file={previewFile}
      />

      {/* Cancel Activity Confirmation Modal */}
      <CancelActivityModal
        isOpen={isCancelModalOpen}
        onClose={() => setIsCancelModalOpen(false)}
        onConfirm={handleConfirmCancel}
        activityTitle={activity.title}
        isLoading={updateActivityMutation.isPending}
      />
    </div>
  );
};
