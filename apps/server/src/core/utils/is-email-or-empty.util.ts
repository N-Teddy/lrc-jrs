import { applyDecorators } from '@nestjs/common';
import { IsEmail, ValidateIf } from 'class-validator';

/** An optional email. An empty text is allowed: it removes the saved one. */
export const IsEmailOrEmpty = () =>
  applyDecorators(
    ValidateIf((_, value) => value !== undefined && value !== ''),
    IsEmail(),
  );
