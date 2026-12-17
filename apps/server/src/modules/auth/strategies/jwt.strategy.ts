import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AppConfigService } from '../../../core/config/config.service';
import type { SessionRequest } from '../../../core/decorators/session-id.decorator';
import { type JwtPayload, SessionAuthenticator } from '../../../shared/token';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: AppConfigService,
    private readonly sessions: SessionAuthenticator,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.jwt.secret,
      passReqToCallback: true,
    });
  }

  async validate(request: Request, payload: JwtPayload) {
    const user = await this.sessions.authenticate(payload, 'access');
    // Signing out ends this sign-in only, so the request remembers which.
    (request as SessionRequest).sessionId = payload.sid;
    return user;
  }
}
