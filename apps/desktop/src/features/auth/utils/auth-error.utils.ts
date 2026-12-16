import { ApiError, ErrorService } from '@jrs/client-core';
import type { ErrorCode } from '@jrs/shared';

/** The translated text for an error, to show inside the form. */
export function authErrorMessage(error: unknown): string {
  return ErrorService.handle(error, { silent: true });
}

export function hasErrorCode(error: unknown, code: ErrorCode): boolean {
  return error instanceof ApiError && error.errorCode === code;
}
