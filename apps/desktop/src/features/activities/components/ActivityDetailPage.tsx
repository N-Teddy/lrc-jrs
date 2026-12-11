import {
  useActivityReservationLinksQuery,
  useAttendanceQuery,
  useAuth,
  useCreateActivityReservationLinkMutation,
  useDeleteActivityReportMutation,
  useLockAttendanceMutation,
  useReservationSettingsQuery,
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
  ClipboardText,
  LinkSimple,
  PencilSimple,
  Trash,
  XCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../../components/Button';
import { ActivityDetailTab } from '../../../constants/enums';
import {
  copyTextToClipboard,
  getPublicLinkUrl,
} from '../../members/components/intake-links/intake-links.utils';
import {
  formatActivityDateRange,
  getActivityStatusConfig,
  getActivityTypeConfig,
} from '../utils/activity-ui.utils';
import { ActivityAttendanceRoster } from './ActivityAttendanceRoster';
import { ActivityHistoryTimeline } from './ActivityHistoryTimeline';
import { ActivityReportUploadModal } from './ActivityReportUploadModal';
import { ActivityDetailTabsBar } from './activity-detail/ActivityDetailTabsBar';
import { ActivityHeroBanner } from './activity-detail/ActivityHeroBanner';
import { ActivityOverviewTab } from './activity-detail/ActivityOverviewTab';
import { ActivityReportsTab } from './activity-detail/ActivityReportsTab';
import { ActivityReservationsTab } from './activity-detail/ActivityReservationsTab';
import { DeleteReportDialog } from './activity-detail/DeleteReportDialog';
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
  const townIdsForReservation = [
    activity.hostTownId || activity.townId,
    ...(activity.includedTownIds ?? []),
  ];
  const canManageReservations = Boolean(
    user?.role === 'AP' ||
      (user?.role === 'PC' &&
        activeTownId &&
        String(user.homeTownId) === activeTownId &&
        townIdsForReservation.includes(activeTownId)),
  );
  const reservationTownIds =
    user?.role === 'AP'
      ? townIdsForReservation
      : activeTownId
        ? [activeTownId]
        : [];
  const reservationLinksQuery = useActivityReservationLinksQuery(
    activity.id,
    canManageReservations,
  );
  const createReservationLink = useCreateActivityReservationLinkMutation(
    activity.id,
  );
  const reservationSettings = useReservationSettingsQuery();
  const activitySupportsReservations =
    reservationSettings.data?.activityTypes.includes(activity.activityType) ??
    false;
  const reservationLink = reservationLinksQuery.data?.find(
    (link) => link.isActive && new Date(link.expiresAt).getTime() > Date.now(),
  );
  const canShowReservationsTab = Boolean(
    canManageReservations &&
      activitySupportsReservations &&
      reservationLink &&
      activity.status !== ActivityStatus.CANCELLED &&
      new Date(activity.endDate).getTime() > Date.now(),
  );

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
    (activeTabState === ActivityDetailTab.Reservations &&
      !canShowReservationsTab) ||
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

  const handleDeleteReport = async () => {
    if (!reportToDelete) return;
    try {
      await deleteReportMutation.mutateAsync({
        activityId: activity.id,
        fileId: reportToDelete.fileId,
      });
      setReportToDelete(null);
    } catch {
      // Handled by mutation error state
    }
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

  return (
    <div className="w-full flex flex-col gap-6 animate-in fade-in duration-200">
      {/* 1. Top Navigation & Breadcrumbs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Button
          variant="custom"
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-bold text-outline hover:text-on-surface transition-colors cursor-pointer self-start"
        >
          <ArrowLeft size={16} weight="bold" />
          <span>
            {t('activities:detail.backToActivities', 'Back to Activities')}
          </span>
        </Button>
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
            <Button
              variant="custom"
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
            </Button>
          )}
        </div>
      )}

      {/* 2. Activity Hero Banner */}
      <ActivityHeroBanner
        activity={activity}
        typeConfig={typeConfig}
        statusConfig={statusConfig}
        dateInfo={dateInfo}
        isParticipating={isParticipating}
        isLocked={isLocked}
        isCancelled={isCancelled}
        isDayOfActivityOrLater={isDayOfActivityOrLater}
        canManageActivity={canManageActivity}
        canShowReportUi={canShowReportUi}
        reportsCount={reports.length}
        isCurrentUserAp={isCurrentUserAp}
        onTrackAttendance={() => setActiveTab(ActivityDetailTab.Attendance)}
        onUploadReport={() => setIsReportModalOpen(true)}
        actions={
          <>
            {canManageActivity && !isFinished && (
              <Button
                variant="custom"
                type="button"
                onClick={() => onEditActivity(activity)}
                className="h-11 px-4 rounded-md bg-white border border-surface-container-highest hover:bg-surface-container-low text-on-surface font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
              >
                <PencilSimple size={16} weight="bold" />
                <span>
                  {t('activities:detail.editActivity', 'Edit Activity')}
                </span>
              </Button>
            )}

            {canManageActivity && !isCompleted && !isCancelled && (
              <Button
                variant="custom"
                type="button"
                onClick={handleCancelActivity}
                className="h-11 px-4 rounded-md bg-white border border-error-container hover:bg-error-container/40 text-error font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
              >
                <XCircle size={16} weight="bold" />
                <span>
                  {t('activities:detail.cancelActivity', 'Cancel Activity')}
                </span>
              </Button>
            )}

            {canManageActivity && isCancelled && (
              <Button
                variant="custom"
                type="button"
                onClick={handleUndoCancel}
                className="h-11 px-4 rounded-md bg-white border border-secondary-container hover:bg-brand-secondary-subtle text-brand-secondary font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
              >
                <ArrowCounterClockwise size={16} weight="bold" />
                <span>
                  {t('activities:detail.restoreActivity', 'Restore Activity')}
                </span>
              </Button>
            )}

            {/* Delete action is forbidden before activity start date per item 3 */}
            {canManageActivity &&
              isPrivileged &&
              isDayOfActivityOrLater &&
              onDeleteActivity && (
                <Button
                  variant="custom"
                  type="button"
                  onClick={() => onDeleteActivity(activity)}
                  className="h-11 px-4 rounded-md bg-white border border-error-container hover:bg-error-container/40 text-error font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                >
                  <Trash size={16} weight="bold" />
                  <span>{t('common:delete', 'Delete')}</span>
                </Button>
              )}
          </>
        }
      />
      {canManageReservations &&
        activitySupportsReservations &&
        !isCancelled &&
        new Date(activity.endDate) > new Date() && (
          <section className="rounded-xl border border-surface-container-highest bg-white p-4 shadow-xs">
            <h3 className="text-sm font-bold text-on-surface">
              {t('activities:reservations.title', 'Activity reservations')}
            </h3>
            <p className="mt-1 text-xs text-on-surface-variant">
              {t(
                'activities:reservations.hint',
                'Share a town link. Every town uses the same reservation list.',
              )}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {reservationTownIds.map((townId) => {
                const link = reservationLinksQuery.data?.find(
                  (item) => item.townId === townId,
                );
                const townName =
                  link?.townName ??
                  (townId === activity.hostTownId
                    ? activity.hostTown?.name
                    : activity.includedTowns?.find((town) => town.id === townId)
                        ?.name) ??
                  activity.town?.name ??
                  townId;
                return link ? (
                  <Button
                    key={townId}
                    variant="custom"
                    onClick={() =>
                      copyTextToClipboard(getPublicLinkUrl(link.token))
                    }
                    className="inline-flex items-center gap-2 rounded-md border border-surface-container-highest px-3 py-2 text-xs font-semibold"
                  >
                    <ClipboardText size={15} />{' '}
                    {t('activities:reservations.copyTownLink', {
                      town: townName,
                      defaultValue: 'Copy {{town}} link',
                    })}
                  </Button>
                ) : (
                  <Button
                    key={townId}
                    variant="custom"
                    disabled={createReservationLink.isPending}
                    onClick={() => createReservationLink.mutate(townId)}
                    className="inline-flex items-center gap-2 rounded-md bg-brand-primary px-3 py-2 text-xs font-semibold text-white"
                  >
                    <LinkSimple size={15} />{' '}
                    {t('activities:reservations.createTownLink', {
                      town: townName,
                      defaultValue: 'Create {{town}} link',
                    })}
                  </Button>
                );
              })}
            </div>
          </section>
        )}

      {/* 3. Centralized Segmented Pill Tab Bar */}
      <ActivityDetailTabsBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isDayOfActivityOrLater={isDayOfActivityOrLater}
        canShowReportTab={canShowReportTab}
        canShowReservationsTab={canShowReservationsTab}
        reportsCount={reports.length}
        totalPresent={summary.totalPresent}
        historyCount={history.length}
      />

      {/* 4. Tab Content Area */}

      {/* TAB 1: OVERVIEW */}
      {activeTab === ActivityDetailTab.Overview && (
        <ActivityOverviewTab
          activity={activity}
          summary={summary}
          absentCount={absentCount}
          turnoutPercent={turnoutPercent}
          canShowCheckInBanner={canShowCheckInBanner}
          isLocked={isLocked}
          isCurrentUserAp={isCurrentUserAp}
          isPrivileged={isPrivileged}
          lockPromptOpen={lockPromptOpen}
          onLockPromptChange={setLockPromptOpen}
          lockReason={lockReason}
          onLockReasonChange={setLockReason}
          onToggleLock={handleToggleLock}
          isLockPending={lockMutation.isPending || unlockMutation.isPending}
        />
      )}

      {/* TAB 2: ATTENDANCE (Inline interactive roster) */}
      {activeTab === ActivityDetailTab.Attendance && (
        <ActivityAttendanceRoster
          activity={activity}
          isPrivileged={isPrivileged}
          embedded={true}
        />
      )}

      {canShowReservationsTab &&
        activeTab === ActivityDetailTab.Reservations &&
        reservationLink && (
          <ActivityReservationsTab
            activityId={activity.id}
            token={reservationLink.token}
          />
        )}

      {/* TAB 3: ACTIVITY REPORTS (STRICTLY IF COMPLETED & PAST) */}
      {canShowReportUi && activeTab === ActivityDetailTab.Report && (
        <ActivityReportsTab
          reports={reports}
          isPrivileged={isPrivileged}
          onUploadReport={() => setIsReportModalOpen(true)}
          onDeleteReport={setReportToDelete}
          onPreviewFile={setPreviewFile}
        />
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
        <DeleteReportDialog
          report={reportToDelete}
          isPending={deleteReportMutation.isPending}
          onClose={() => setReportToDelete(null)}
          onConfirm={handleDeleteReport}
        />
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
