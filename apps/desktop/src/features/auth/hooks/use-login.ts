import { toast, useAuth, useTranslation } from '@jrs/client-core';
import type { IAuthUser, ILoginResponse } from '@jrs/shared';
import type React from 'react';
import { useEffect, useState } from 'react';
import {
  extractAuthErrorMessage,
  isAuthRevokedError,
  isAuthTempExpiredError,
} from '../utils/auth-error.utils';
import {
  isEmailIdentifier,
  isPhoneIdentifier,
} from '../utils/identifier.utils';

interface UseLoginOptions {
  initialIdentifier?: string;
  onRequiresPasswordChange: (data: {
    setupToken: string;
    user: IAuthUser;
  }) => void;
}

export function useLogin({
  initialIdentifier = '',
  onRequiresPasswordChange,
}: UseLoginOptions) {
  const { signIn } = useAuth();
  const { t } = useTranslation();

  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isTempExpired, setIsTempExpired] = useState(false);
  const [isRevokedModalOpen, setIsRevokedModalOpen] = useState(false);

  useEffect(() => {
    if (initialIdentifier) setIdentifier(initialIdentifier);
  }, [initialIdentifier]);

  const isEmailInput = isEmailIdentifier(identifier);
  const isPhoneInput = isPhoneIdentifier(identifier);

  const toggleShowPassword = () => setShowPassword((prev) => !prev);
  const closeRevokedModal = () => setIsRevokedModalOpen(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) return;

    setIsLoading(true);
    setErrorMessage(null);
    setIsTempExpired(false);

    try {
      const response: ILoginResponse = await signIn(
        identifier.trim(),
        password,
        keepSignedIn,
      );

      if (response.requiresPasswordChange && response.setupToken) {
        onRequiresPasswordChange({
          setupToken: response.setupToken,
          user: response.user,
        });
      } else if (response.user) {
        const displayName = response.user.fullName || '';
        toast.success(
          displayName
            ? t('common:toast.welcomeMessage', {
                defaultValue: `Connexion réussie. Ravi de vous revoir, ${displayName} !`,
                name: displayName,
              })
            : t('common:toast.welcomeGeneric', {
                defaultValue: 'Connexion réussie. Bienvenue !',
              }),
          {
            title: t('common:toast.welcomeTitle', {
              defaultValue: 'Bon retour !',
            }),
            duration: 4500,
          },
        );
      }
    } catch (err: unknown) {
      if (isAuthRevokedError(err)) {
        setIsRevokedModalOpen(true);
      } else if (isAuthTempExpiredError(err)) {
        setIsTempExpired(true);
        setErrorMessage(
          t(
            'auth:errors.tempPasswordExpired',
            'Your temporary password has expired. Please use Forgot Password or request a new invitation.',
          ),
        );
      } else {
        const errorObj = err as {
          statusCode?: number;
          status?: number;
          response?: { status?: number };
        };
        const status =
          errorObj?.statusCode ||
          errorObj?.status ||
          errorObj?.response?.status;

        if (status === 401) {
          setErrorMessage(
            t(
              'auth:errors.invalidCredentials',
              'Invalid identifier or password. Please verify your credentials.',
            ),
          );
        } else {
          setErrorMessage(
            extractAuthErrorMessage(
              err,
              t(
                'auth:errors.loginUnavailable',
                'Unable to connect to the authentication server. Please check your network.',
              ),
            ),
          );
        }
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
    showPassword,
    toggleShowPassword,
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
