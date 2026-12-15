import { ErrorService } from '@jrs/client-core';

/**
 * Extracts a localized, user-safe error message from an unknown error rejection.
 * Server error codes are resolved through the errors i18n namespace via
 * ErrorService; raw axios/technical messages never reach the UI.
 */
export function extractAuthErrorMessage(
  error: unknown,
  fallbackMessage = 'An unexpected error occurred. Please try again.',
): string {
  if (!error) return fallbackMessage;

  try {
    const localized = ErrorService.handle(error, { silent: true });
    return localized || fallbackMessage;
  } catch {
    return fallbackMessage;
  }
}

export function hasAuthErrorCode(error: unknown, errorCode: string): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as {
    errorCode?: string;
    response?: { data?: { errorCode?: string } };
  };
  return (
    candidate.errorCode === errorCode ||
    candidate.response?.data?.errorCode === errorCode
  );
}

/**
 * Checks whether an error signifies a 403 Forbidden / revoked account condition.
 */
export function isAuthRevokedError(error: unknown): boolean {
  return hasAuthErrorCode(error, 'ERR_AUTH_ACCOUNT_REVOKED');
}

/**
 * Checks whether an error signifies an expired temporary credentials condition.
 */
export function isAuthTempExpiredError(error: unknown): boolean {
  return (
    hasAuthErrorCode(error, 'ERR_AUTH_TEMP_PASSWORD_EXPIRED') ||
    hasAuthErrorCode(error, 'ERR_AUTH_PASSWORD_EXPIRED')
  );
}
