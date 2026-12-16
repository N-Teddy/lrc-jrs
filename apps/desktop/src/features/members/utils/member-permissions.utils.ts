import {
  evaluateTownPermissions,
  type IAuthUser,
  type IUser,
  UserRole,
} from '@jrs/shared';

const ROLE_LEVEL: Record<UserRole, number> = {
  [UserRole.MEMBER]: 0,
  [UserRole.PC]: 1,
  [UserRole.AP]: 2,
};

export interface MemberPermissions {
  /** Profile and contact details. */
  canEdit: boolean;
  canManageAccess: boolean;
  canTransfer: boolean;
  canDelete: boolean;
}

/** The same rules as the server's `member-access.policy.ts`. */
export function getMemberPermissions(
  actor: IAuthUser | null | undefined,
  member: IUser,
): MemberPermissions {
  const canEdit =
    actor?.role === UserRole.AP ||
    (actor?.role === UserRole.PC &&
      member.role !== UserRole.AP &&
      actor.homeTownId === getMemberHomeTownId(member));
  const isPcThemselves = actor?.id === member.id && member.role === UserRole.PC;
  return {
    canEdit,
    canManageAccess: canEdit && canManageMemberRole(actor, member),
    // A PC would lose their role by changing town.
    canTransfer: canEdit && !isPcThemselves,
    canDelete: actor?.role === UserRole.AP && actor.id !== member.id,
  };
}

/** Changing a role or an access needs a higher role, and never one's own. */
export function canManageMemberRole(
  actor: IAuthUser | null | undefined,
  member: IUser | null | undefined,
): boolean {
  if (!actor || !member || actor.id === member.id) return false;
  const targetRole = member.role as UserRole;
  return ROLE_LEVEL[actor.role] > ROLE_LEVEL[targetRole];
}

export function getMemberHomeTownId(member: IUser): string {
  const homeTown = member.homeTownId as unknown;
  if (typeof homeTown === 'string') return homeTown;
  if (!homeTown || typeof homeTown !== 'object') return '';
  const town = homeTown as Record<string, unknown>;
  const id = town.id ?? town._id;
  return id == null ? '' : String(id);
}

export function canAssignIntakeTown(
  actor: IAuthUser | null | undefined,
  memberTownId: string,
  targetTownId: string,
): boolean {
  if (!actor) return false;
  if (actor.role === UserRole.AP) {
    return evaluateTownPermissions(actor, targetTownId).canWrite;
  }
  return (
    String(memberTownId) === String(targetTownId) &&
    evaluateTownPermissions(actor, targetTownId).canWrite
  );
}
