import type { IActivity } from '@jrs/shared';
import { Buildings, Lock, LockOpen, XCircle } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';
import { formatDateTime } from '../../../shared/dates';
import { useAttendanceRoster } from '../hooks/use-attendance-roster';
import { ActivitySummaryBanner } from './attendance-roster/ActivitySummaryBanner';
import { AddGuestModal } from './attendance-roster/AddGuestModal';
import { AttendanceLoadError } from './attendance-roster/AttendanceLoadError';
import { GuestsGrid } from './attendance-roster/GuestsGrid';
import { LockModals } from './attendance-roster/LockModals';
import { MembersGrid } from './attendance-roster/MembersGrid';
import { RosterActionBar } from './attendance-roster/RosterActionBar';
import { RosterTabsBar } from './attendance-roster/RosterTabsBar';
import { RosterToolbar } from './attendance-roster/RosterToolbar';

interface ActivityAttendanceRosterProps {
  activity: IActivity;
  onBack?: () => void;
  isPrivileged?: boolean;
  embedded?: boolean;
}

export const ActivityAttendanceRoster: React.FC<
  ActivityAttendanceRosterProps
> = ({ activity, onBack, embedded = false }) => {
  const roster = useAttendanceRoster(activity);
  const {
    t,
    isFrench,
    canManageAttendance,
    isCurrentUserAp,
    activeTab,
    isCancelled,
    isUnlocked,
    isAttendanceLocked,
    isAttendanceError,
    refetchAttendance,
    isAttendanceLoading,
    isFetchingAttendance,
    setIsUnlockModalOpen,
    unlockMutation,
  } = roster;

  return (
    <div
      className={`flex flex-col gap-6 ${embedded ? 'w-full' : 'max-w-7xl mx-auto w-full'} animate-in fade-in duration-200`}
    >
      {/* 1. Back Navigation & Action Bar */}
      <RosterActionBar roster={roster} embedded={embedded} onBack={onBack} />

      {/* Read-only Participating Town Notice */}
      {!canManageAttendance && (
        <div className="p-3.5 bg-brand-secondary-subtle border border-secondary-container rounded-xl text-success-text flex items-center gap-2.5 text-xs">
          <Buildings
            size={18}
            weight="duotone"
            className="text-brand-secondary shrink-0"
          />
          <span>
            {isFrench
              ? `Activité inter-villes hébergée par ${activity.hostTown?.name || activity.town?.name || 'la ville hôte'}. La saisie et le verrouillage des présences sont réservés à la Personne Contact (PC) hôte ou à un AP.`
              : `Inter-town activity hosted by ${activity.hostTown?.name || activity.town?.name || 'host town'}. Attendance marking and finalization are reserved for the host Contact Person (PC) or an AP.`}
          </span>
        </div>
      )}

      {/* 2. Activity Summary Banner Card */}
      <ActivitySummaryBanner
        activity={activity}
        roster={roster}
        embedded={embedded}
      />

      {/* Cancelled Activity Notice */}
      {isCancelled && (
        <div className="bg-error-container/40 border border-peach-border rounded-xl p-4 flex items-start gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-lg bg-error-container text-error flex items-center justify-center shrink-0">
            <XCircle size={22} weight="fill" />
          </div>
          <div className="flex flex-col gap-0.5">
            <h3 className="font-bold text-xs text-error">
              {t(
                'activities:detail.cancelledNoticeTitle',
                'Activity Cancelled',
              )}
            </h3>
            <p className="text-xs text-on-surface-variant">
              {t(
                'activities:detail.cancelledAttendanceNotice',
                'This activity has been cancelled. Attendance records cannot be taken, saved, or finalized.',
              )}
            </p>
          </div>
        </div>
      )}

      {/* 4. Timing Guard Lock Notice */}
      {!isCancelled && !isUnlocked && (
        <div className="bg-surface-container-low border border-peach-container rounded-xl p-4 flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-lg bg-peach-container/60 border border-peach-border-strong flex items-center justify-center text-on-peach-container shrink-0">
            <Lock size={20} weight="bold" />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="font-bold text-xs text-on-peach-container">
              {t('attendance:notStartedTitle')}
            </h3>
            <p className="text-xs text-on-surface-variant">
              {t('attendance:notStartedDesc', {
                date: formatDateTime(activity.startDate),
              })}
            </p>
          </div>
        </div>
      )}

      {/* Attendance Finalized & Locked Notice */}
      {isAttendanceLocked && (
        <div className="max-w-2xl bg-[#fffbf2] border border-[#fde8bb] rounded-xl p-4 flex items-center justify-between gap-4 flex-wrap shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-warning-border text-on-peach-container flex items-center justify-center shrink-0">
              <Lock size={20} weight="bold" />
            </div>
            <div className="flex flex-col gap-0.5">
              <h3 className="font-bold text-xs text-on-peach-container">
                {t(
                  'activities:roster.lockedTitle',
                  'Attendance Finalized & Sealed',
                )}
              </h3>
              <p className="text-xs text-on-surface-variant">
                {activity.attendanceLockedByName
                  ? t(
                      'activities:roster.lockedBy',
                      'Finalized by {{name}}. Modifying attendance is locked to preserve records.',
                      { name: activity.attendanceLockedByName },
                    )
                  : t(
                      'activities:roster.lockedDesc',
                      'Attendance has been officially locked and cannot be edited.',
                    )}
              </p>
            </div>
          </div>
          {isCurrentUserAp && (
            <Button
              variant="custom"
              type="button"
              onClick={() => setIsUnlockModalOpen(true)}
              disabled={unlockMutation.isPending}
              className="px-3.5 py-1.5 rounded-md bg-white border border-warning-border text-xs font-bold text-on-peach-container hover:bg-[#fffbf0] transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <LockOpen size={14} weight="bold" />
              <span>
                {t('activities:roster.unlockAp', 'Unlock (AP Override)')}
              </span>
            </Button>
          )}
        </div>
      )}

      {/* 5. Attendance Roster Section */}
      <div className="flex flex-col gap-4">
        {isAttendanceError ? (
          <div className="bg-white rounded-sm border border-surface-container-highest shadow-xs">
            <AttendanceLoadError
              onRetry={() => void refetchAttendance()}
              isRetrying={isAttendanceLoading || isFetchingAttendance}
            />
          </div>
        ) : (
          <>
            {/* Centralized Cohesive Tab Bar */}
            <RosterTabsBar roster={roster} />

            {/* Tab Actions Toolbar & Content Container */}
            <div className="bg-white rounded-sm border border-surface-container-highest shadow-xs overflow-hidden flex flex-col">
              <RosterToolbar roster={roster} />

              {/* Members Roster Tab View */}
              {activeTab === 'members' && (
                <MembersGrid activity={activity} roster={roster} />
              )}

              {/* Guests Tab View */}
              {activeTab === 'guests' && <GuestsGrid roster={roster} />}
            </div>
          </>
        )}
      </div>

      {/* Add Guest Modal */}
      {roster.isAddGuestModalOpen && <AddGuestModal roster={roster} />}

      {/* Lock / Unlock Attendance Modals */}
      <LockModals activity={activity} roster={roster} />
    </div>
  );
};
