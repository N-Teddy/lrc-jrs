import { useTranslation } from '@jrs/client-core';
import {
  ArrowLeft,
  ArrowRight,
  At,
  CircleNotch,
  EnvelopeSimple,
  Headset,
  LockKey,
  PaperPlaneTilt,
  Phone,
  WarningCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import { LanguageToggle } from '../../../components/LanguageToggle';
import { useForgotPassword } from '../hooks/use-forgot-password';

interface ForgotPasswordScreenProps {
  initialIdentifier?: string;
  onBackToSignIn: () => void;
  onCodeSent: (
    identifier: string,
    channel: 'auto' | 'whatsapp' | 'email',
  ) => void;
}

export const ForgotPasswordScreen: React.FC<ForgotPasswordScreenProps> = ({
  initialIdentifier = '',
  onBackToSignIn,
  onCodeSent,
}) => {
  const { t } = useTranslation();
  const {
    identifier,
    isEmailInput,
    isPhoneInput,
    errorMessage,
    isPending,
    handleIdentifierChange,
    handleSubmit,
  } = useForgotPassword({
    initialIdentifier,
    onCodeSent,
  });

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-surface p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-xl mx-auto flex flex-col gap-6">
        {/* Main Card */}
        <div className="rounded-2xl border border-surface-container-highest bg-white p-6 sm:p-10 shadow-sm flex flex-col gap-7">
          {/* Top Navigation */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onBackToSignIn}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface-variant transition hover:text-primary"
            >
              <ArrowLeft size={18} weight="bold" />
              <span>{t('auth:forgotPassword.backToSignIn')}</span>
            </button>
            <LanguageToggle />
          </div>

          {/* Icon Motif & Title */}
          <div className="flex flex-col items-center text-center gap-3 pt-1">
            <div className="w-16 h-16 rounded-xl bg-peach-container text-primary flex items-center justify-center relative shadow-sm">
              <LockKey size={32} weight="fill" />
              <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-secondary-container text-secondary flex items-center justify-center shadow-xs">
                <PaperPlaneTilt size={14} weight="fill" />
              </div>
            </div>
            <div className="flex flex-col gap-1.5 max-w-md">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-on-surface">
                {t('auth:forgotPassword.title')}
              </h1>
              <p className="text-sm leading-relaxed text-on-surface-variant">
                {t('auth:forgotPassword.subtitle')}
              </p>
            </div>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="rounded-xl border border-error/20 bg-error-container p-4 text-xs sm:text-sm text-on-error-container flex items-start gap-2.5">
              <WarningCircle
                size={20}
                weight="fill"
                className="shrink-0 mt-0.5 text-error"
              />
              <span className="font-medium">{errorMessage}</span>
            </div>
          )}

          {/* Primary Reset Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {/* Identifier Input */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="reset-identifier"
                  className="text-xs font-semibold uppercase tracking-wider text-on-surface"
                >
                  {t('auth:forgotPassword.identifierLabel')}{' '}
                  <span className="text-primary-container">*</span>
                </label>
              </div>
              <div className="relative flex items-center">
                <div className="pointer-events-none absolute left-3.5 text-outline">
                  {isPhoneInput ? (
                    <Phone size={20} weight="bold" />
                  ) : isEmailInput ? (
                    <EnvelopeSimple size={20} weight="bold" />
                  ) : (
                    <At size={20} weight="bold" />
                  )}
                </div>
                <input
                  id="reset-identifier"
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => handleIdentifierChange(e.target.value)}
                  placeholder={t('auth:forgotPassword.identifierPlaceholder')}
                  className="w-full h-12 pl-11 pr-4 bg-surface-container-low text-on-surface placeholder-outline rounded-xl text-sm transition-all outline-none focus:bg-white focus:ring-2 focus:ring-primary-container/20 focus:border-primary-container border border-surface-container-highest"
                />
              </div>
              <p className="text-xs text-outline">
                {t('auth:forgotPassword.identifierHelper')}
              </p>
            </div>

            {/* Submit CTA */}
            <button
              type="submit"
              disabled={isPending || !identifier.trim()}
              className="w-full h-12 bg-primary-container text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition hover:bg-primary active:scale-[0.99] shadow-sm disabled:cursor-not-allowed disabled:opacity-50 mt-2"
            >
              {isPending ? (
                <>
                  <CircleNotch size={20} className="animate-spin" />
                  <span>{t('auth:forgotPassword.sendingCode')}</span>
                </>
              ) : (
                <>
                  <span>{t('auth:forgotPassword.sendCode')}</span>
                  <ArrowRight size={18} weight="bold" />
                </>
              )}
            </button>
          </form>

          {/* Supportive Leadership Assistance */}
          <div className="flex flex-col sm:flex-row items-center justify-center text-center gap-2 pt-3 bg-surface-container-low/70 rounded-xl p-3.5 border border-surface-container-highest">
            <Headset size={20} weight="bold" className="text-outline" />
            <span className="text-xs text-on-surface-variant">
              {t('auth:forgotPassword.havingTrouble')}
            </span>
            <span className="text-xs font-semibold text-primary">
              {t('auth:forgotPassword.contactLeader')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
