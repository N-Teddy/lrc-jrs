import { useTranslation } from '@jrs/client-core';
import type { IActivity } from '@jrs/shared';
import { Info, Lock, LockOpen, WarningCircle } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';

interface ActivityOverviewTabProps {
  activity: IActivity;
  summary: {
    totalPresent: number;
    membersPresent: number;
    guestsPresent: number;
  };
  absentCount: number;
  turnoutPercent: number;
  canShowCheckInBanner: boolean;
  isLocked: boolean;
  isCurrentUserAp: boolean;
  isPrivileged: boolean;
  lockPromptOpen: boolean;
  onLockPromptChange: (open: boolean) => void;
  lockReason: string;
  onLockReasonChange: (reason: string) => void;
  onToggleLock: () => void;
  isLockPending: boolean;
}

export const ActivityOverviewTab: React.FC<ActivityOverviewTabProps> = ({
  activity,
  summary,
  absentCount,
  turnoutPercent,
  canShowCheckInBanner,
  isLocked,
  isCurrentUserAp,
  isPrivileged,
  lockPromptOpen,
  onLockPromptChange,
  lockReason,
  onLockReasonChange,
  onToggleLock,
  isLockPending,
}) => {
  const { t } = useTranslation();

  return (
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
            {t('activities:detail.kpis.visitorsWelcomed', 'visitors welcomed')}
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
                  <Button
                    variant="custom"
                    type="button"
                    onClick={() => onLockPromptChange(true)}
                    className="px-3.5 py-1.5 rounded-md bg-white border border-warning-border text-xs font-bold text-on-peach-container hover:bg-[#fffbf0] transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                  >
                    <LockOpen size={14} weight="bold" />
                    <span>
                      {t(
                        'activities:detail.lockBanner.unlockAp',
                        'Unlock (AP Override)',
                      )}
                    </span>
                  </Button>
                )
              : isPrivileged && (
                  <Button
                    variant="custom"
                    type="button"
                    onClick={() => onLockPromptChange(true)}
                    className="px-4 py-2 rounded-md bg-success-text hover:bg-[#233f2c] text-xs font-bold text-white transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                  >
                    <Lock size={15} weight="bold" />
                    <span>
                      {t(
                        'activities:detail.lockBanner.finalizeAndLock',
                        'Finalize & Lock Attendance',
                      )}
                    </span>
                  </Button>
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
            <Button
              variant="custom"
              type="button"
              onClick={() => onLockPromptChange(false)}
              className="text-outline hover:text-on-surface text-xs cursor-pointer"
            >
              {t('common:cancel', 'Cancel')}
            </Button>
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
              onChange={(e) => onLockReasonChange(e.target.value)}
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
            <Button
              variant="custom"
              type="button"
              onClick={onToggleLock}
              disabled={isLockPending}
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
            </Button>
          </div>
        </div>
      )}

      {/* Agenda & Notes Card */}
      <div className="bg-white rounded-xl border border-surface-container-highest p-6 shadow-xs flex flex-col gap-3">
        <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
          <Info size={16} weight="bold" className="text-primary-container" />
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
  );
};
