import {
  AUTH_LIFETIMES,
  ErrorCode,
  operationResult,
  SuccessCode,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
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
} from '../../../shared/token';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  AuthPasswordChangedEvent,
  AuthPasswordResetRequestedEvent,
} from '../../notifications/events/auth.events';
import { SessionRevocationService } from '../../users/services/session-revocation.service';
import type { ForgotPasswordDto } from '../dto/forgot-password.dto';
import type { ResetPasswordDto } from '../dto/reset-password.dto';
import type { VerifyResetCodeDto } from '../dto/verify-reset-code.dto';
import { AuthHelper } from '../helpers/auth.helper';

@Injectable()
export class PasswordRecoveryService {
  constructor(
    private readonly tokenService: TokenService,
    private readonly eventEmitter: EventEmitter2,
    private readonly passwordResetTokens: PasswordResetTokenService,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly verify: VerificationService,
    private readonly authHelper: AuthHelper,
    private readonly sessionRevocation: SessionRevocationService,
  ) {}

  /**
   * Sends a 6-digit OTP reset code via WhatsApp or Email.
   * Always returns success to prevent account enumeration.
   */
  async forgotPassword(forgotPasswordDto: ForgotPasswordDto) {
    const user = await this.verify.require(
      this.userModel,
      this.authHelper.userIdentifierFilter(forgotPasswordDto.identifier),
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
      this.authHelper.userIdentifierFilter(verifyResetCodeDto.identifier),
      {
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

    const user = await this.verify.requireById(
      this.userModel,
      resetRecord.userId,
      {
        errorFactory: () =>
          new BadRequestAppException(ErrorCode.AUTH_USER_NOT_FOUND),
      },
    );

    await this.passwordResetTokens.consume(resetRecord);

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

    // Revoke all existing sessions for security
    await this.sessionRevocation.revokeUserSessions(user._id.toString());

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
}
