import { useTranslation } from '@jrs/client-core';
import {
  ArrowLeft,
  ArrowRight,
  ArrowsClockwise,
  ChatCircleText,
  CheckCircle,
  CircleNotch,
  EnvelopeSimple,
  Headset,
  Lock,
  PencilSimple,
  ShieldCheck,
  Timer,
  WarningCircle,
  WhatsappLogo,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';
import { LanguageToggle } from '../../../components/LanguageToggle';
import { useVerifyOtp } from '../hooks/use-verify-otp';

interface VerifyOtpScreenProps {
  identifier: string;
  channel?: 'auto' | 'whatsapp' | 'email';
  initialCode?: string;
  onBackToChangeContact: () => void;
  onCodeVerified: (resetToken: string) => void;
}

export const VerifyOtpScreen: React.FC<VerifyOtpScreenProps> = ({
  identifier,
  channel = 'auto',
  initialCode,
  onBackToChangeContact,
  onCodeVerified,
}) => {
  const { t } = useTranslation();
  const {
    digits,
    inputRefs,
    attemptsRemaining,
    errorMessage,
    isLockedOut,
    resendNotice,
    formattedTime,
    secondsRemaining,
    isTimerExpired,
    isFormComplete,
    maskedId,
    isVerifyPending,
    isResendPending,
    handleCellChange,
    handleKeyDown,
    handlePaste,
    handleSubmit,
    handleResendCode,
  } = useVerifyOtp({
    identifier,
    channel,
    initialCode,
    onCodeVerified,
  });

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-surface p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-xl mx-auto flex flex-col gap-6">
        {/* Main Card */}
        <div className="rounded-md border border-surface-container-highest bg-white p-6 sm:p-10 shadow-sm flex flex-col gap-6 transition-all">
          {/* Top Navigation Inside Card */}
          <div className="flex items-center justify-between">
            <Button
              variant="custom"
              type="button"
              onClick={onBackToChangeContact}
              className="group flex items-center gap-1.5 text-sm font-semibold text-on-surface-variant transition hover:text-primary hover:underline underline-offset-4"
            >
              <ArrowLeft
                size={18}
                weight="bold"
                className="transition-transform group-hover:-translate-x-0.5"
              />
              <span>{t('auth:verifyOtp.changeContact')}</span>
            </Button>
            <LanguageToggle />
          </div>

          {/* Icon Badge Illustration & Header */}
          <div className="flex flex-col items-center text-center gap-2 pt-1">
            <div className="relative w-16 h-16 rounded-xl bg-surface-container-low flex items-center justify-center text-primary shadow-xs">
              <ChatCircleText size={32} weight="fill" />
              <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-primary-container flex items-center justify-center text-white">
                <Lock size={12} weight="bold" />
              </div>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-on-surface">
              {t('auth:verifyOtp.title')}
            </h1>
            <p className="text-sm text-on-surface-variant max-w-md">
              {t('auth:verifyOtp.subtitle')}
            </p>
          </div>

          {/* Masked Channel Destination Banner */}
          <div className="rounded-md bg-surface-container-low p-3.5 flex items-center justify-between border border-surface-container-highest transition-colors hover:bg-surface-container">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-secondary-container text-secondary flex items-center justify-center shrink-0">
                {identifier.includes('@') ? (
                  <EnvelopeSimple size={18} weight="bold" />
                ) : (
                  <WhatsappLogo size={18} weight="fill" />
                )}
              </div>
              <div className="flex flex-col min-w-0 text-left">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-outline">
                  {identifier.includes('@')
                    ? t('auth:verifyOtp.sentViaEmail')
                    : t('auth:verifyOtp.sentViaWhatsapp')}
                </span>
                <span className="text-xs sm:text-sm font-bold text-on-surface truncate">
                  {maskedId}
                </span>
              </div>
            </div>
            <Button
              variant="custom"
              type="button"
              onClick={onBackToChangeContact}
              title={t('auth:verifyOtp.changeContact')}
              className="p-1.5 rounded-sm text-outline hover:text-primary hover:bg-surface-container-high transition"
            >
              <PencilSimple size={18} weight="bold" />
            </Button>
          </div>

          {/* Expiration Countdown Widget */}
          <div className="flex items-center justify-center">
            <div
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-sm text-xs font-semibold transition ${
                isTimerExpired
                  ? 'bg-error-container text-on-error-container'
                  : secondsRemaining < 120
                    ? 'bg-tertiary-fixed text-[#881f14]'
                    : 'bg-surface-container-low text-on-surface-variant'
              }`}
            >
              <Timer
                size={16}
                weight="bold"
                className={
                  isTimerExpired ? 'text-error' : 'text-primary-container'
                }
              />
              <span>
                {isTimerExpired ? (
                  t('auth:verifyOtp.codeExpired')
                ) : (
                  <>
                    {t('auth:verifyOtp.codeExpiresIn')}{' '}
                    <strong className="text-on-surface">{formattedTime}</strong>
                  </>
                )}
              </span>
            </div>
          </div>

          {/* Error Notice */}
          {errorMessage && (
            <div className="rounded-md border border-error/20 bg-error-container p-3.5 text-xs text-on-error-container flex items-start gap-2.5">
              <WarningCircle
                size={18}
                weight="fill"
                className="shrink-0 mt-0.5 text-error"
              />
              <div className="flex-1 font-medium leading-relaxed">
                {errorMessage}
              </div>
            </div>
          )}

          {/* Resend Notice */}
          {resendNotice && (
            <div className="rounded-md border border-secondary/20 bg-secondary-container p-3 text-xs text-[#00210e] flex items-center gap-2 font-medium">
              <CheckCircle
                size={18}
                weight="fill"
                className="text-secondary shrink-0"
              />
              <span>{resendNotice}</span>
            </div>
          )}

          {/* 6-Digit OTP Form */}
          <form onSubmit={handleSubmit} className="flex flex-col items-center">
            {/* Input Grid Container */}
            <div className="relative w-full mb-4">
              <div
                className="flex items-center justify-center gap-2 sm:gap-3 w-full"
                onPaste={handlePaste}
              >
                {digits.map((digit, i) => (
                  <Input
                    variant="custom"
                    key={i}
                    ref={(el) => {
                      inputRefs.current[i] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={1}
                    value={digit}
                    disabled={isLockedOut || isTimerExpired || isVerifyPending}
                    onChange={(e) => handleCellChange(i, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(i, e)}
                    className="w-12 h-14 sm:w-14 sm:h-16 text-center text-2xl font-bold text-on-surface bg-surface-container-low rounded-sm transition outline-none focus:bg-white focus:ring-2 focus:ring-primary-container border border-surface-container-highest shadow-xs disabled:cursor-not-allowed disabled:bg-surface-muted"
                  />
                ))}
              </div>

              {/* Lockout Overlay */}
              {isLockedOut && (
                <div className="absolute inset-0 bg-surface-container-highest/80 rounded-sm flex items-center justify-center z-10 backdrop-blur-[1px]">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white text-on-error-container rounded-full shadow-sm text-xs font-bold border border-error-container">
                    <Lock size={14} weight="bold" />
                    <span>{t('auth:verifyOtp.inputLocked')}</span>
                  </span>
                </div>
              )}
            </div>

            {/* Attempts Remaining Row */}
            <div className="w-full flex items-center justify-between text-xs text-outline px-1 mb-5">
              <span className="flex items-center gap-1">
                <ShieldCheck size={14} weight="bold" />
                <span>{t('auth:verifyOtp.securityBadge')}</span>
              </span>
              <span
                className={`font-semibold ${
                  attemptsRemaining <= 2 ? 'text-error' : 'text-on-surface'
                }`}
              >
                {t('auth:verifyOtp.attemptsRemaining', {
                  count: attemptsRemaining,
                })}
              </span>
            </div>

            {/* Primary Submit Button or Request New Code button */}
            {isLockedOut || isTimerExpired ? (
              <Button
                variant="primary"
                size="lg"
                type="button"
                onClick={handleResendCode}
                disabled={isResendPending}
                className="w-full"
              >
                {isResendPending ? (
                  <>
                    <CircleNotch size={18} className="animate-spin" />
                    <span>{t('auth:verifyOtp.requestingFreshCode')}</span>
                  </>
                ) : (
                  <>
                    <ArrowsClockwise size={18} weight="bold" />
                    <span>{t('auth:verifyOtp.requestFreshCode')}</span>
                  </>
                )}
              </Button>
            ) : (
              <Button
                variant="primary"
                size="lg"
                type="submit"
                disabled={!isFormComplete || isVerifyPending}
                className="w-full"
              >
                {isVerifyPending ? (
                  <>
                    <CircleNotch size={18} className="animate-spin" />
                    <span>{t('auth:verifyOtp.verifying')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('auth:verifyOtp.verifyAndProceed')}</span>
                    <ArrowRight size={18} weight="bold" />
                  </>
                )}
              </Button>
            )}
          </form>

          {/* Resend Mechanism */}
          <div className="pt-2 flex flex-col items-center gap-2 text-center border-t border-surface-container-low">
            <p className="text-xs text-outline">
              {t('auth:verifyOtp.didNotReceive')}
            </p>
            <div className="flex items-center gap-2 text-xs">
              <Button
                variant="custom"
                type="button"
                onClick={handleResendCode}
                disabled={isResendPending}
                className="font-bold text-primary-container hover:underline inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
              >
                <ArrowsClockwise size={14} weight="bold" />
                <span>{t('auth:verifyOtp.resendCode')}</span>
              </Button>
              <span className="text-outline">•</span>
              <Button
                variant="custom"
                type="button"
                onClick={handleResendCode}
                className="text-on-surface-variant hover:text-on-surface hover:underline cursor-pointer"
              >
                {t('auth:verifyOtp.tryAlternate')}
              </Button>
            </div>
          </div>
        </div>

        {/* Support Card */}
        <div className="w-full p-3.5 rounded-md bg-surface-container-low border border-surface-container-highest flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-primary shadow-xs">
              <Headset size={18} weight="bold" />
            </div>
            <div className="flex flex-col text-left">
              <span className="text-xs font-semibold text-on-surface">
                {t('auth:verifyOtp.needHelp')}
              </span>
              <span className="text-[11px] text-outline">
                {t('auth:verifyOtp.contactDesk')}
              </span>
            </div>
          </div>
          <span className="text-xs font-bold text-primary-container">
            {t('auth:verifyOtp.getHelp')}
          </span>
        </div>
      </div>
    </div>
  );
};
