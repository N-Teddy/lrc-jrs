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
export class PasswordManagementService {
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
