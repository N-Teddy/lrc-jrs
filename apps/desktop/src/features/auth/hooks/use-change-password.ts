import { useChangePasswordMutation, useTranslation } from '@jrs/client-core';
import type React from 'react';
import { useState } from 'react';
import { extractAuthErrorMessage } from '../utils/auth-error.utils';
import { useNewPassword } from './use-new-password';

interface UseChangePasswordOptions {
  onClose: () => void;
}

/**
 * Saving a new password ends every session, this one included. The server's
 * confirmation is shown as a notification.
 */
export function useChangePassword({ onClose }: UseChangePasswordOptions) {
  const { t } = useTranslation();
  const change = useChangePasswordMutation();
  const [currentPassword, setCurrentPassword] = useState('');
  const password = useNewPassword();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isReused =
    password.value.length > 0 && password.value === currentPassword;

  const isSubmitDisabled =
    !currentPassword || !password.isValid || isReused || change.isPending;

  const handleCurrentPasswordChange = (value: string) => {
    setCurrentPassword(value);
    setErrorMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitDisabled) return;

    setErrorMessage(null);

    try {
      await change.mutateAsync({
        currentPassword,
        newPassword: password.value,
      });
      onClose();
    } catch (err: unknown) {
      setErrorMessage(
        extractAuthErrorMessage(err, t('auth:errors.changeFailed')),
      );
    }
  };

  return {
    currentPassword,
    handleCurrentPasswordChange,
    password,
    isReused,
    isPending: change.isPending,
    errorMessage,
    isSubmitDisabled,
    handleSubmit,
  };
}
