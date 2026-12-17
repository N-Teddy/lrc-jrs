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
import { PublicRateLimitService } from '../../../core/rate-limit/public-rate-limit.service';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import { User, type UserDocument } from '../../../database/schemas';
import {
  MAX_RESET_CODES_PER_HOUR,
  PasswordResetTokenService,
  RESET_CODE_WINDOW_MS,
  resetLimitReached,
  TokenService,
} from '../../../shared/token';
import { AppEvent } from '../../notifications/events/app.events';
import type { AuthPasswordResetRequestedEvent } from '../../notifications/events/auth.events';
import type { ForgotPasswordDto } from '../dto/forgot-password.dto';
import type { ResetPasswordDto } from '../dto/reset-password.dto';
import type { VerifyResetCodeDto } from '../dto/verify-reset-code.dto';
import { AuthHelper } from '../helpers/auth.helper';
import { PasswordChangeService } from './password-change.service';

@Injectable()
export class PasswordRecoveryService {
  constructor(
    private readonly tokenService: TokenService,
    private readonly eventEmitter: EventEmitter2,
    private readonly passwordResetTokens: PasswordResetTokenService,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly authHelper: AuthHelper,
    private readonly passwordChange: PasswordChangeService,
    private readonly rateLimits: PublicRateLimitService,
  ) {}

  /**
   * Sends a 6-digit OTP reset code via WhatsApp or Email. Known or not, an
   * identifier gets the same answer: sent, or the hourly limit reached.
   */
  async forgotPassword(forgotPasswordDto: ForgotPasswordDto) {
    const withinLimit = await this.rateLimits.consume(
      'reset-code:identifier',
      this.authHelper.identifierKey(forgotPasswordDto.identifier),
      MAX_RESET_CODES_PER_HOUR,
      RESET_CODE_WINDOW_MS,
    );
    if (!withinLimit) throw resetLimitReached();

    const user = await this.userModel
      .findOne(
        this.authHelper.userIdentifierFilter(forgotPasswordDto.identifier),
      )
      .exec();

    if (!user) {
      await this.tokenService.matchesSecret('not-a-real-reset-code', undefined);
    } else {
      const code = PasswordGeneratorUtil.generateNumericOtp();
      const isCreated = await this.passwordResetTokens.createCode(
        user._id as Types.ObjectId,
        code,
      );
      // The e-mail and the phone of one person are counted apart above, but share
      // the account's limit. Saying it is reached would reveal that both belong
      // to the same account, so nothing is sent and the answer stays the same.
      if (!isCreated) return this.codeSent();
      this.eventEmitter.emit(AppEvent.AUTH_PASSWORD_RESET_REQUESTED, {
        userId: user._id.toString(),
        fullName: user.fullName,
        code,
        expiresInMinutes: AUTH_LIFETIMES.PASSWORD_RESET_CODE_MINUTES,
        phoneNumber: user.phoneNumber,
        email: user.email,
        locale: user.preferredLanguage ?? 'fr',
      } satisfies AuthPasswordResetRequestedEvent);
    }

    return this.codeSent();
  }

  private codeSent() {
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
    const user = await this.userModel
      .findOne(
        this.authHelper.userIdentifierFilter(verifyResetCodeDto.identifier),
      )
      .exec();
    if (!user) {
      throw new BadRequestAppException(
        ErrorCode.AUTH_INVALID_VERIFICATION_CODE,
      );
    }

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
    await this.passwordChange.apply(
      resetRecord.userId,
      resetPasswordDto.newPassword,
      { alongside: () => this.passwordResetTokens.consume(resetRecord) },
    );

    return operationResult(
      {
        success: true,
      },
      SuccessCode.AUTH_PASSWORD_RESET,
    );
  }
}
