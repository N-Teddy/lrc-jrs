import { Trans, useTranslation } from '@jrs/client-core';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  CircleNotch,
  Clock,
  Key,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';
import { FormErrorNotice } from '../../../components/FormErrorNotice';
import { LanguageToggle } from '../../../components/LanguageToggle';
import { useResetPassword } from '../hooks/use-reset-password';
import { NewPasswordFields } from './NewPasswordFields';

interface ResetPasswordScreenProps {
  resetToken: string;
  identifier: string;
  onBackToSignIn: () => void;
  onPasswordResetComplete: () => void;
}

export const ResetPasswordScreen: React.FC<ResetPasswordScreenProps> = ({
  resetToken,
  identifier,
  onBackToSignIn,
  onPasswordResetComplete,
}) => {
  const { t } = useTranslation();
  const {
    password,
    errorMessage,
    isSuccess,
    formattedTime,
    isTimerExpired,
    isSubmitDisabled,
    isPending,
    handleSubmit,
  } = useResetPassword({ resetToken });

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-surface p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-xl mx-auto flex flex-col gap-6">
        <div className="rounded-md border border-surface-container-highest bg-white p-6 sm:p-10 shadow-sm flex flex-col gap-6">
          {/* Top Bar */}
          <div className="flex items-center justify-between">
            <Button
              variant="custom"
              type="button"
              onClick={onBackToSignIn}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-on-surface-variant transition hover:text-primary hover:underline underline-offset-4"
            >
              <ArrowLeft size={16} weight="bold" />
              <span>{t('auth:resetPassword.backToSignIn')}</span>
            </Button>
            <LanguageToggle />
          </div>

          {/* Header */}
          {!isSuccess && (
            <div className="flex flex-col items-center text-center gap-2">
              <div className="w-16 h-16 rounded-xl bg-surface-container-low text-primary-container flex items-center justify-center shadow-xs">
                <Key size={32} weight="fill" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-on-surface">
                {t('auth:resetPassword.title')}
              </h1>
              <p className="text-sm text-on-surface-variant max-w-md">
                <Trans
                  i18nKey="auth:resetPassword.subtitle"
                  values={{ identifier }}
                  components={{ 1: <strong className="text-on-surface" /> }}
                />
              </p>
            </div>
          )}

          {/* Expiration Countdown Widget */}
          {!isSuccess && (
            <div className="flex items-center justify-center -mt-2">
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-sm text-xs font-semibold transition ${
                  isTimerExpired
                    ? 'bg-error-container text-on-error-container'
                    : 'bg-surface-container-low text-on-surface-variant'
                }`}
              >
                <Clock size={14} weight="bold" />
                <span>
                  {isTimerExpired
                    ? t('auth:resetPassword.tokenExpired')
                    : t('auth:resetPassword.timeRemaining', {
                        time: formattedTime,
                      })}
                </span>
              </div>
            </div>
          )}

          {/* Expired Token Notice */}
          {isTimerExpired && (
            <div className="rounded-md border border-error/20 bg-error-container p-4 text-center text-xs text-on-error-container">
              <p className="font-bold">
                {t('auth:resetPassword.tokenExpiredTitle')}
              </p>
              <p className="mt-1 text-on-surface-variant">
                {t('auth:resetPassword.tokenExpiredDesc')}
              </p>
              <Button
                variant="primary"
                size="md"
                type="button"
                onClick={onBackToSignIn}
                className="mt-3"
              >
                {t('auth:resetPassword.restartFlow')}
              </Button>
            </div>
          )}

          <FormErrorNotice message={errorMessage} />

          {/* Success State */}
          {isSuccess ? (
            <div className="rounded-md border border-brand-secondary/20 bg-brand-secondary-subtle p-8 text-center flex flex-col items-center gap-4 animate-in fade-in duration-200">
              <div className="w-16 h-16 rounded-xl bg-secondary-container text-secondary flex items-center justify-center shadow-xs">
                <CheckCircle size={36} weight="fill" />
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="text-xl font-bold text-on-surface">
                  {t('auth:resetPassword.successTitle')}
                </h3>
                <p className="text-sm text-on-surface-variant max-w-sm">
                  {t('auth:resetPassword.successDesc')}
                </p>
              </div>
              <Button
                variant="primary"
                size="lg"
                type="button"
                onClick={onPasswordResetComplete}
                className="w-full max-w-xs mt-2"
              >
                <span>{t('auth:resetPassword.signInHub')}</span>
                <ArrowRight size={18} weight="bold" />
              </Button>
            </div>
          ) : (
            /* Reset Password Form */
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <NewPasswordFields
                password={password}
                disabled={isTimerExpired || isPending}
              />

              {/* Submit CTA */}
              <Button
                variant="primary"
                size="lg"
                type="submit"
                disabled={isSubmitDisabled}
                className="w-full mt-2"
              >
                {isPending ? (
                  <>
                    <CircleNotch size={18} className="animate-spin" />
                    <span>{t('auth:resetPassword.updating')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('auth:resetPassword.saveAndReturn')}</span>
                    <ArrowRight size={18} weight="bold" />
                  </>
                )}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
