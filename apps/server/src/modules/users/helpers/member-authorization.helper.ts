import { ErrorCode, type IAuthUser, type UserRole } from '@jrs/shared';
import { ForbiddenAppException } from '../../../core/exceptions/app.exception';
import type { UserDocument } from '../../../database/schemas';

const ROLE_LEVEL: Record<UserRole, number> = {
  MEMBER: 0,
  PC: 1,
  AP: 2,
};

export function assertCanManageMember(
  actor: IAuthUser,
  target: Pick<UserDocument, '_id' | 'role'>,
): void {
  if (
    actor.id !== target._id.toString() &&
    ROLE_LEVEL[actor.role] <= ROLE_LEVEL[target.role]
  ) {
    throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
  }
}

export function assertCanManageMemberAccess(
  actor: IAuthUser,
  target: Pick<UserDocument, '_id' | 'role'>,
): void {
  if (
    actor.id === target._id.toString() ||
    ROLE_LEVEL[actor.role] <= ROLE_LEVEL[target.role]
  ) {
    throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
  }
}

export function assertCanChangeMemberContact(
  actor: IAuthUser,
  targetId: string,
): void {
  if (actor.id !== targetId) {
    throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
  }
}
