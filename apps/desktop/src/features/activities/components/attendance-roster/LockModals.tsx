import { useTranslation } from '@jrs/client-core';
import type { IActivity } from '@jrs/shared';
import { Lock, LockOpen, X } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
import { Input } from '../../../../components/Input';
import { Textarea } from '../../../../components/Textarea';
import type { useAttendanceRoster } from '../../hooks/use-attendance-roster';

type RosterState = ReturnType<typeof useAttendanceRoster>;

interface LockModalsProps {
  activity: IActivity;
  roster: RosterState;
}

export const LockModals: React.FC<LockModalsProps> = ({ activity, roster }) => {
  const { t } = useTranslation('activities');
  const {
    isLockModalOpen,
    setIsLockModalOpen,
    lockReason,
    setLockReason,
    handleConfirmLock,
    recordAttendanceMutation,
    lockMutation,
    isUnlockModalOpen,
    setIsUnlockModalOpen,
    unlockReason,
    setUnlockReason,
    handleConfirmUnlock,
    unlockMutation,
  } = roster;

  return (
    <>
      {isLockModalOpen && (
        <div className="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-md border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col">
            <div className="p-6 border-b border-surface-container flex items-start justify-between bg-[#fffbf9]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-warning-subtle border border-warning-border text-on-peach-container flex items-center justify-center shrink-0">
                  <Lock size={22} weight="bold" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-on-surface">
                    {t(
                      'activities:roster.finalizeTitle',
                      'Finalize & Lock Attendance',
                    )}
                  </h3>
                  <p className="text-xs text-outline truncate max-w-xs">
                    {activity.title}
                  </p>
                </div>
              </div>
              <Button
                variant="custom"
                type="button"
                onClick={() => setIsLockModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface cursor-pointer"
              >
                <X size={16} />
              </Button>
            </div>

            <div className="p-6 flex flex-col gap-4">
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {t(
                  'activities:roster.lockConfirmDesc',
                  'Are you sure you want to finalize and seal attendance for this activity? Once locked, check-in records are preserved and cannot be altered without an',
                )}
                <strong className="text-on-surface">
                  {' '}
                  {t('activities:roster.apOverride', 'AP')}
                </strong>{' '}
                {t('activities:roster.lockConfirmSuffix', 'override.')}
              </p>
              {roster.isDirty && (
                <p className="text-xs font-semibold text-primary-container">
                  {t(
                    'activities:roster.lockSaveBeforeLock',
                    'Unsaved changes will be saved before attendance is locked.',
                  )}
                </p>
              )}

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="lock-notes-input"
                  className="text-xs font-bold text-on-surface"
                >
                  {t(
                    'activities:roster.closingNotes',
                    'Closing Notes or Summary (Optional)',
                  )}
                </label>
                <Input
                  variant="default"
                  size="md"
                  id="lock-notes-input"
                  type="text"
                  value={lockReason}
                  onChange={(e) => setLockReason(e.target.value)}
                  placeholder={t(
                    'activities:roster.notesPlaceholder',
                    'e.g. Roll call finalized by coordinator',
                  )}
                  className="px-3.5 py-2.5 bg-surface-container-low/60"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-surface-container">
                <Button
                  variant="custom"
                  type="button"
                  onClick={() => setIsLockModalOpen(false)}
                  className="h-10 px-4 rounded-sm bg-white border border-surface-container-highest text-on-surface-variant font-bold text-xs hover:bg-surface-container-low cursor-pointer"
                >
                  {t('common:cancel', 'Cancel')}
                </Button>
                <Button
                  variant="custom"
                  type="button"
                  onClick={handleConfirmLock}
                  disabled={
                    lockMutation.isPending || recordAttendanceMutation.isPending
                  }
                  className="h-10 px-5 rounded-sm bg-success-text hover:bg-[#233f2c] text-white font-bold text-xs shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Lock size={14} weight="bold" />
                  <span>
                    {lockMutation.isPending ? 'Sealing...' : 'Confirm & Lock'}
                  </span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isUnlockModalOpen && (
        <div className="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-md border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col">
            <div className="p-6 border-b border-surface-container flex items-start justify-between bg-[#fffbf9]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center shrink-0">
                  <LockOpen size={22} weight="bold" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-on-surface">
                    {t('activities:roster.unlockTitle', 'AP Attendance Unlock')}
                  </h3>
                  <p className="text-xs text-outline truncate max-w-xs">
                    {t(
                      'activities:roster.overrideBadge',
                      'Administrative Override',
                    )}
                  </p>
                </div>
              </div>
              <Button
                variant="custom"
                type="button"
                onClick={() => setIsUnlockModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface cursor-pointer"
              >
                <X size={16} />
              </Button>
            </div>

            <div className="p-6 flex flex-col gap-4">
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {t(
                  'activities:roster.unlockDesc',
                  'Unlocking will reopen roll call for coordinator editing. An administrative audit record will be permanently logged with your AP credentials.',
                )}
              </p>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="unlock-reason-input"
                  className="text-xs font-bold text-on-surface"
                >
                  Administrative Justification{' '}
                  <span className="text-error">*</span>
                </label>
                <Textarea
                  variant="default"
                  id="unlock-reason-input"
                  rows={3}
                  value={unlockReason}
                  onChange={(e) => setUnlockReason(e.target.value)}
                  placeholder={t(
                    'activities:roster.justificationPlaceholder',
                    'Provide detailed justification (e.g. Correcting late attendance recorded in error)...',
                  )}
                  className="px-3.5 py-2.5 bg-surface-container-low/60"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-surface-container">
                <Button
                  variant="custom"
                  type="button"
                  onClick={() => setIsUnlockModalOpen(false)}
                  className="h-10 px-4 rounded-sm bg-white border border-surface-container-highest text-on-surface-variant font-bold text-xs hover:bg-surface-container-low cursor-pointer"
                >
                  {t('common:cancel', 'Cancel')}
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="button"
                  onClick={handleConfirmUnlock}
                  disabled={unlockMutation.isPending || !unlockReason.trim()}
                >
                  <LockOpen size={14} weight="bold" />
                  <span>
                    {unlockMutation.isPending
                      ? 'Unlocking...'
                      : 'Confirm Unlock'}
                  </span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
