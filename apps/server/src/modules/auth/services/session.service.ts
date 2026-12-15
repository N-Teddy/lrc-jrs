import {
  AUTH_LIFETIMES,
  ErrorCode,
  operationResult,
  SuccessCode,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { UnauthorizedAppException } from '../../../core/exceptions/app.exception';
import { assertStrongPassword } from '../../../core/utils/password-policy.util';
import {
  AccountStatus,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { NOT_REVOKED_FILTER } from '../../../shared/account-access.util';
import { SecretType, TokenService, TokenType } from '../../../shared/token';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  AuthAccountSetupCompleteEvent,
  AuthPasswordChangedEvent,
} from '../../notifications/events/auth.events';
import { SessionRevocationService } from '../../users/services/session-revocation.service';
import type { CompleteSetupDto } from '../dto/complete-setup.dto';
import type { LoginDto } from '../dto/login.dto';
import type { RefreshTokenDto } from '../dto/refresh-token.dto';
import { AuthHelper } from '../helpers/auth.helper';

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
    private readonly unitOfWork: UnitOfWork,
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

    // Check temporary password first if user has one
    if (user.isTemporaryPassword && user.tempPasswordHash) {
      const isTempMatch = await this.tokenService.matchesSecret(
        loginDto.password,
        user.tempPasswordHash,
      );

      if (isTempMatch) {
        this.verify.assertAccountActive(user, { requireAppAccess: true });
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
    this.verify.assertAccountActive(user, { requireAppAccess: true });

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
    assertStrongPassword(completeSetupDto.newPassword);
    const user = await this.verify.requireById(this.userModel, userId, {
      errorFactory: (params) =>
        new UnauthorizedAppException(ErrorCode.AUTH_USER_NOT_FOUND, params),
    });

    const passwordHash = await this.tokenService.hashSecret(
      completeSetupDto.newPassword,
      SecretType.PASSWORD,
    );

    const updatedUser = await this.unitOfWork.run(async () => {
      const updated = await this.userModel.findOneAndUpdate(
        {
          _id: user._id,
          isTemporaryPassword: true,
          ...NOT_REVOKED_FILTER,
          tempPasswordHash: { $exists: true, $ne: null },
        },
        {
          $set: {
            passwordHash,
            isTemporaryPassword: false,
            'account.status': AccountStatus.ACTIVE,
          },
          $unset: { tempPasswordHash: 1, tempPasswordExpiresAt: 1 },
        },
        { returnDocument: 'after', runValidators: true },
      );
      if (!updated) {
        throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_TOKEN);
      }
      await this.sessionRevocation.revokeStored(updated._id.toString());
      return updated;
    });
    this.sessionRevocation.closeLive(updatedUser._id.toString());

    this.eventEmitter.emit(AppEvent.AUTH_PASSWORD_CHANGED, {
      userId: updatedUser._id.toString(),
    } satisfies AuthPasswordChangedEvent);

    const userTownId = updatedUser.homeTownId?.toString();
    if (userTownId) {
      this.eventEmitter.emit(AppEvent.AUTH_ACCOUNT_SETUP_COMPLETE, {
        userId: updatedUser._id.toString(),
        memberName: updatedUser.fullName,
        townId: userTownId,
      } satisfies AuthAccountSetupCompleteEvent);
    }

    const session = await this.tokenService.createSession({
      id: updatedUser._id.toString(),
      role: updatedUser.role,
      homeTownId: updatedUser.homeTownId.toString(),
    });

    return operationResult(
      {
        ...session,
        user: this.authHelper.formatUserResponse(updatedUser),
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
