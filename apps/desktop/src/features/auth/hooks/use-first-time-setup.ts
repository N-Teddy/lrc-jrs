import { useCompleteSetupMutation, useTranslation } from '@jrs/client-core';
import type React from 'react';
import { useState } from 'react';
import { extractAuthErrorMessage } from '../utils/auth-error.utils';
import { useCountdownTimer } from './use-countdown-timer';
import { useNewPassword } from './use-new-password';

interface UseFirstTimeSetupOptions {
  setupToken: string;
  onSetupComplete: () => void;
}

export function useFirstTimeSetup({
  setupToken,
  onSetupComplete,
}: UseFirstTimeSetupOptions) {
  const { t } = useTranslation();
  const setup = useCompleteSetupMutation();
  const password = useNewPassword();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { formattedTime, isExpired: isTimerExpired } = useCountdownTimer({
    initialSeconds: 15 * 60,
  });

  const isSubmitDisabled =
    !password.isValid || setup.isPending || isTimerExpired;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitDisabled) return;

    setErrorMessage(null);

    try {
      await setup.mutateAsync({ newPassword: password.value, setupToken });
      onSetupComplete();
    } catch (err: unknown) {
      setErrorMessage(
        extractAuthErrorMessage(err, t('auth:errors.setupFailed')),
      );
    }
  };

  return {
    password,
    isLoading: setup.isPending,
    errorMessage,
    formattedTime,
    isTimerExpired,
    isSubmitDisabled,
    handleSubmit,
  };
}
