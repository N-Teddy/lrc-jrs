import { type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { SETUP_TOKEN_KEY } from '../decorators/setup-token.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const usesSetupToken = this.reflector.getAllAndOverride<boolean>(
      SETUP_TOKEN_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (isPublic || usesSetupToken) {
      return true;
    }

    return super.canActivate(context);
  }
}
