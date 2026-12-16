import {
  evaluateTownPermissions,
  type IActivity,
  type IAuthUser,
} from '@jrs/shared';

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
