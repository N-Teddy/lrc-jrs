import { Trans, useTranslation } from '@jrs/client-core';
import type { IAuthUser } from '@jrs/shared';
import {
  ArrowLeft,
  CheckCircle,
  CircleNotch,
  Clock,
  Eye,
  EyeSlash,
  LockKey,
  ShieldCheck,
  Warning,
  XCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';
import { LanguageToggle } from '../../../components/LanguageToggle';
import { useFirstTimeSetup } from '../hooks/use-first-time-setup';
import { PasswordRequirements } from './PasswordRequirements';

interface FirstTimeSetupScreenProps {
  setupToken: string;
  user: IAuthUser;
  onCancel: () => void;
  onSetupComplete: () => void;
}

export const FirstTimeSetupScreen: React.FC<FirstTimeSetupScreenProps> = ({
  setupToken,
  user,
  onCancel,
  onSetupComplete,
}) => {
  const { t } = useTranslation();
  const {
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    showPassword,
    toggleShowPassword,
    showConfirmPassword,
    toggleShowConfirmPassword,
    isLoading,
    errorMessage,
    isSuccess,
    formattedTime,
    isTimerExpired,
    rules,
    passwordsMatch,
    isSubmitDisabled,
    handleSubmit,
  } = useFirstTimeSetup({
    setupToken,
    onSetupComplete,
  });

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#fdfbf9] p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-[580px] rounded-2xl border border-[#ece5dd] bg-white p-8 sm:12 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
        {/* Top Bar: Back Action, Language Switcher & Session Timer Widget */}
        <div className="mb-7 flex items-center justify-between">
          <Button
            variant="custom"
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-muted transition hover:text-text-primary"
          >
            <ArrowLeft size={16} />
            <span>{t('auth:setup.backToSignIn')}</span>
          </Button>

          <div className="flex items-center gap-3">
            <LanguageToggle />

            {/* Visual Countdown Badge */}
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                isTimerExpired
                  ? 'bg-brand-tertiary-subtle text-brand-tertiary'
                  : 'bg-surface-muted text-text-muted'
              }`}
            >
              <Clock size={15} weight="bold" />
              <span>
                {isTimerExpired
                  ? t('auth:setup.sessionExpired')
                  : t('auth:setup.timeRemaining', { time: formattedTime })}
              </span>
            </div>
          </div>
        </div>

        {/* Icon Header */}
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-brand-secondary-subtle text-brand-secondary">
            <ShieldCheck size={32} weight="fill" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            {t('auth:setup.title')}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-text-muted">
            <Trans
              i18nKey="auth:setup.welcome"
              values={{ name: user.fullName }}
              components={{ 1: <strong className="text-text-primary" /> }}
            />
          </p>
        </div>

        {/* Timer Expired Warning */}
        {isTimerExpired && (
          <div className="mb-6 rounded-xl border border-brand-tertiary/20 bg-brand-tertiary-subtle p-4 text-center text-sm text-brand-tertiary">
            <Warning
              size={24}
              weight="fill"
              className="mx-auto mb-1 text-brand-tertiary"
            />
            <p className="font-semibold">{t('auth:setup.sessionTimedOut')}</p>
            <p className="mt-1 text-xs text-text-muted">
              {t('auth:setup.sessionTimedOutDesc')}
            </p>
            <Button
              variant="custom"
              type="button"
              onClick={onCancel}
              className="mt-3 rounded-lg bg-brand-tertiary px-4 py-2 text-xs font-bold text-white transition hover:bg-tertiary"
            >
              {t('auth:setup.signInAgain')}
            </Button>
          </div>
        )}

        {/* Error Notification */}
        {errorMessage && (
          <div className="mb-5 rounded-xl border border-brand-tertiary/20 bg-brand-tertiary-subtle p-3.5 text-xs text-brand-tertiary">
            <p className="font-medium">{errorMessage}</p>
          </div>
        )}

        {/* Success Confirmation */}
        {isSuccess ? (
          <div className="rounded-xl border border-brand-secondary/20 bg-brand-secondary-subtle p-6 text-center">
            <CheckCircle
              size={42}
              weight="fill"
              className="mx-auto mb-2 text-brand-secondary"
            />
            <h3 className="text-base font-bold text-text-primary">
              {t('auth:setup.successTitle')}
            </h3>
            <p className="mt-1 text-xs text-text-muted">
              {t('auth:setup.successDesc')}
            </p>
          </div>
        ) : (
          /* Form */
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* New Password */}
            <div>
              <label
                htmlFor="new-password"
                className="block text-xs font-semibold uppercase tracking-wider text-text-muted"
              >
                {t('auth:setup.newPasswordLabel')}
              </label>
              <div className="relative mt-1.5">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-text-subtle">
                  <LockKey size={18} weight="bold" />
                </div>
                <input
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  disabled={isTimerExpired || isLoading}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t('auth:setup.newPasswordPlaceholder')}
                  className="w-full rounded-xl border border-border-subtle bg-white py-3 pl-11 pr-11 text-sm text-text-primary placeholder-text-subtle transition focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/20 disabled:cursor-not-allowed disabled:bg-surface-muted"
                />
                <Button
                  variant="custom"
                  type="button"
                  onClick={toggleShowPassword}
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-text-subtle hover:text-text-primary"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeSlash size={18} weight="bold" />
                  ) : (
                    <Eye size={18} weight="bold" />
                  )}
                </Button>
              </div>
            </div>

            {/* Live Requirements Checklist */}
            <div className="rounded-xl border border-border-subtle bg-surface-canvas p-3.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                {t('auth:rules.securityRequirements')}
              </span>
              <div className="mt-2">
                <PasswordRequirements rules={rules} />
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label
                htmlFor="confirm-password"
                className="block text-xs font-semibold uppercase tracking-wider text-text-muted"
              >
                {t('auth:setup.confirmPasswordLabel')}
              </label>
              <div className="relative mt-1.5">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-text-subtle">
                  <LockKey size={18} weight="bold" />
                </div>
                <input
                  id="confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  disabled={isTimerExpired || isLoading}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t('auth:setup.confirmPasswordPlaceholder')}
                  className="w-full rounded-xl border border-border-subtle bg-white py-3 pl-11 pr-11 text-sm text-text-primary placeholder-text-subtle transition focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/20 disabled:cursor-not-allowed disabled:bg-surface-muted"
                />
                <div className="absolute inset-y-0 right-0 flex items-center pr-3.5">
                  {confirmPassword.length > 0 &&
                    (passwordsMatch ? (
                      <CheckCircle
                        size={18}
                        weight="fill"
                        className="text-brand-secondary"
                      />
                    ) : (
                      <XCircle
                        size={18}
                        weight="fill"
                        className="text-brand-tertiary"
                      />
                    ))}
                  <Button
                    variant="custom"
                    type="button"
                    onClick={toggleShowConfirmPassword}
                    className="ml-2 text-text-subtle hover:text-text-primary"
                    tabIndex={-1}
                  >
                    {showConfirmPassword ? (
                      <EyeSlash size={18} weight="bold" />
                    ) : (
                      <Eye size={18} weight="bold" />
                    )}
                  </Button>
                </div>
              </div>
              {confirmPassword.length > 0 && !passwordsMatch && (
                <p className="mt-1 text-[11px] text-brand-tertiary">
                  {t('auth:setup.passwordsDoNotMatch')}
                </p>
              )}
            </div>

            {/* Submit Action */}
            <Button
              variant="primary"
              size="lg"
              type="submit"
              disabled={isSubmitDisabled}
              className="w-full"
            >
              {isLoading ? (
                <>
                  <CircleNotch size={18} className="animate-spin" />
                  <span>{t('auth:setup.saving')}</span>
                </>
              ) : (
                <span>{t('auth:setup.submitButton')}</span>
              )}
            </Button>

            <p className="text-center text-[11px] leading-relaxed text-text-subtle">
              {t('auth:setup.notice')}
            </p>
          </form>
        )}
      </div>
    </div>
  );
};
