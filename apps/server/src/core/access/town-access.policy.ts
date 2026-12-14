import { ErrorCode, type IAuthUser, UserRole } from '@jrs/shared';
import { ForbiddenAppException } from '../exceptions/app.exception';
import type { AccessAction } from './access-policy.types';

export function assertTownAccess(
  user: IAuthUser,
  townId: string | undefined,
  action: AccessAction,
): void {
  if (!townId || user.role === UserRole.AP) return;
  const isHomeTown = String(user.homeTownId) === townId;
  if (user.role === UserRole.PC) {
    if (action === 'write' && !isHomeTown) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }
    return;
  }
  if (
    user.role !== UserRole.MEMBER ||
    !user.account?.hasAppAccess ||
    action === 'write'
  ) {
    throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
  }
  const allowed = new Set([
    String(user.homeTownId),
    ...(user.account.allowedReadTownIds ?? []).map(String),
  ]);
  if (!allowed.has(townId)) {
    throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
  }
}
