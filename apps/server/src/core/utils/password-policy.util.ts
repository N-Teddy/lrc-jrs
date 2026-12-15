import { ErrorCode, isStrongPassword } from '@jrs/shared';
import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
} from 'class-validator';
import { BadRequestAppException } from '../exceptions/app.exception';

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
