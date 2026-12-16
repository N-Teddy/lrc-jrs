import {
  ActivityStatus,
  evaluateTownPermissions,
  type IActivity,
  type IAuthUser,
} from '@jrs/shared';
import { isFuture } from '../../../shared/dates';

/** The server's rule: only someone who may write in the host town. */
export function canManageActivity(
  user: IAuthUser | null | undefined,
  activity: Pick<IActivity, 'hostTownId' | 'townId'>,
): boolean {
  return Boolean(
    user &&
      evaluateTownPermissions(user, activity.hostTownId || activity.townId)
        .canWrite,
  );
}

export interface ActivityPermissions {
  canEdit: boolean;
  canCancel: boolean;
  canRestore: boolean;
  /** Only from the first day on. Before it, an activity is cancelled instead. */
  canDelete: boolean;
}

export function getActivityPermissions(
  user: IAuthUser | null | undefined,
  activity: IActivity,
): ActivityPermissions {
  const canManage = canManageActivity(user, activity);
  const isCancelled = activity.status === ActivityStatus.CANCELLED;
  const canEdit =
    canManage &&
    activity.status !== ActivityStatus.COMPLETED &&
    new Date(activity.endDate).getTime() > Date.now();

  return {
    canEdit,
    canCancel: canEdit && !isCancelled,
    canRestore: canManage && isCancelled,
    canDelete: canManage && !isFuture(activity.startDate),
  };
}
