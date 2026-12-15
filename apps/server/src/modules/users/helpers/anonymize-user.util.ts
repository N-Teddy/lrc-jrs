import { UserRole } from '@jrs/shared';
import type { UserDocument } from '../../../database/schemas';
import { AccountStatus, IntakeStatus } from '../../../shared/enums';

export function anonymizeUserRecord(
  user: UserDocument,
  label: 'Deleted member' | 'Deleted applicant',
): void {
  const suffix = user._id.toString().slice(-10);
  user.fullName = `${label} ${suffix}`;
  user.phoneNumber = `deleted-${user._id.toString()}@invalid.local`;
  user.email = undefined;
  user.avatarUrl = undefined;
  user.gender = undefined;
  user.dateOfBirth = '1900-01-01';
  user.integrationDate = undefined;
  user.isWhatsappVerified = false;
  user.passwordHash = undefined;
  user.tempPasswordHash = undefined;
  user.tempPasswordExpiresAt = undefined;
  user.isTemporaryPassword = false;
  user.isAnonymized = true;
  user.isActivePC = false;
  user.role = UserRole.MEMBER;
  user.intakeStatus = IntakeStatus.REJECTED;
  user.intakeNote = undefined;
  user.intakeRejectedAt = undefined;
  user.pushTokens = [];
  user.account.hasAppAccess = false;
  user.account.isAccessRevoked = true;
  user.account.status = AccountStatus.REVOKED;
  user.account.allowedReadTownIds = [];
  user.lastLogoutAt = new Date();
}
