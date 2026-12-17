import {
  useAuth,
  useDeleteActivityMutation,
  useTranslation,
  useUpdateActivityMutation,
} from '@jrs/client-core';
import { ActivityStatus, type IActivity } from '@jrs/shared';
import { CalendarBlank, XCircle } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { ConfirmDestructiveDialog } from '../../../components/ConfirmDestructiveDialog';
import { useSubmitOnce } from '../../../hooks/use-submit-once';
import { formatDate } from '../../../shared/dates';
import { ActivityFormModal } from '../components/ActivityFormModal';
import {
  type ActivityPermissions,
  getActivityPermissions,
} from '../utils/activity-permissions.utils';

type ActivityAction = 'edit' | 'cancel' | 'delete';

export interface ActivityActions {
  permissionsFor: (activity: IActivity) => ActivityPermissions;
  edit: (activity: IActivity) => void;
  cancel: (activity: IActivity) => void;
  restore: (activity: IActivity) => void;
  /** A restore is on its way: its buttons wait for it. */
  isRestoring: boolean;
  remove: (activity: IActivity) => void;
}

/** What a leader can do to an activity. Render `dialogs` once in the page. */
export function useActivityActions(options: {
  onDeleted: (activityId: string) => void;
}): { actions: ActivityActions; dialogs: React.ReactNode } {
  const { t } = useTranslation();
  const { user } = useAuth();
  const updateActivity = useUpdateActivityMutation();
  const deleteActivity = useDeleteActivityMutation();
  const restoring = useSubmitOnce();
  const [open, setOpen] = useState<{
    action: ActivityAction;
    activity: IActivity;
  } | null>(null);
  const start = (action: ActivityAction) => (activity: IActivity) =>
    setOpen({ action, activity });
  const close = () => setOpen(null);

  return {
    actions: {
      permissionsFor: (activity) => getActivityPermissions(user, activity),
      edit: start('edit'),
      cancel: start('cancel'),
      remove: start('delete'),
      restore: (activity) =>
        void restoring
          .run(() =>
            updateActivity.mutateAsync({
              id: activity.id,
              dto: {
                status: ActivityStatus.SCHEDULED,
                changeReason: t('activities:detail.restoreReason'),
              },
            }),
          )
          .catch(() => {
            // HttpService shows the error.
          }),
      isRestoring: restoring.isRunning,
    },
    dialogs: (
      <>
        {open?.action === 'edit' && (
          <ActivityFormModal activity={open.activity} onClose={close} />
        )}
        {open?.action === 'cancel' && (
          <ConfirmDestructiveDialog
            isOpen
            onClose={close}
            onConfirm={async () => {
              await updateActivity.mutateAsync({
                id: open.activity.id,
                dto: {
                  status: ActivityStatus.CANCELLED,
                  changeReason: t('activities:detail.cancelReason'),
                },
              });
            }}
            isConfirming={updateActivity.isPending}
            title={t('activities:detail.cancelModalTitle')}
            subtitle={t('activities:detail.cancelModalSubtitle')}
            message={t('activities:detail.confirmCancelText')}
            confirmLabel={t('activities:detail.confirmCancelAction')}
            confirmIcon={XCircle}
          >
            <ActivitySummary activity={open.activity} />
          </ConfirmDestructiveDialog>
        )}
        {open?.action === 'delete' && (
          <ConfirmDestructiveDialog
            isOpen
            onClose={close}
            onConfirm={async () => {
              await deleteActivity.mutateAsync(open.activity.id);
              options.onDeleted(open.activity.id);
            }}
            isConfirming={deleteActivity.isPending}
            title={t('activities:deleteConfirmTitle')}
            subtitle={t('activities:deleteSubtext')}
            message={t('activities:deleteConfirmMessage')}
            confirmLabel={t('activities:deleteActivity')}
          >
            <ActivitySummary activity={open.activity} />
          </ConfirmDestructiveDialog>
        )}
      </>
    ),
  };
}

function ActivitySummary({
  activity,
}: {
  activity: IActivity;
}): React.ReactElement {
  return (
    <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1.5">
      <span className="font-bold text-xs text-on-surface">
        {activity.title}
      </span>
      <div className="flex items-center gap-1.5 text-[11px] text-outline">
        <CalendarBlank
          size={14}
          weight="bold"
          className="text-primary-container"
        />
        <span>
          {formatDate(activity.startDate, {
            weekday: 'short',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          })}
        </span>
      </div>
    </div>
  );
}
