import { ErrorCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { PassportStrategy } from '@nestjs/passport';
import type { Model } from 'mongoose';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AppConfigService } from '../../../core/config/config.service';
import { UnauthorizedAppException } from '../../../core/exceptions/app.exception';
import { User, type UserDocument } from '../../../database/schemas';
import type { JwtPayload } from '../../../shared/token';
import { VerificationService } from '../../../shared/verification.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    cfg: AppConfigService,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly verify: VerificationService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: cfg.jwt.secret,
    });
  }

  async validate(payload: JwtPayload) {
    if (payload.purpose !== 'access') {
      throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_TOKEN);
    }
    const user = await this.verify.require(
      this.userModel,
      { _id: payload.sub },
      {
        notFoundCode: ErrorCode.AUTH_USER_NOT_FOUND,
        errorFactory: () =>
          new UnauthorizedAppException(ErrorCode.AUTH_USER_NOT_FOUND),
      },
    );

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
