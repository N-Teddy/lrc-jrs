import { refId } from '../../../core/utils/ref-id.util';
import type { UserDocument } from '../../../database/schemas';
import { isAccountRevoked } from '../../../shared/account-access.util';

/** What the security audit records about someone, before and after a change. */
export function auditSnapshot(user: UserDocument) {
  return {
    role: user.role,
    homeTownId: refId(user.homeTownId) || undefined,
    hasAppAccess: user.account.hasAppAccess,
    isAccessRevoked: isAccountRevoked(user),
    allowedReadTownIds: (user.account.allowedReadTownIds ?? []).map(String),
  };
}
