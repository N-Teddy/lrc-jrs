import { useCompleteSetupMutation } from '@jrs/client-core';
import type React from 'react';
import { useSubmitOnce } from '../../../hooks/use-submit-once';
import { authErrorMessage, useFormMessage } from '../utils/auth-error.utils';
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
  const setup = useCompleteSetupMutation();
  const password = useNewPassword();
  const [errorMessage, setErrorMessage] = useFormMessage();
  const { run, isRunning } = useSubmitOnce();

  const { formattedTime, isExpired: isTimerExpired } = useCountdownTimer({
    initialSeconds: 15 * 60,
  });

  const isSubmitDisabled =
    !password.isValid || setup.isPending || isRunning || isTimerExpired;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitDisabled) return;

    setErrorMessage(null);

    await run(async () => {
      try {
        await setup.mutateAsync({ newPassword: password.value, setupToken });
        onSetupComplete();
      } catch (err: unknown) {
        setErrorMessage(authErrorMessage(err));
      }
    });
  };

  return {
    password,
    isLoading: setup.isPending || isRunning,
    errorMessage,
    formattedTime,
    isTimerExpired,
    isSubmitDisabled,
    handleSubmit,
  };
}
