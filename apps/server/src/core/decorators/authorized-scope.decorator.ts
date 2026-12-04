import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type {
  AuthorizedRequest,
  AuthorizedTownScope,
} from '../access/access-policy.types';

export const AuthorizedScope = createParamDecorator(
  (
    _data: unknown,
    context: ExecutionContext,
  ): AuthorizedTownScope | undefined =>
    context.switchToHttp().getRequest<AuthorizedRequest>().accessScope,
);
