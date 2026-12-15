import { ErrorCode, type IAuthUser, UserRole } from '@jrs/shared';
import type { UserDocument } from '../../database/schemas';
import { ForbiddenAppException } from '../exceptions/app.exception';

const ROLE_LEVEL: Record<UserRole, number> = {
  MEMBER: 0,
  PC: 1,
  AP: 2,
};

export function assertCanManageMember(
  actor: IAuthUser,
  target: Pick<UserDocument, '_id' | 'role'>,
): void {
  if (actor.id === target._id.toString() || actor.role === UserRole.AP) return;

  // PCs may update regular profile details for anyone in their town, including
  // another PC. AP role records remain protected from PC edits.
  if (actor.role === UserRole.PC && target.role !== UserRole.AP) {
    return;
  }

  if (ROLE_LEVEL[actor.role] <= ROLE_LEVEL[target.role]) {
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
  target: Pick<UserDocument, '_id' | 'homeTownId'>,
): void {
  if (actor.id === target._id.toString() || actor.role === UserRole.AP) return;

  const isSameTown =
    actor.homeTownId &&
    String(actor.homeTownId) === target.homeTownId?.toString();
  if (actor.role === UserRole.PC && isSameTown) return;

  throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
}

/** A PC may not transfer themselves: changing town removes the role. */
export function assertCanTransferMember(
  actor: IAuthUser,
  target: Pick<UserDocument, '_id' | 'role'>,
): void {
  if (actor.id === target._id.toString() && target.role === UserRole.PC) {
    throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
  }
}
