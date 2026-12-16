import { useResetPasswordMutation, useTranslation } from '@jrs/client-core';
import type React from 'react';
import { useState } from 'react';
import { extractAuthErrorMessage } from '../utils/auth-error.utils';
import { useCountdownTimer } from './use-countdown-timer';
import { useNewPassword } from './use-new-password';

interface UseResetPasswordOptions {
  resetToken: string;
}

export function useResetPassword({ resetToken }: UseResetPasswordOptions) {
  const { t } = useTranslation();
  const reset = useResetPasswordMutation();
  const password = useNewPassword();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { formattedTime, isExpired: isTimerExpired } = useCountdownTimer({
    initialSeconds: 15 * 60,
  });

  const isSubmitDisabled =
    !password.isValid || reset.isPending || isTimerExpired;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitDisabled) return;

    setErrorMessage(null);

    try {
      await reset.mutateAsync({ resetToken, newPassword: password.value });
    } catch (err: unknown) {
      setErrorMessage(
        extractAuthErrorMessage(err, t('auth:errors.resetFailed')),
      );
    }
  };

  return {
    password,
    isPending: reset.isPending,
    isSuccess: reset.isSuccess,
    errorMessage,
    formattedTime,
    isTimerExpired,
    isSubmitDisabled,
    handleSubmit,
  };
}
