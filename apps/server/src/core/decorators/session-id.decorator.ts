import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/** A request whose access token names the sign-in it belongs to. */
export type SessionRequest = Request & { sessionId?: string };

/** The sign-in (device session) of the access token, when it has one. */
export const SessionId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string | undefined =>
    ctx.switchToHttp().getRequest<SessionRequest>().sessionId,
);
