import 'reflect-metadata';
import { applyDecorators } from '@nestjs/common';
import { IsEnum } from 'class-validator';

/**
 * Use this instead of `@IsEnum` for a TypeScript string enum. SWC records the
 * enum object as the property's type where tsc records `String`. The request
 * converter would then try `new UserRole()` and answer 500 instead of 400 when
 * a client sends an object or a list.
 */
export function IsStringEnum(values: Record<string, string>) {
  return applyDecorators(
    Reflect.metadata('design:type', String),
    IsEnum(values),
  );
}
