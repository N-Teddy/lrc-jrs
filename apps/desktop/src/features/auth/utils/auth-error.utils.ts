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
  if (!error || typeof error !== 'object') return false;

  const errObj = error as {
    statusCode?: number;
    status?: number;
    response?: { status?: number; data?: { message?: string } };
    message?: string;
  };

  const status = errObj.statusCode || errObj.status || errObj.response?.status;
  if (status === 403) return true;

  const msg = errObj.response?.data?.message || errObj.message || '';
  return String(msg).toLowerCase().includes('revoked');
}

/**
 * Checks whether an error signifies an expired temporary credentials condition.
 */
export function isAuthTempExpiredError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;

  const errObj = error as {
    statusCode?: number;
    status?: number;
    errorCode?: string;
    response?: {
      status?: number;
      data?: { message?: string; errorCode?: string };
    };
    message?: string;
  };

  const status = errObj.statusCode || errObj.status || errObj.response?.status;
  const errorCode = errObj.errorCode || errObj.response?.data?.errorCode || '';
  const msg = errObj.response?.data?.message || errObj.message || '';

  if (
    errorCode === 'ERR_AUTH_TEMP_PASSWORD_EXPIRED' ||
    errorCode === 'ERR_AUTH_PASSWORD_EXPIRED'
  ) {
    return true;
  }

  return status === 401 && String(msg).toLowerCase().includes('expired');
}
