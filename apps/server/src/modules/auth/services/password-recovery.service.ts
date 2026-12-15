import {
  AUTH_LIFETIMES,
  ErrorCode,
  operationResult,
  SuccessCode,
} from '@jrs/shared';
import { HttpException, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import { assertStrongPassword } from '../../../core/utils/password-policy.util';
import {
  AccountStatus,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { isAccountRevoked } from '../../../shared/account-access.util';
import {
  PasswordResetTokenService,
  SecretType,
  TokenService,
} from '../../../shared/token';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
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
    private readonly unitOfWork: UnitOfWork,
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

    if (!user) {
      await this.tokenService.matchesSecret('not-a-real-reset-code', undefined);
    } else {
      const code = PasswordGeneratorUtil.generateNumericOtp();
      try {
        await this.passwordResetTokens.createCode(
          user._id as Types.ObjectId,
          code,
        );
        this.eventEmitter.emit(AppEvent.AUTH_PASSWORD_RESET_REQUESTED, {
          userId: user._id.toString(),
          fullName: user.fullName,
          code,
          expiresInMinutes: AUTH_LIFETIMES.PASSWORD_RESET_CODE_MINUTES,
          phoneNumber: user.phoneNumber,
          email: user.email,
          locale: user.preferredLanguage ?? 'fr',
        } satisfies AuthPasswordResetRequestedEvent);
      } catch (error) {
        if (!(error instanceof HttpException) || error.getStatus() !== 429) {
          throw error;
        }
      }
    }

    return operationResult(
      {
        sent: true,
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
    assertStrongPassword(resetPasswordDto.newPassword);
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

    const newHash = await this.tokenService.hashSecret(
      resetPasswordDto.newPassword,
      SecretType.PASSWORD,
    );
    user.passwordHash = newHash;
    user.tempPasswordHash = undefined;
    user.tempPasswordExpiresAt = undefined;
    user.isTemporaryPassword = false;
    // A password reset must never restore access that a leader revoked.
    if (user.account && !isAccountRevoked(user)) {
      user.account.status = AccountStatus.ACTIVE;
    }
    await this.unitOfWork.run(async () => {
      await this.passwordResetTokens.consume(resetRecord);
      await user.save();
      await this.sessionRevocation.revokeStored(user._id.toString());
    });
    this.sessionRevocation.closeLive(user._id.toString());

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
