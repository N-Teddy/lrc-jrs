import { ErrorCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { UnauthorizedAppException } from '../../core/exceptions/app.exception';
import { User, type UserDocument } from '../../database/schemas';
import { assertAccountActive } from '../account-access.util';
import { TokenService } from './token.service';
import type { JwtPayload, JwtPurpose } from './token.types';

/**
 * Decides whether a signed token may still be used, for API requests and
 * sockets alike. A new rule about sessions belongs here and nowhere else.
 */
@Injectable()
export class SessionAuthenticator {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly tokens: TokenService,
  ) {}

  /** The person behind a token whose signature was already checked. */
  async authenticate(
    payload: JwtPayload,
    purpose: JwtPurpose,
  ): Promise<UserDocument> {
    if (payload.purpose !== purpose || !Types.ObjectId.isValid(payload.sub)) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_TOKEN);
    }
    const user = await this.userModel.findById(payload.sub).exec();
    if (!user) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_USER_NOT_FOUND);
    }
    assertAccountActive(user);

    // Token times are in seconds, so compare whole seconds.
    const endedAt = Math.floor((user.lastLogoutAt?.getTime() ?? 0) / 1000);
    if (payload.iat && payload.iat < endedAt) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_TOKEN_EXPIRED);
    }
    // This device signed out; the person's other devices stay signed in.
    if (await this.tokens.isSessionEnded(payload.sid)) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_TOKEN_EXPIRED);
    }
    return user;
  }
}
