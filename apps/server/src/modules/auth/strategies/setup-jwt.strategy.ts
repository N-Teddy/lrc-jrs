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
export class SetupJwtStrategy extends PassportStrategy(Strategy, 'jwt-setup') {
  constructor(
    config: AppConfigService,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly verify: VerificationService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.jwt.secret,
    });
  }

  async validate(payload: JwtPayload) {
    if (payload.purpose !== 'setup') {
      throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_TOKEN);
    }
    const user = await this.verify.requireById(this.userModel, payload.sub, {
      errorFactory: () =>
        new UnauthorizedAppException(ErrorCode.AUTH_USER_NOT_FOUND),
    });
    this.verify.assertAccountActive(user, { requireAppAccess: true });
    if (!user.isTemporaryPassword || !user.tempPasswordHash) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_TOKEN);
    }
    return user;
  }
}
