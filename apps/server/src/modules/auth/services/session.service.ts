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
import {
  CredentialService,
  TokenService,
  TokenType,
} from '../../../shared/token';
import { VerificationService } from '../../../shared/verification.service';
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
    private readonly verify: VerificationService,
    private readonly authHelper: AuthHelper,
    private readonly sessionRevocation: SessionRevocationService,
    private readonly credentials: CredentialService,
    private readonly passwordChange: PasswordChangeService,
  ) {}

  /**
   * Universal Login: accepts email or WhatsApp phone number, permanent or temporary password.
   */
  async login(loginDto: LoginDto) {
    const user = await this.verify.require(
      this.userModel,
      this.authHelper.userIdentifierFilter(loginDto.identifier),
      {
        errorFactory: (params) =>
          new UnauthorizedAppException(
            ErrorCode.AUTH_INVALID_CREDENTIALS,
            params,
          ),
      },
    );

    const credential = await this.credentials.find(user._id);
    await this.tokenService.assertSecretMatches(
      loginDto.password,
      credential?.passwordHash,
    );
    this.verify.assertAccountActive(user, { requireAppAccess: true });

    if (user.isTemporaryPassword) {
      this.tokenService.assertNotExpired(
        credential?.expiresAt,
        () =>
          new UnauthorizedAppException(ErrorCode.AUTH_TEMP_PASSWORD_EXPIRED),
      );
      // This token only allows choosing a password.
      const setupToken = this.tokenService.generateToken(TokenType.SETUP, {
        userId: user._id.toString(),
      });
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
    const session = await this.tokenService.createSession({
      id: user._id.toString(),
      role: user.role,
      homeTownId: user.homeTownId.toString(),
    });
    return { ...session, user: this.authHelper.formatUserResponse(user) };
  }

  /**
   * Refreshes access token and rotates the refresh token.
   */
  async refresh(refreshTokenDto: RefreshTokenDto) {
    const rotated = await this.tokenService.rotateRefreshToken(
      refreshTokenDto.refreshToken,
      async (userId) => {
        const user = await this.verify.requireById(this.userModel, userId, {
          errorFactory: (params) =>
            new UnauthorizedAppException(
              ErrorCode.AUTH_ACCOUNT_REVOKED,
              params,
            ),
        });
        this.verify.assertAccountActive(user, { requireAppAccess: true });
        return user;
      },
    );
    const accessToken = this.tokenService.generateToken(TokenType.ACCESS, {
      id: rotated.subject._id.toString(),
      role: rotated.subject.role,
      homeTownId: rotated.subject.homeTownId.toString(),
    });

    return operationResult(
      {
        accessToken,
        refreshToken: rotated.refreshToken,
        expiresIn: AUTH_LIFETIMES.REFRESH_TOKEN_SECONDS,
      },
      SuccessCode.AUTH_TOKEN_REFRESHED,
    );
  }

  /**
   * Logs out user, invalidates access token sessions by stamping lastLogoutAt,
   * and revokes refresh tokens.
   */
  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      await this.tokenService.revokeToken(refreshToken);
    }
    await this.sessionRevocation.revokeUserSessions(userId);

    return operationResult({ success: true }, SuccessCode.AUTH_LOGOUT_SUCCESS);
  }
}
