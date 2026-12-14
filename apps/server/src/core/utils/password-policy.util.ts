import { ErrorCode } from '@jrs/shared';
import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
} from 'class-validator';
import { BadRequestAppException } from '../exceptions/app.exception';

const COMMON_PASSWORDS = [
  'password',
  'password1',
  'password123',
  'passw0rd',
  'qwerty',
  'qwerty123',
  'letmein',
  'welcome',
  'welcome1',
  'admin',
  'administrator',
  'changeme',
  'iloveyou',
  'trustno1',
  'monkey',
  'dragon',
  'football',
  'baseball',
  'sunshine',
  'princess',
  'master',
  'login',
  'abc123',
  'letmein',
  'correcthorsebatterystaple',
];

const normalize = (value: string): string =>
  value
    .toLowerCase()
    .replace(/@/g, 'a')
    .replace(/[0]/g, 'o')
    .replace(/[1!]/g, 'i')
    .replace(/[3]/g, 'e')
    .replace(/[$5]/g, 's')
    .replace(/[^a-z0-9]/g, '');

export function isStrongPassword(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 8) return false;
  const normalized = normalize(value);
  const alphanumeric = value.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (
    [normalized, alphanumeric].some((candidate) =>
      COMMON_PASSWORDS.some(
        (common) =>
          candidate === common ||
          (candidate.startsWith(common) &&
            /^\d{1,8}$/.test(candidate.slice(common.length))),
      ),
    )
  ) {
    return false;
  }
  if (/^(.)\1{7,}$/.test(normalized)) return false;
  if (
    /(?:0123456789|1234567890|abcdefghijklmnopqrstuvwxyz|qwertyuiop)/.test(
      normalized,
    )
  ) {
    return false;
  }
  return true;
}

export function assertStrongPassword(value: string): void {
  if (!isStrongPassword(value)) {
    throw new BadRequestAppException(ErrorCode.AUTH_PASSWORD_TOO_WEAK);
  }
}

export function IsStrongPassword(
  options?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isStrongPassword',
      target: target.constructor,
      propertyName: propertyName.toString(),
      options,
      validator: {
        validate(value: unknown, _args: ValidationArguments) {
          return isStrongPassword(value);
        },
        defaultMessage() {
          return 'Password must be at least 8 characters and not be common or easily guessed.';
        },
      },
    });
  };
}
