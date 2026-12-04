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
import type { Model, QueryFilter, Types } from 'mongoose';
import {
  BadRequestAppException,
  UnauthorizedAppException,
} from '../../../core/exceptions/app.exception';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import { PhoneSanitizer } from '../../../core/utils/phone-sanitizer.util';
import {
  AccountStatus,
  User,
  type UserDocument,
} from '../../../database/schemas';
import {
  PasswordResetTokenService,
  SecretType,
  TokenService,
  TokenType,
} from '../../../shared/token';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  AuthAccountSetupCompleteEvent,
  AuthPasswordChangedEvent,
  AuthPasswordResetRequestedEvent,
} from '../../notifications/events/auth.events';
import type { ChangePasswordDto } from '../dto/change-password.dto';
import type { CompleteSetupDto } from '../dto/complete-setup.dto';
import type { ForgotPasswordDto } from '../dto/forgot-password.dto';
import type { LoginDto } from '../dto/login.dto';
import type { RefreshTokenDto } from '../dto/refresh-token.dto';
import type { ResetPasswordDto } from '../dto/reset-password.dto';
import type { VerifyResetCodeDto } from '../dto/verify-reset-code.dto';

@Injectable()
export class PasswordRecoveryService {
  constructor(
    private readonly tokenService: TokenService,
    private readonly eventEmitter: EventEmitter2,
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
      channel = 'whatsapp';
      maskedDestination = PhoneSanitizer.maskPhoneNumber(user.phoneNumber);
    }

    if (user.email) {
      if (channel === 'none') {
        channel = 'email';
        maskedDestination = user.email.replace(/(.{2})(.*)(@.*)/, '$1***$3');
      }
    }

    this.eventEmitter.emit(AppEvent.AUTH_PASSWORD_RESET_REQUESTED, {
      userId: user._id.toString(),
      fullName: user.fullName,
      code,
      expiresInMinutes: AUTH_LIFETIMES.PASSWORD_RESET_CODE_MINUTES,
      phoneNumber: user.phoneNumber,
      email: user.email,
      locale: user.preferredLanguage ?? 'fr',
    } satisfies AuthPasswordResetRequestedEvent);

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
}
