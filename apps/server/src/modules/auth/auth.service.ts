import * as crypto from 'node:crypto';
import {
  AUTH_LIFETIMES,
  DateUtil,
  ErrorCode,
  operationResult,
  SuccessCode,
} from '@jrs/shared';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import type { Model, QueryFilter, Types } from 'mongoose';
import { AppConfigService } from '../../core/config/config.service';
import {
  BadRequestAppException,
  ForbiddenAppException,
  UnauthorizedAppException,
} from '../../core/exceptions/app.exception';
import { PasswordGeneratorUtil } from '../../core/utils/password-generator.util';
import { PhoneSanitizer } from '../../core/utils/phone-sanitizer.util';
import {
  AccountStatus,
  PasswordResetToken,
  type PasswordResetTokenDocument,
  RefreshToken,
  type RefreshTokenDocument,
  User,
  type UserDocument,
} from '../../database/schemas';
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

const SALT_ROUNDS = 12;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: AppConfigService,
    private readonly eventEmitter: EventEmitter2,
    @Inject(WHATSAPP_CHANNEL) private readonly whatsApp: IWhatsAppChannel,
    @Inject(EMAIL_CHANNEL) private readonly email: IEmailChannel,
    @InjectModel(RefreshToken.name)
    private readonly refreshTokenModel: Model<RefreshTokenDocument>,
    @InjectModel(PasswordResetToken.name)
    private readonly passwordResetModel: Model<PasswordResetTokenDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly verify: VerificationService,
  ) {
    void InjectModel;
    void RefreshToken;
    void PasswordResetToken;
  }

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

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private userIdentifierFilter(identifier: string): QueryFilter<UserDocument> {
    const normalized = identifier.trim();
    return normalized.includes('@')
      ? { email: normalized.toLowerCase() }
      : {
          phoneNumber: PhoneSanitizer.toInternationalDigits(normalized),
        };
  }

  private async generateRefreshToken(userId: Types.ObjectId): Promise<string> {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = DateUtil.addDays(
      DateUtil.now(),
      AUTH_LIFETIMES.REFRESH_TOKEN_DAYS,
    );

    await this.refreshTokenModel.create({
      userId,
      tokenHash,
      expiresAt,
      isRevoked: false,
    });

    return rawToken;
  }

  private generateAccessToken(user: UserDocument): string {
    const expiresIn = this.configService.jwt.expiresIn;
    return this.jwtService.sign(
      {
        sub: user._id.toString(),
        role: user.role,
        homeTownId: user.homeTownId.toString(),
      },
      { expiresIn: expiresIn as any },
    );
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
      const isTempMatch = await bcrypt.compare(
        loginDto.password,
        user.tempPasswordHash,
      );

      if (isTempMatch) {
        // Validate temporary password expiration
        if (
          user.tempPasswordExpiresAt &&
          new Date() > user.tempPasswordExpiresAt
        ) {
          throw new UnauthorizedAppException(
            ErrorCode.AUTH_TEMP_PASSWORD_EXPIRED,
          );
        }

        // Issue short-lived setup token for mandatory password change
        const setupToken = this.jwtService.sign(
          { sub: user._id.toString(), isSetup: true },
          { expiresIn: AUTH_LIFETIMES.SETUP_TOKEN_EXPIRES_IN },
        );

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
    if (!user.passwordHash) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_CREDENTIALS);
    }

    const isMatch = await bcrypt.compare(loginDto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_CREDENTIALS);
    }

    const accessToken = this.generateAccessToken(user);
    const refreshToken = await this.generateRefreshToken(
      user._id as Types.ObjectId,
    );

    return operationResult(
      {
        accessToken,
        refreshToken,
        expiresIn: AUTH_LIFETIMES.REFRESH_TOKEN_SECONDS,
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

    const passwordHash = await bcrypt.hash(
      completeSetupDto.newPassword,
      SALT_ROUNDS,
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

    const accessToken = this.generateAccessToken(user);
    const refreshToken = await this.generateRefreshToken(
      user._id as Types.ObjectId,
    );

    return operationResult(
      {
        accessToken,
        refreshToken,
        expiresIn: AUTH_LIFETIMES.REFRESH_TOKEN_SECONDS,
        user: this.formatUserResponse(user),
      },
      SuccessCode.AUTH_SETUP_COMPLETED,
    );
  }

  /**
   * Refreshes access token and rotates the refresh token.
   */
  async refresh(refreshTokenDto: RefreshTokenDto) {
    const tokenHash = this.hashToken(refreshTokenDto.refreshToken);
    const storedToken = await this.refreshTokenModel.findOne({ tokenHash });

    if (!storedToken) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_TOKEN);
    }

    // Reuse detection: If token was already revoked, someone may have compromised it!
    if (storedToken.isRevoked) {
      this.logger.warn(
        `Token reuse detected for user ${storedToken.userId}. Revoking all sessions.`,
      );
      await this.refreshTokenModel.updateMany(
        { userId: storedToken.userId },
        { isRevoked: true },
      );
      throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_TOKEN);
    }

    if (new Date() > storedToken.expiresAt) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_REFRESH_TOKEN_EXPIRED);
    }

    const user = await this.verify.requireById(
      this.userModel,
      storedToken.userId,
      {
        notFoundCode: ErrorCode.AUTH_ACCOUNT_REVOKED,
        errorFactory: (params) =>
          new ForbiddenAppException(ErrorCode.AUTH_ACCOUNT_REVOKED, params),
      },
    );
    this.verify.assertAccountActive(user);

    // Rotate token
    const newRawToken = crypto.randomBytes(32).toString('hex');
    const newTokenHash = this.hashToken(newRawToken);
    const newExpiresAt = DateUtil.addDays(
      DateUtil.now(),
      AUTH_LIFETIMES.REFRESH_TOKEN_DAYS,
    );

    storedToken.isRevoked = true;
    storedToken.replacedByTokenHash = newTokenHash;
    await storedToken.save();

    await this.refreshTokenModel.create({
      userId: user._id,
      tokenHash: newTokenHash,
      expiresAt: newExpiresAt,
      isRevoked: false,
    });

    const accessToken = this.generateAccessToken(user);

    return operationResult(
      {
        accessToken,
        refreshToken: newRawToken,
        expiresIn: AUTH_LIFETIMES.REFRESH_TOKEN_SECONDS,
      },
      SuccessCode.AUTH_TOKEN_REFRESHED,
    );
  }

  /**
   * Logs out user, invalidates access token sessions by stamping lastLogoutAt,
   * and revokes refresh tokens.
   */
  async logout(refreshTokenDto?: RefreshTokenDto, authHeader?: string) {
    let userId: string | null = null;

    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      try {
        const decoded = this.jwtService.decode(token) as any;
        if (decoded?.sub) {
          userId = decoded.sub;
        }
      } catch {
        // ignore decode errors
      }
    }

    if (refreshTokenDto?.refreshToken) {
      const tokenHash = this.hashToken(refreshTokenDto.refreshToken);
      const storedToken = await this.refreshTokenModel.findOne({ tokenHash });
      if (storedToken) {
        storedToken.isRevoked = true;
        await storedToken.save();
        if (!userId) {
          userId = storedToken.userId.toString();
        }
      }
    }

    if (userId) {
      await this.usersService.update(userId, { lastLogoutAt: new Date() });
      await this.refreshTokenModel.updateMany({ userId }, { isRevoked: true });
    }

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

    // Invalidate existing pending tokens for this user
    await this.passwordResetModel.updateMany(
      { userId: user._id, used: false },
      { used: true },
    );

    const code = PasswordGeneratorUtil.generateNumericOtp();
    const codeHash = await bcrypt.hash(code, 10);
    const expiresAt = DateUtil.addMinutes(
      DateUtil.now(),
      AUTH_LIFETIMES.PASSWORD_RESET_CODE_MINUTES,
    );

    await this.passwordResetModel.create({
      userId: user._id,
      codeHash,
      expiresAt,
      attempts: 0,
      used: false,
    });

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

    const resetRecord = await this.passwordResetModel
      .findOne({
        userId: user._id,
        used: false,
        expiresAt: { $gt: new Date() },
      })
      .sort({ createdAt: -1 });

    if (!resetRecord) {
      throw new BadRequestAppException(
        ErrorCode.AUTH_INVALID_VERIFICATION_CODE,
      );
    }

    if (resetRecord.attempts >= 5) {
      resetRecord.used = true;
      await resetRecord.save();
      throw new BadRequestAppException(ErrorCode.AUTH_TOO_MANY_ATTEMPTS);
    }

    resetRecord.attempts += 1;

    const isMatch = await bcrypt.compare(
      verifyResetCodeDto.code,
      resetRecord.codeHash,
    );
    if (!isMatch) {
      await resetRecord.save();
      throw new BadRequestAppException(
        ErrorCode.AUTH_INVALID_VERIFICATION_CODE,
      );
    }

    // Generate high-entropy resetToken
    const resetToken = crypto.randomBytes(32).toString('hex');
    resetRecord.resetToken = resetToken;
    resetRecord.resetTokenExpiresAt = DateUtil.addMinutes(
      DateUtil.now(),
      AUTH_LIFETIMES.PASSWORD_RESET_TOKEN_MINUTES,
    );
    await resetRecord.save();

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
    const resetRecord = await this.passwordResetModel.findOne({
      resetToken: resetPasswordDto.resetToken,
      used: false,
      resetTokenExpiresAt: { $gt: new Date() },
    });

    if (!resetRecord) {
      throw new BadRequestAppException(ErrorCode.AUTH_RESET_SESSION_INVALID);
    }

    const user = await this.verify.require(
      this.userModel,
      { _id: resetRecord.userId },
      {
        notFoundCode: ErrorCode.AUTH_USER_NOT_FOUND,
        errorFactory: () =>
          new BadRequestAppException(ErrorCode.AUTH_USER_NOT_FOUND),
      },
    );

    const newHash = await bcrypt.hash(
      resetPasswordDto.newPassword,
      SALT_ROUNDS,
    );
    user.passwordHash = newHash;
    user.tempPasswordHash = undefined;
    user.tempPasswordExpiresAt = undefined;
    user.isTemporaryPassword = false;
    if (user.account) {
      user.account.status = AccountStatus.ACTIVE;
    }
    await user.save();

    resetRecord.used = true;
    await resetRecord.save();

    // Revoke all existing sessions for security
    await this.refreshTokenModel.updateMany(
      { userId: user._id },
      { isRevoked: true },
    );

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

    const isMatch = await bcrypt.compare(
      changePasswordDto.currentPassword,
      user.passwordHash,
    );
    if (!isMatch) {
      throw new BadRequestAppException(
        ErrorCode.AUTH_CURRENT_PASSWORD_INCORRECT,
      );
    }

    user.passwordHash = await bcrypt.hash(
      changePasswordDto.newPassword,
      SALT_ROUNDS,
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
