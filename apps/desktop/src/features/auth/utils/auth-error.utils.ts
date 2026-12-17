import { ApiError, ErrorService, useTranslation } from '@jrs/client-core';
import type { ErrorCode } from '@jrs/shared';
import { useState } from 'react';

/**
 * What a form says, kept untranslated: the text is made when it is shown, so
 * switching the language changes it at once.
 */
export type FormMessage =
  | { key: string; params?: Record<string, string | number> }
  | { error: unknown; note?: FormMessage };

/** The message for a failed request. The failure is reported once, here. */
export function authErrorMessage(
  error: unknown,
  note?: FormMessage,
): FormMessage {
  ErrorService.handle(error, { silent: true });
  return { error, note };
}

/** A form message as state, with its text in the current language. */
export function useFormMessage(): [
  string | null,
  (message: FormMessage | null) => void,
] {
  const { t } = useTranslation();
  const [message, setMessage] = useState<FormMessage | null>(null);

  const toText = (value: FormMessage): string => {
    if ('key' in value) return t(value.key, value.params ?? {});
    const text = ErrorService.localize(value.error);
    return value.note ? `${text} (${toText(value.note)})` : text;
  };

  return [message ? toText(message) : null, setMessage];
}

export function hasErrorCode(error: unknown, code: ErrorCode): boolean {
  return error instanceof ApiError && error.errorCode === code;
}
