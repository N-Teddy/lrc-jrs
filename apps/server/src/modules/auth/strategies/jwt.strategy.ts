import { ErrorCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AppConfigService } from '../../../core/config/config.service';
import { UnauthorizedAppException } from '../../../core/exceptions/app.exception';
import { UsersService } from '../../users/users.service';

export interface JwtPayload {
  sub: string;
  role: string;
  homeTownId: string;
  isSetup?: boolean;
  iat?: number;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    cfg: AppConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: cfg.jwt.secret,
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.usersService.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_USER_NOT_FOUND);
    }

    if (user.account?.isAccessRevoked) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_ACCOUNT_REVOKED);
    }

    if (payload.iat && user.lastLogoutAt) {
      const logoutSec = Math.floor(user.lastLogoutAt.getTime() / 1000);
      if (payload.iat < logoutSec) {
        throw new UnauthorizedAppException(ErrorCode.AUTH_TOKEN_EXPIRED);
      }
    }

    return user;
  }
}
