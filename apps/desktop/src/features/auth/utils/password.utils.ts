/**
 * Pure utility functions for password validation rules and password strength analysis.
 */
import { isStrongPassword } from '@jrs/shared';

export interface PasswordRule {
  id: string;
  met: boolean;
}

export interface PasswordStrength {
  percent: number;
  level: 'unchecked' | 'weak' | 'fair' | 'strong';
  colorClass: string;
}

/**
 * Uses the shared password policy used by the server.
 */
export function validatePasswordRules(password: string): PasswordRule[] {
  return [
    {
      id: 'length',
      met: password.length >= 8,
    },
    {
      id: 'notCommon',
      met: password.length >= 8 && isStrongPassword(password),
    },
  ];
}

/**
 * Computes a visual password strength score based on satisfied rules.
 */
export function calculatePasswordStrength(
  rules: PasswordRule[],
  passwordLength: number,
): PasswordStrength {
  if (passwordLength === 0) {
    return {
      percent: 0,
      level: 'unchecked',
      colorClass: 'bg-outline',
    };
  }

  const metCount = rules.filter((r) => r.met).length;

  if (metCount === rules.length) {
    return {
      percent: 100,
      level: 'strong',
      colorClass: 'bg-secondary',
    };
  }

  if (metCount > 0) {
    return {
      percent: Math.round((metCount / rules.length) * 100),
      level: metCount >= rules.length / 2 ? 'fair' : 'weak',
      colorClass:
        metCount >= rules.length / 2 ? 'bg-primary-container' : 'bg-error',
    };
  }

  return {
    percent: 0,
    level: 'unchecked',
    colorClass: 'bg-outline',
  };
}
