import { ErrorCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AppConfigService } from '../../../core/config/config.service';
import { UnauthorizedAppException } from '../../../core/exceptions/app.exception';
import { type JwtPayload, SessionAuthenticator } from '../../../shared/token';

/** The token from signing in with a temporary password. */
@Injectable()
export class SetupJwtStrategy extends PassportStrategy(Strategy, 'jwt-setup') {
  constructor(
    config: AppConfigService,
    private readonly sessions: SessionAuthenticator,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.jwt.secret,
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.sessions.authenticate(payload, 'setup');
    if (!user.isTemporaryPassword) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_TOKEN);
    }
    return user;
  }
}
