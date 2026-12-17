import {
  useLockAttendanceMutation,
  useTranslation,
  useUnlockAttendanceMutation,
} from '@jrs/client-core';
import type { IActivity } from '@jrs/shared';
import { Lock, LockOpen } from '@phosphor-icons/react';
import type React from 'react';
import { useId, useState } from 'react';
import { AppModal } from '../../../components';
import { Button } from '../../../components/Button';
import { ModalHeader } from '../../../components/ModalHeader';
import { Textarea } from '../../../components/Textarea';
import { useSubmitOnce } from '../../../hooks/use-submit-once';

interface AttendanceLockDialogProps {
  activity: IActivity;
  isLocked: boolean;
  /** Saves pending marks before locking. Locking stops when it returns false. */
  onBeforeLock?: () => Promise<boolean>;
  onClose: () => void;
}

/** Confirms closing the attendance list, or reopening it with a reason. */
export const AttendanceLockDialog: React.FC<AttendanceLockDialogProps> = ({
  activity,
  isLocked,
  onBeforeLock,
  onClose,
}) => {
  const { t } = useTranslation();
  const lock = useLockAttendanceMutation();
  const unlock = useUnlockAttendanceMutation();
  const [reason, setReason] = useState('');
  const { run, isRunning: isSubmitting } = useSubmitOnce();
  const titleId = useId();
  const reasonId = useId();
  const Icon = isLocked ? LockOpen : Lock;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => {
      try {
        if (!isLocked && onBeforeLock && !(await onBeforeLock())) return;
        await (isLocked ? unlock : lock).mutateAsync({
          activityId: activity.id,
          reason: reason.trim() || undefined,
        });
        onClose();
      } catch {
        // HttpService shows the error.
      }
    });
  };

  return (
    <AppModal
      isOpen
      onClose={isSubmitting ? undefined : onClose}
      closeOnEscape
      aria-labelledby={titleId}
    >
      <ModalHeader
        icon={Icon}
        title={t(
          isLocked
            ? 'activities:detail.lockPrompt.confirmUnlockTitle'
            : 'activities:detail.lockPrompt.confirmLockTitle',
        )}
        subtitle={activity.title}
        titleId={titleId}
        onClose={isSubmitting ? undefined : onClose}
      />

      <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
        <p className="text-xs text-on-surface-variant leading-relaxed">
          {t(
            isLocked
              ? 'activities:detail.lockPrompt.unlockWarning'
              : 'activities:detail.lockPrompt.lockWarning',
          )}
        </p>
        {!isLocked && onBeforeLock && (
          <p className="text-xs font-semibold text-primary-container">
            {t('activities:roster.lockSaveBeforeLock')}
          </p>
        )}

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={reasonId}
            className="text-xs font-bold text-on-surface"
          >
            {t(
              isLocked
                ? 'activities:detail.lockPrompt.reason'
                : 'activities:roster.closingNotes',
            )}
            {isLocked && <span className="text-error"> *</span>}
          </label>
          <Textarea
            id={reasonId}
            rows={3}
            required={isLocked}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={t(
              isLocked
                ? 'activities:detail.lockPrompt.unlockPlaceholder'
                : 'activities:roster.notesPlaceholder',
            )}
            className="px-3.5 py-2.5 bg-surface-container-low/60"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-surface-container">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            {t('common:cancel')}
          </Button>
          <Button
            type="submit"
            loading={isSubmitting}
            disabled={isLocked && !reason.trim()}
          >
            <Icon size={14} weight="bold" />
            {t(
              isLocked
                ? 'activities:detail.lockPrompt.confirmUnlock'
                : 'activities:detail.lockPrompt.confirmLock',
            )}
          </Button>
        </div>
      </form>
    </AppModal>
  );
};
