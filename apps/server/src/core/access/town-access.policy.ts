import {
  ErrorCode,
  evaluateTownPermissions,
  type IAuthUser,
  UserRole,
} from '@jrs/shared';
import { Types } from 'mongoose';
import { ForbiddenAppException } from '../exceptions/app.exception';
import type { AccessAction, AuthorizedTownScope } from './access-policy.types';

/**
 * The town rule, shared with the desktop app: AP everywhere, PC writes at home
 * and reads elsewhere, MEMBER reads home and allowed towns. An unknown town is
 * refused for everyone but an AP.
 */
export function canAccessTown(
  user: IAuthUser,
  townId: string | undefined,
  action: AccessAction,
): boolean {
  if (user.role === UserRole.AP) return true;
  if (!townId) return false;
  const { canRead, canWrite } = evaluateTownPermissions(user, townId);
  return action === 'write' ? canWrite : canRead;
}

export function assertTownAccess(
  user: IAuthUser,
  townId: string | undefined,
  action: AccessAction,
): void {
  if (!canAccessTown(user, townId, action)) {
    throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
  }
}

/** Towns a query is limited to, or undefined when it may cover every town. */
export function scopeTownIds(
  scope: AuthorizedTownScope,
): Types.ObjectId[] | undefined {
  if (scope.allTowns) return undefined;
  const ids = scope.townIds ?? (scope.townId ? [scope.townId] : []);
  return ids.map((id) => new Types.ObjectId(id));
}

/**
 * Registration links let anyone who holds them join a town, and pending
 * reviews are personal data. So a PC, who may read other towns, only gets
 * these for the home town, also when asking for all towns.
 */
export function intakeTownIds(
  user: IAuthUser,
  scope: AuthorizedTownScope,
): Types.ObjectId[] | undefined {
  if (user.role !== UserRole.PC) return scopeTownIds(scope);
  if (scope.allTowns) return [new Types.ObjectId(String(user.homeTownId))];
  const townIds = scopeTownIds(scope) ?? [];
  for (const townId of townIds) {
    assertTownAccess(user, townId.toString(), 'write');
  }
  return townIds;
}
