import { ApiError, toast, useAuth, useTranslation } from '@jrs/client-core';
import { ErrorCode } from '@jrs/shared';
import type React from 'react';
import { useState } from 'react';
import type { SetupSession } from '../auth-screen';
import {
  authErrorMessage,
  hasErrorCode,
  useFormMessage,
} from '../utils/auth-error.utils';
import {
  isEmailIdentifier,
  isPhoneIdentifier,
} from '../utils/identifier.utils';

interface UseLoginOptions {
  initialIdentifier?: string;
  onRequiresPasswordChange: (setup: SetupSession) => void;
}

export function useLogin({
  initialIdentifier = '',
  onRequiresPasswordChange,
}: UseLoginOptions) {
  const { signIn } = useAuth();
  const { t } = useTranslation();

  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [password, setPassword] = useState('');
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useFormMessage();
  const [isTempExpired, setIsTempExpired] = useState(false);
  const [isRevokedModalOpen, setIsRevokedModalOpen] = useState(false);

  const isEmailInput = isEmailIdentifier(identifier);
  const isPhoneInput = isPhoneIdentifier(identifier);

  const closeRevokedModal = () => setIsRevokedModalOpen(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) return;

    setIsLoading(true);
    setErrorMessage(null);
    setIsTempExpired(false);

    try {
      const response = await signIn(identifier.trim(), password, keepSignedIn);

      if (response.requiresPasswordChange && response.setupToken) {
        onRequiresPasswordChange({
          setupToken: response.setupToken,
          user: response.user,
        });
      } else if (response.user) {
        const displayName = response.user.fullName || '';
        toast.success(
          displayName
            ? t('common:toast.welcomeMessage', { name: displayName })
            : t('common:toast.welcomeGeneric'),
          {
            title: t('common:toast.welcomeTitle'),
            duration: 4500,
          },
        );
      }
    } catch (err: unknown) {
      if (hasErrorCode(err, ErrorCode.AUTH_ACCOUNT_REVOKED)) {
        setIsRevokedModalOpen(true);
      } else if (hasErrorCode(err, ErrorCode.AUTH_TEMP_PASSWORD_EXPIRED)) {
        setIsTempExpired(true);
        setErrorMessage({ key: 'auth:errors.tempPasswordExpired' });
      } else if (err instanceof ApiError && err.statusCode === 401) {
        setErrorMessage({ key: 'auth:errors.invalidCredentials' });
      } else {
        setErrorMessage(authErrorMessage(err));
      }
    } finally {
      setIsLoading(false);
    }
  };

  return {
    identifier,
    setIdentifier,
    password,
    setPassword,
    keepSignedIn,
    setKeepSignedIn,
    isLoading,
    errorMessage,
    isTempExpired,
    isRevokedModalOpen,
    closeRevokedModal,
    isEmailInput,
    isPhoneInput,
    handleSubmit,
  };
}
