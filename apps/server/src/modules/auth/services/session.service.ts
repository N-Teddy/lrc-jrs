import {
  AUTH_LIFETIMES,
  DateUtil,
  ErrorCode,
  operationResult,
  SuccessCode,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { UnauthorizedAppException } from '../../../core/exceptions/app.exception';
import {
  AccountStatus,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { SecretType, TokenService, TokenType } from '../../../shared/token';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  AuthAccountSetupCompleteEvent,
  AuthPasswordChangedEvent,
} from '../../notifications/events/auth.events';
import { AccountPersistenceService } from '../../users/services/account-persistence.service';
import type { CompleteSetupDto } from '../dto/complete-setup.dto';
import type { LoginDto } from '../dto/login.dto';
import type { RefreshTokenDto } from '../dto/refresh-token.dto';
import { AuthHelper } from '../helpers/auth.helper';

@Injectable()
export class SessionService {
  constructor(
    private readonly accountPersistence: AccountPersistenceService,
    private readonly tokenService: TokenService,
    private readonly eventEmitter: EventEmitter2,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly verify: VerificationService,
    private readonly authHelper: AuthHelper,
  ) {}

  /**
   * Universal Login: accepts email or WhatsApp phone number, permanent or temporary password.
   */
  async login(loginDto: LoginDto) {
    const user = await this.verify.require(
      this.userModel,
      this.authHelper.userIdentifierFilter(loginDto.identifier),
      {
        notFoundCode: ErrorCode.AUTH_INVALID_CREDENTIALS,
        errorFactory: (params) =>
          new UnauthorizedAppException(
            ErrorCode.AUTH_INVALID_CREDENTIALS,
            params,
          ),
      },
    );

    this.verify.assertAccountActive(user, { requireAppAccess: true });

    // Check temporary password first if user has one
    if (user.isTemporaryPassword && user.tempPasswordHash) {
      const isTempMatch = await this.tokenService.matchesSecret(
        loginDto.password,
        user.tempPasswordHash,
      );

      if (isTempMatch) {
        // Validate temporary password expiration
        this.tokenService.assertNotExpired(
          user.tempPasswordExpiresAt,
          () =>
            new UnauthorizedAppException(ErrorCode.AUTH_TEMP_PASSWORD_EXPIRED),
        );

        // Issue short-lived setup token for mandatory password change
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
    }

    // Check permanent password
    await this.tokenService.assertSecretMatches(
      loginDto.password,
      user.passwordHash,
    );

    const session = await this.tokenService.createSession({
      id: user._id.toString(),
      role: user.role,
      homeTownId: user.homeTownId.toString(),
    });

    return operationResult(
      {
        ...session,
        requiresPasswordChange: false,
        user: this.authHelper.formatUserResponse(user),
      },
      SuccessCode.AUTH_LOGIN_SUCCESS,
    );
  }

  /**
   * Sets permanent password when user logs in with temporary password.
   */
  async completeSetup(userId: string, completeSetupDto: CompleteSetupDto) {
    const user = await this.verify.requireById(this.userModel, userId, {
      notFoundCode: ErrorCode.AUTH_USER_NOT_FOUND,
      errorFactory: (params) =>
        new UnauthorizedAppException(ErrorCode.AUTH_USER_NOT_FOUND, params),
    });

    const passwordHash = await this.tokenService.hashSecret(
      completeSetupDto.newPassword,
      SecretType.PASSWORD,
    );

    user.passwordHash = passwordHash;
    user.tempPasswordHash = undefined;
    user.tempPasswordExpiresAt = undefined;
    user.isTemporaryPassword = false;
    if (user.account) {
      user.account.status = AccountStatus.ACTIVE;
    }

    await user.save();

    this.eventEmitter.emit(AppEvent.AUTH_PASSWORD_CHANGED, {
      userId: user._id.toString(),
    } satisfies AuthPasswordChangedEvent);

    const userTownId = user.homeTownId?.toString();
    if (userTownId) {
      this.eventEmitter.emit(AppEvent.AUTH_ACCOUNT_SETUP_COMPLETE, {
        userId: user._id.toString(),
        memberName: user.fullName,
        townId: userTownId,
      } satisfies AuthAccountSetupCompleteEvent);
    }

    const session = await this.tokenService.createSession({
      id: user._id.toString(),
      role: user.role,
      homeTownId: user.homeTownId.toString(),
    });

    return operationResult(
      {
        ...session,
        user: this.authHelper.formatUserResponse(user),
      },
      SuccessCode.AUTH_SETUP_COMPLETED,
    );
  }

  /**
   * Refreshes access token and rotates the refresh token.
   */
  async refresh(refreshTokenDto: RefreshTokenDto) {
    const rotated = await this.tokenService.rotateRefreshToken(
      refreshTokenDto.refreshToken,
      async (userId) => {
        const user = await this.verify.requireById(this.userModel, userId, {
          notFoundCode: ErrorCode.AUTH_ACCOUNT_REVOKED,
          errorFactory: (params) =>
            new UnauthorizedAppException(
              ErrorCode.AUTH_ACCOUNT_REVOKED,
              params,
            ),
        });
        this.verify.assertAccountActive(user);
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
    await Promise.all([
      this.accountPersistence.updateLastLogoutAt(userId, DateUtil.now()),
      this.tokenService.revokeAllForUser(userId),
    ]);

    return operationResult({ success: true }, SuccessCode.AUTH_LOGOUT_SUCCESS);
  }
}
