import type { IAuthUser } from '@jrs/shared';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

export const CurrentUser = createParamDecorator(
  (data: keyof IAuthUser | undefined, ctx: ExecutionContext) => {
    const { user } = ctx.switchToHttp().getRequest<{ user: IAuthUser }>();

    return data && user ? user[data] : user;
  },
);
