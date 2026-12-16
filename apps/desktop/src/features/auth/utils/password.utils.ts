import { isStrongPassword } from '@jrs/shared';

export interface PasswordRule {
  id: string;
  met: boolean;
}

interface PasswordStrength {
  percent: number;
  level: 'unchecked' | 'weak' | 'fair' | 'strong';
  colorClass: string;
}

/** The shared password policy, which the server applies too. */
export function validatePasswordRules(password: string): PasswordRule[] {
  const isLongEnough = password.length >= 8;
  return [
    { id: 'length', met: isLongEnough },
    { id: 'notCommon', met: isLongEnough && isStrongPassword(password) },
  ];
}

export function calculatePasswordStrength(
  password: string,
  rules: PasswordRule[],
): PasswordStrength {
  if (!password)
    return { percent: 0, level: 'unchecked', colorClass: 'bg-outline' };

  const metCount = rules.filter((rule) => rule.met).length;
  if (metCount === rules.length)
    return { percent: 100, level: 'strong', colorClass: 'bg-secondary' };
  if (metCount > 0)
    return { percent: 50, level: 'fair', colorClass: 'bg-primary-container' };
  return { percent: 15, level: 'weak', colorClass: 'bg-error' };
}
