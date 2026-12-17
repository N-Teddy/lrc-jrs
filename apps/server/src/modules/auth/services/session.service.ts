import {
  AUTH_LIFETIMES,
  ErrorCode,
  operationResult,
  SuccessCode,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { UnauthorizedAppException } from '../../../core/exceptions/app.exception';
import { User, type UserDocument } from '../../../database/schemas';
import { assertAccountActive } from '../../../shared/account-access.util';
import { CredentialService, TokenService } from '../../../shared/token';
import { AppEvent } from '../../notifications/events/app.events';
import type { AuthAccountSetupCompleteEvent } from '../../notifications/events/auth.events';
import { SessionRevocationService } from '../../users/services/session-revocation.service';
import type { CompleteSetupDto } from '../dto/complete-setup.dto';
import type { LoginDto } from '../dto/login.dto';
import type { RefreshTokenDto } from '../dto/refresh-token.dto';
import { AuthHelper } from '../helpers/auth.helper';
import { PasswordChangeService } from './password-change.service';

@Injectable()
export class SessionService {
  constructor(
    private readonly tokenService: TokenService,
    private readonly eventEmitter: EventEmitter2,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly authHelper: AuthHelper,
    private readonly sessionRevocation: SessionRevocationService,
    private readonly credentials: CredentialService,
    private readonly passwordChange: PasswordChangeService,
  ) {}

  /**
   * Universal Login: accepts email or WhatsApp phone number, permanent or temporary password.
   */
  async login(loginDto: LoginDto) {
    const user = await this.userModel
      .findOne(this.authHelper.userIdentifierFilter(loginDto.identifier))
      .exec();
    if (!user) {
      // Takes as long as a real check, so the answer time does not reveal
      // whether the account exists.
      await this.tokenService.assertSecretMatches(loginDto.password, undefined);
      throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_CREDENTIALS);
    }

    const credential = await this.credentials.find(user._id);
    await this.tokenService.assertSecretMatches(
      loginDto.password,
      credential?.passwordHash,
    );
    assertAccountActive(user);

    if (user.isTemporaryPassword) {
      this.tokenService.assertNotExpired(
        credential?.expiresAt,
        () =>
          new UnauthorizedAppException(ErrorCode.AUTH_TEMP_PASSWORD_EXPIRED),
      );
      // This token only allows choosing a password.
      const setupToken = this.tokenService.signSetupToken(user);
      return operationResult(
        {
          requiresPasswordChange: true,
          setupToken,
          user: this.authHelper.formatUserResponse(user),
        },
        SuccessCode.AUTH_TEMP_PASSWORD_VERIFIED,
      );
    }

    return operationResult(
      { ...(await this.startSession(user)), requiresPasswordChange: false },
      SuccessCode.AUTH_LOGIN_SUCCESS,
    );
  }

  /**
   * Sets permanent password when user logs in with temporary password.
   */
  async completeSetup(userId: string, completeSetupDto: CompleteSetupDto) {
    const updatedUser = await this.passwordChange.apply(
      new Types.ObjectId(userId),
      completeSetupDto.newPassword,
      { onlyIfTemporary: true },
    );

    const userTownId = updatedUser.homeTownId?.toString();
    if (userTownId) {
      this.eventEmitter.emit(AppEvent.AUTH_ACCOUNT_SETUP_COMPLETE, {
        userId: updatedUser._id.toString(),
        memberName: updatedUser.fullName,
        townId: userTownId,
      } satisfies AuthAccountSetupCompleteEvent);
    }

    return operationResult(
      await this.startSession(updatedUser),
      SuccessCode.AUTH_SETUP_COMPLETED,
    );
  }

  private async startSession(user: UserDocument) {
    const session = await this.tokenService.createSession(user);
    return { ...session, user: this.authHelper.formatUserResponse(user) };
  }

  /**
   * Refreshes access token and rotates the refresh token.
   */
  async refresh(refreshTokenDto: RefreshTokenDto) {
    const rotated = await this.tokenService.rotateRefreshToken(
      refreshTokenDto.refreshToken,
      async (userId) => {
        const user = await this.userModel.findById(userId).exec();
        if (!user) {
          throw new UnauthorizedAppException(ErrorCode.AUTH_ACCOUNT_REVOKED);
        }
        assertAccountActive(user);
        return user;
      },
    );
    return operationResult(
      {
        accessToken: this.tokenService.signAccessToken(
          rotated.subject,
          rotated.sessionId,
        ),
        refreshToken: rotated.refreshToken,
        expiresIn: AUTH_LIFETIMES.REFRESH_TOKEN_SECONDS,
      },
      SuccessCode.AUTH_TOKEN_REFRESHED,
    );
  }

  /**
   * Signs this device out: the sign-in of its access token and of the refresh
   * token it sent end. The person's other devices stay signed in.
   */
  async logout(userId: string, sessionId?: string, refreshToken?: string) {
    const id = new Types.ObjectId(userId);
    const sessionIds = new Set<string>();
    if (sessionId) sessionIds.add(sessionId);
    if (refreshToken) {
      const refreshSessionId = await this.tokenService.findSessionId(
        id,
        refreshToken,
      );
      if (refreshSessionId) sessionIds.add(refreshSessionId);
    }

    if (sessionIds.size === 0) {
      // Tokens from before sessions were tracked cannot be told apart.
      if (refreshToken) await this.tokenService.revokeToken(refreshToken);
      await this.sessionRevocation.revokeAll(userId, 'SIGNED_OUT');
    }
    for (const endedSessionId of sessionIds) {
      await this.sessionRevocation.revokeSession(
        id,
        endedSessionId,
        'SIGNED_OUT',
      );
    }

    return operationResult({ success: true }, SuccessCode.AUTH_LOGOUT_SUCCESS);
  }
}
