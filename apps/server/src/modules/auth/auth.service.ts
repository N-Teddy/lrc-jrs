import {
  AUTH_LIFETIMES,
  DateUtil,
  ErrorCode,
  operationResult,
  SuccessCode,
} from '@jrs/shared';
import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, QueryFilter, Types } from 'mongoose';
import {
  BadRequestAppException,
  UnauthorizedAppException,
} from '../../core/exceptions/app.exception';
import { PasswordGeneratorUtil } from '../../core/utils/password-generator.util';
import { PhoneSanitizer } from '../../core/utils/phone-sanitizer.util';
import { AccountStatus, User, type UserDocument } from '../../database/schemas';
import {
  PasswordResetTokenService,
  SecretType,
  TokenService,
  TokenType,
} from '../../shared/token';
import { VerificationService } from '../../shared/verification.service';
import type { IEmailChannel } from '../notifications/channels/email/email.channel.interface';
import { EMAIL_CHANNEL } from '../notifications/channels/email/email.channel.interface';
import type { IWhatsAppChannel } from '../notifications/channels/whatsapp/whatsapp.channel.interface';
import { WHATSAPP_CHANNEL } from '../notifications/channels/whatsapp/whatsapp.channel.interface';
import { AppEvent } from '../notifications/events/app.events';
import type {
  AuthAccountSetupCompleteEvent,
  AuthPasswordChangedEvent,
} from '../notifications/events/auth.events';
import { UsersService } from '../users/users.service';
import type { ChangePasswordDto } from './dto/change-password.dto';
import type { CompleteSetupDto } from './dto/complete-setup.dto';
import type { ForgotPasswordDto } from './dto/forgot-password.dto';
import type { LoginDto } from './dto/login.dto';
import type { RefreshTokenDto } from './dto/refresh-token.dto';
import type { ResetPasswordDto } from './dto/reset-password.dto';
import type { VerifyResetCodeDto } from './dto/verify-reset-code.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly tokenService: TokenService,
    private readonly eventEmitter: EventEmitter2,
    @Inject(WHATSAPP_CHANNEL) private readonly whatsApp: IWhatsAppChannel,
    @Inject(EMAIL_CHANNEL) private readonly email: IEmailChannel,
    private readonly passwordResetTokens: PasswordResetTokenService,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly verify: VerificationService,
  ) {}

  public formatUserResponse(user: UserDocument) {
    return {
      id: user.id || user._id.toString(),
      fullName: user.fullName,
      phoneNumber: user.phoneNumber,
      email: user.email,
      role: user.role,
      homeTownId: user.homeTownId.toString(),
      isActivePC: user.isActivePC,
      avatarUrl: user.avatarUrl,
      gender: user.gender,
      preferredLanguage: user.preferredLanguage || 'fr',
      account: {
        status: user.account?.status || AccountStatus.ACTIVE,
        hasAppAccess: user.account?.hasAppAccess ?? true,
        isAccessRevoked: user.account?.isAccessRevoked ?? false,
        allowedReadTownIds: user.account?.allowedReadTownIds || [],
      },
    };
  }

  private userIdentifierFilter(identifier: string): QueryFilter<UserDocument> {
    const normalized = identifier.trim();
    return normalized.includes('@')
      ? { email: normalized.toLowerCase() }
      : {
          phoneNumber: PhoneSanitizer.toInternationalDigits(normalized),
        };
  }

  /**
   * Universal Login: accepts email or WhatsApp phone number, permanent or temporary password.
   */
  async login(loginDto: LoginDto) {
    const user = await this.verify.require(
      this.userModel,
      this.userIdentifierFilter(loginDto.identifier),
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
            user: this.formatUserResponse(user),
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
        user: this.formatUserResponse(user),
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
        user: this.formatUserResponse(user),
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
      this.usersService.update(userId, { lastLogoutAt: DateUtil.now() }),
      this.tokenService.revokeAllForUser(userId),
    ]);

    return operationResult({ success: true }, SuccessCode.AUTH_LOGOUT_SUCCESS);
  }

  /**
   * Request password reset code via WhatsApp or Email (with anti-enumeration protection).
   */
  async forgotPassword(forgotPasswordDto: ForgotPasswordDto) {
    const user = await this.verify.require(
      this.userModel,
      this.userIdentifierFilter(forgotPasswordDto.identifier),
      { required: false },
    );

    // Anti-enumeration: always return generic success if user does not exist
    if (!user) {
      return operationResult(
        {
          sent: true,
          channel: 'auto',
          expiresInMinutes: AUTH_LIFETIMES.PASSWORD_RESET_CODE_MINUTES,
        },
        SuccessCode.AUTH_OTP_SENT,
      );
    }

    const code = PasswordGeneratorUtil.generateNumericOtp();
    await this.passwordResetTokens.createCode(user._id as Types.ObjectId, code);

    // Deliver via WhatsApp and/or Email
    let channel = 'none';
    let maskedDestination = '';

    if (user.phoneNumber) {
      await this.whatsApp.sendPasswordResetOtp(user.phoneNumber, {
        fullName: user.fullName,
        code,
        expiresInMinutes: AUTH_LIFETIMES.PASSWORD_RESET_CODE_MINUTES,
      });
      channel = 'whatsapp';
      maskedDestination = PhoneSanitizer.maskPhoneNumber(user.phoneNumber);
    }

    if (user.email) {
      await this.email.sendPasswordResetOtp(user.email, {
        fullName: user.fullName,
        code,
        expiresInMinutes: AUTH_LIFETIMES.PASSWORD_RESET_CODE_MINUTES,
      });
      if (channel === 'none') {
        channel = 'email';
        maskedDestination = user.email.replace(/(.{2})(.*)(@.*)/, '$1***$3');
      }
    }

    return operationResult(
      {
        sent: true,
        channel,
        maskedDestination,
        expiresInMinutes: AUTH_LIFETIMES.PASSWORD_RESET_CODE_MINUTES,
      },
      SuccessCode.AUTH_OTP_SENT,
    );
  }

  /**
   * Verifies 6-digit OTP code and issues a temporary 15-minute reset token.
   */
  async verifyResetCode(verifyResetCodeDto: VerifyResetCodeDto) {
    const user = await this.verify.require(
      this.userModel,
      this.userIdentifierFilter(verifyResetCodeDto.identifier),
      {
        notFoundCode: ErrorCode.AUTH_INVALID_VERIFICATION_CODE,
        errorFactory: (params) =>
          new BadRequestAppException(
            ErrorCode.AUTH_INVALID_VERIFICATION_CODE,
            params,
          ),
      },
    );

    const resetToken = await this.passwordResetTokens.verifyCode(
      user._id as Types.ObjectId,
      verifyResetCodeDto.code,
    );

    return operationResult(
      {
        valid: true,
        resetToken,
        expiresInMinutes: AUTH_LIFETIMES.PASSWORD_RESET_TOKEN_MINUTES,
      },
      SuccessCode.AUTH_RESET_CODE_VERIFIED,
    );
  }

  /**
   * Finalizes password reset using the verified resetToken.
   */
  async resetPassword(resetPasswordDto: ResetPasswordDto) {
    const resetRecord = await this.passwordResetTokens.requireValid(
      resetPasswordDto.resetToken,
    );

    const user = await this.verify.require(
      this.userModel,
      { _id: resetRecord.userId },
      {
        notFoundCode: ErrorCode.AUTH_USER_NOT_FOUND,
        errorFactory: () =>
          new BadRequestAppException(ErrorCode.AUTH_USER_NOT_FOUND),
      },
    );

    const newHash = await this.tokenService.hashSecret(
      resetPasswordDto.newPassword,
      SecretType.PASSWORD,
    );
    user.passwordHash = newHash;
    user.tempPasswordHash = undefined;
    user.tempPasswordExpiresAt = undefined;
    user.isTemporaryPassword = false;
    if (user.account) {
      user.account.status = AccountStatus.ACTIVE;
    }
    await user.save();

    await this.passwordResetTokens.consume(resetRecord);

    // Revoke all existing sessions for security
    await this.tokenService.revokeAllForUser(user._id as Types.ObjectId);

    this.eventEmitter.emit(AppEvent.AUTH_PASSWORD_CHANGED, {
      userId: user._id.toString(),
    } satisfies AuthPasswordChangedEvent);

    return operationResult(
      {
        success: true,
      },
      SuccessCode.AUTH_PASSWORD_RESET,
    );
  }

  /**
   * Change password for authenticated users.
   */
  async changePassword(userId: string, changePasswordDto: ChangePasswordDto) {
    const user = await this.verify.require(
      this.userModel,
      { _id: userId },
      {
        notFoundCode: ErrorCode.AUTH_USER_NOT_FOUND,
        errorFactory: () =>
          new UnauthorizedAppException(ErrorCode.AUTH_USER_NOT_FOUND),
      },
    );
    if (!user.passwordHash) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_USER_NOT_FOUND);
    }

    await this.tokenService.assertSecretMatches(
      changePasswordDto.currentPassword,
      user.passwordHash,
      () =>
        new BadRequestAppException(ErrorCode.AUTH_CURRENT_PASSWORD_INCORRECT),
    );
    user.passwordHash = await this.tokenService.hashSecret(
      changePasswordDto.newPassword,
      SecretType.PASSWORD,
    );
    await user.save();

    this.eventEmitter.emit(AppEvent.AUTH_PASSWORD_CHANGED, {
      userId: user._id.toString(),
    } satisfies AuthPasswordChangedEvent);

    return operationResult(
      {
        success: true,
      },
      SuccessCode.AUTH_PASSWORD_UPDATED,
    );
  }
}
