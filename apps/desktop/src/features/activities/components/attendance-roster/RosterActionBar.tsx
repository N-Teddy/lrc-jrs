import { ArrowLeft, FloppyDisk, Lock, LockOpen } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
import type { useAttendanceRoster } from '../../hooks/use-attendance-roster';

type RosterState = ReturnType<typeof useAttendanceRoster>;

interface RosterActionBarProps {
  roster: RosterState;
  embedded: boolean;
  onBack?: () => void;
}

export const RosterActionBar: React.FC<RosterActionBarProps> = ({
  roster,
  embedded,
  onBack,
}) => {
  const {
    t,
    canWrite,
    actuallyStarted,
    simulatedUnlocked,
    setSimulatedUnlocked,
    isCancelled,
    isAttendanceLocked,
    isCurrentUserAp,
    setIsUnlockModalOpen,
    unlockMutation,
    isScheduled,
    isUnlocked,
    isPrivileged,
    lockMutation,
    setIsLockModalOpen,
    handleSaveAttendance,
    isEditable,
    isAttendanceReady,
    recordAttendanceMutation,
    isDirty,
  } = roster;

  return (
    <div
      className={`flex items-center ${embedded ? 'justify-end' : 'justify-between'} gap-4`}
    >
      {!embedded && onBack && (
        <Button
          variant="custom"
          type="button"
          onClick={() => {
            if (
              isDirty &&
              !window.confirm(
                t(
                  'activities:detail.unsavedAttendanceWarning',
                  'You have unsaved attendance changes. Leave this page and lose them?',
                ),
              )
            ) {
              return;
            }

            onBack();
          }}
          className="inline-flex items-center gap-2 text-xs font-bold text-outline hover:text-primary-container transition-colors cursor-pointer group"
        >
          <ArrowLeft
            size={16}
            weight="bold"
            className="group-hover:-translate-x-1 transition-transform"
          />
          <span>{t('attendance:backToActivities')}</span>
        </Button>
      )}

      <div className="flex items-center gap-2.5">
        {!canWrite ? (
          <span className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-surface-container-highest text-xs font-bold text-outline flex items-center gap-1.5">
            <Lock size={14} weight="bold" />
            {t('activities:roster.readOnlyHub', 'Read-Only Hub')}
          </span>
        ) : (
          <>
            {/* Timing Guard Demo Simulation Toggle */}
            {import.meta.env.DEV && !actuallyStarted && (
              <Button
                variant="custom"
                type="button"
                onClick={() => setSimulatedUnlocked(!simulatedUnlocked)}
                className="h-10 px-3 rounded-sm bg-surface-container-low border border-surface-container-highest text-xs font-semibold text-on-surface-variant hover:text-on-surface flex items-center gap-1.5 transition-colors cursor-pointer"
                title={t(
                  'activities:roster.simToggleTitle',
                  'Toggle locked simulation for testing',
                )}
              >
                {simulatedUnlocked ? (
                  <LockOpen
                    size={14}
                    weight="bold"
                    className="text-brand-secondary"
                  />
                ) : (
                  <Lock
                    size={14}
                    weight="bold"
                    className="text-primary-container"
                  />
                )}
                <span>
                  {simulatedUnlocked
                    ? t('activities:roster.simUnlocked', 'Simulating: Unlocked')
                    : t('activities:roster.simulateUnlock', 'Simulate Unlock')}
                </span>
              </Button>
            )}

            {/* Lock / Unlock Attendance Button */}
            {!isCancelled &&
              (isAttendanceLocked
                ? isCurrentUserAp && (
                    <Button
                      variant="custom"
                      type="button"
                      onClick={() => setIsUnlockModalOpen(true)}
                      disabled={unlockMutation.isPending}
                      className="h-10 px-4 rounded-sm bg-white border border-warning-border text-on-peach-container hover:bg-[#fffbf0] font-bold text-xs shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <LockOpen size={15} weight="bold" />
                      <span>
                        {t(
                          'activities:roster.unlockAp',
                          'Unlock (AP Override)',
                        )}
                      </span>
                    </Button>
                  )
                : !isScheduled &&
                  isUnlocked &&
                  isPrivileged && (
                    <Button
                      variant="custom"
                      type="button"
                      onClick={() => setIsLockModalOpen(true)}
                      disabled={lockMutation.isPending || !isAttendanceReady}
                      className="h-10 px-4 rounded-sm bg-success-text hover:bg-[#233f2c] text-white font-bold text-xs shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Lock size={15} weight="bold" />
                      <span>
                        {t('activities:roster.finalizeLock', 'Finalize & Lock')}
                      </span>
                    </Button>
                  ))}

            {/* Primary Save Attendance Button: Hidden when locked or cancelled */}
            {!isAttendanceLocked && !isCancelled && (
              <Button
                variant="primary"
                size="md"
                type="button"
                onClick={handleSaveAttendance}
                disabled={
                  !isEditable || recordAttendanceMutation.isPending || !isDirty
                }
                title={!isDirty ? 'No changes detected' : undefined}
              >
                {recordAttendanceMutation.isPending ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <FloppyDisk size={16} weight="bold" />
                )}
                <span>{t('attendance:markAttendance')}</span>
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
