import { ErrorCode, UserRole } from '@jrs/shared';
import { ForbiddenAppException } from '../core/exceptions/app.exception';
import { AccountStatus } from './enums';

/**
 * `account.status` is the only stored record of revoked access, and
 * `role` the only stored record of who is a PC. Everything that needs either
 * fact goes through these helpers.
 */
export const NOT_REVOKED_FILTER = {
  'account.status': { $ne: AccountStatus.REVOKED },
};

export const ACTIVE_PC_FILTER = {
  role: UserRole.PC,
  ...NOT_REVOKED_FILTER,
};

export function isAccountRevoked(user: { account?: object | null }): boolean {
  const account = user.account as { status?: string } | null | undefined;
  return account?.status === AccountStatus.REVOKED;
}

/** Refuses a revoked account and one without app access. */
export function assertAccountActive(user: {
  account?: { status?: AccountStatus; hasAppAccess?: boolean };
}): void {
  if (isAccountRevoked(user)) {
    throw new ForbiddenAppException(ErrorCode.AUTH_ACCOUNT_REVOKED);
  }
  if (user.account?.hasAppAccess === false) {
    throw new ForbiddenAppException(ErrorCode.AUTH_NO_APP_ACCESS);
  }
}

/** Status of a usable account: temporary passwords must be replaced first. */
export function usableAccountStatus(user: {
  isTemporaryPassword?: boolean;
}): AccountStatus {
  return user.isTemporaryPassword
    ? AccountStatus.MUST_CHANGE_PASSWORD
    : AccountStatus.ACTIVE;
}
