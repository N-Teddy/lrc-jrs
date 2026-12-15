import { evaluateTownPermissions, type IAuthUser, UserRole } from '@jrs/shared';

/** A file or folder. Without a town it's shared by every town. */
interface DriveItem {
  townId?: string;
}

/** An AP manages everything, a PC only what belongs to the home town. */
export function canManageDriveItem(
  user: IAuthUser | null | undefined,
  item: DriveItem,
): boolean {
  if (!user) return false;
  if (user.role === UserRole.AP) return true;
  return Boolean(
    item.townId && evaluateTownPermissions(user, item.townId).canWrite,
  );
}

/** A PC may also add to shared folders, but not to another town's folder. */
export function canAddToDriveFolder(
  user: IAuthUser | null | undefined,
  folder: DriveItem | undefined,
): boolean {
  if (user?.role !== UserRole.AP && user?.role !== UserRole.PC) return false;
  return !folder?.townId || canManageDriveItem(user, folder);
}
