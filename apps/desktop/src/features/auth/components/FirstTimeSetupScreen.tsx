import { Trans, useTranslation } from '@jrs/client-core';
import type { IAuthUser } from '@jrs/shared';
import {
  ArrowLeft,
  CircleNotch,
  Clock,
  ShieldCheck,
  Warning,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';
import { FormErrorNotice } from '../../../components/FormErrorNotice';
import { LanguageToggle } from '../../../components/LanguageToggle';
import { useFirstTimeSetup } from '../hooks/use-first-time-setup';
import { NewPasswordFields } from './NewPasswordFields';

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
    password,
    isLoading,
    errorMessage,
    formattedTime,
    isTimerExpired,
    isSubmitDisabled,
    handleSubmit,
  } = useFirstTimeSetup({
    setupToken,
    onSetupComplete,
  });

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#fdfbf9] p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-[580px] rounded-md border border-[#ece5dd] bg-white p-8 sm:12 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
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
          <div className="mb-6 rounded-md border border-brand-tertiary/20 bg-brand-tertiary-subtle p-4 text-center text-sm text-brand-tertiary">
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

        {errorMessage && (
          <div className="mb-5">
            <FormErrorNotice message={errorMessage} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <NewPasswordFields
            password={password}
            disabled={isTimerExpired || isLoading}
          />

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
      </div>
    </div>
  );
};
