import {
  useForgotPasswordMutation,
  useTranslation,
  useVerifyResetCodeMutation,
} from '@jrs/client-core';
import { ErrorCode } from '@jrs/shared';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import type { AuthChannel } from '../auth-screen';
import { authErrorMessage, hasErrorCode } from '../utils/auth-error.utils';
import { maskIdentifier } from '../utils/identifier.utils';
import { useCountdownTimer } from './use-countdown-timer';

const CODE_LENGTH = 6;
const CODE_LIFETIME_SECONDS = 10 * 60;
const MAX_ATTEMPTS = 5;

/** One entry per input, empty where there is no digit yet. */
function toDigits(text = ''): string[] {
  const digits = text.replace(/\D/g, '');
  return Array.from({ length: CODE_LENGTH }, (_, i) => digits[i] ?? '');
}

interface UseVerifyOtpOptions {
  identifier: string;
  channel: AuthChannel;
  initialCode?: string;
  onCodeVerified: (resetToken: string) => void;
}

export function useVerifyOtp({
  identifier,
  channel,
  initialCode,
  onCodeVerified,
}: UseVerifyOtpOptions) {
  const { t } = useTranslation();
  const [digits, setDigits] = useState(() => toDigits(initialCode));
  const [attemptsRemaining, setAttemptsRemaining] = useState(MAX_ATTEMPTS);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLockedOut, setIsLockedOut] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const {
    secondsRemaining,
    formattedTime,
    isExpired: isTimerExpired,
    resetTimer,
  } = useCountdownTimer({ initialSeconds: CODE_LIFETIME_SECONDS });

  const verifyMutation = useVerifyResetCodeMutation();
  const resendMutation = useForgotPasswordMutation();

  // Focus the first input upon mounting
  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const handleCellChange = (index: number, value: string) => {
    const cleanDigit = value.replace(/\D/g, '').slice(-1);
    const newDigits = [...digits];
    newDigits[index] = cleanDigit;
    setDigits(newDigits);
    setErrorMessage(null);

    // Auto advance focus
    if (cleanDigit && index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
      } else {
        const newDigits = [...digits];
        newDigits[index] = '';
        setDigits(newDigits);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = toDigits(e.clipboardData.getData('text'));
    if (!pasted[0]) return;

    setDigits(pasted);
    setErrorMessage(null);

    const firstEmpty = pasted.indexOf('');
    inputRefs.current[firstEmpty < 0 ? CODE_LENGTH - 1 : firstEmpty]?.focus();
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const fullCode = digits.join('');

    if (fullCode.length < CODE_LENGTH) {
      setErrorMessage(t('auth:errors.enterAllDigits'));
      return;
    }
    if (isTimerExpired) {
      setErrorMessage(t('auth:errors.codeExpiredRequestNew'));
      return;
    }
    if (isLockedOut) {
      return;
    }

    setErrorMessage(null);

    try {
      const response = await verifyMutation.mutateAsync({
        identifier: identifier.trim(),
        code: fullCode,
      });

      if (response.resetToken) {
        onCodeVerified(response.resetToken);
      }
    } catch (err: unknown) {
      if (hasErrorCode(err, ErrorCode.AUTH_TOO_MANY_ATTEMPTS)) {
        setIsLockedOut(true);
        setErrorMessage(t('auth:errors.maxAttemptsReached'));
        return;
      }
      if (!hasErrorCode(err, ErrorCode.AUTH_INVALID_VERIFICATION_CODE)) {
        setErrorMessage(authErrorMessage(err));
        return;
      }

      const remaining = Math.max(0, attemptsRemaining - 1);
      setAttemptsRemaining(remaining);

      if (remaining <= 0) {
        setIsLockedOut(true);
        setErrorMessage(t('auth:errors.maxAttemptsReached'));
      } else {
        setErrorMessage(
          `${authErrorMessage(err)} (${t('auth:errors.attemptsRemaining', { count: remaining })})`,
        );
      }
    }
  };

  const handleResendCode = async () => {
    setErrorMessage(null);
    setResendNotice(null);
    try {
      await resendMutation.mutateAsync({
        identifier: identifier.trim(),
        channel,
      });
      setDigits(toDigits());
      resetTimer();
      setAttemptsRemaining(MAX_ATTEMPTS);
      setIsLockedOut(false);
      setResendNotice(t('auth:errors.resendSuccess'));
      inputRefs.current[0]?.focus();
    } catch (_err) {
      setErrorMessage(t('auth:errors.resendFailed'));
    }
  };

  const isFormComplete = digits.every((d) => d.length === 1);
  const maskedId = maskIdentifier(identifier);

  return {
    digits,
    inputRefs,
    attemptsRemaining,
    errorMessage,
    isLockedOut,
    resendNotice,
    secondsRemaining,
    formattedTime,
    isTimerExpired,
    isFormComplete,
    maskedId,
    isVerifyPending: verifyMutation.isPending,
    isResendPending: resendMutation.isPending,
    handleCellChange,
    handleKeyDown,
    handlePaste,
    handleSubmit,
    handleResendCode,
  };
}
