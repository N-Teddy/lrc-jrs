import type {
  IAttendance,
  ILoginResponse,
  IMemberAttendanceHistoryResponse,
} from '../types/index.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isLoginResponse(value: unknown): value is ILoginResponse {
  if (!isRecord(value) || !isRecord(value.user)) return false;
  const user = value.user;
  const hasUserIdentity =
    typeof user.id === 'string' &&
    typeof user.fullName === 'string' &&
    typeof user.phoneNumber === 'string' &&
    typeof user.role === 'string' &&
    typeof user.homeTownId === 'string' &&
    typeof user.isActivePC === 'boolean' &&
    isRecord(user.account);
  const hasSetupCredentials =
    value.requiresPasswordChange === true &&
    typeof value.setupToken === 'string';
  const hasSessionCredentials =
    typeof value.accessToken === 'string' &&
    typeof value.refreshToken === 'string';

  return hasUserIdentity && (hasSetupCredentials || hasSessionCredentials);
}

export function isAttendanceResponse(value: unknown): value is IAttendance {
  if (!isRecord(value) || !isRecord(value.summary)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.activityId === 'string' &&
    typeof value.recordedBy === 'string' &&
    typeof value.recordedAt === 'string' &&
    Array.isArray(value.attendees) &&
    typeof value.summary.totalPresent === 'number' &&
    typeof value.summary.membersPresent === 'number' &&
    typeof value.summary.guestsPresent === 'number'
  );
}

export function isMemberAttendanceHistoryResponse(
  value: unknown,
): value is IMemberAttendanceHistoryResponse {
  return (
    isRecord(value) &&
    typeof value.memberId === 'string' &&
    typeof value.totalAttended === 'number' &&
    typeof value.totalAbsent === 'number' &&
    typeof value.hubAttendanceRate === 'number' &&
    typeof value.totalRecords === 'number' &&
    Array.isArray(value.visitedHubs) &&
    Array.isArray(value.items)
  );
}
