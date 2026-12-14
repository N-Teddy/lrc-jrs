import { ErrorCode, operationResult, SuccessCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import {
  BadRequestAppException,
  UnauthorizedAppException,
} from '../../../core/exceptions/app.exception';
import { assertStrongPassword } from '../../../core/utils/password-policy.util';
import { User, type UserDocument } from '../../../database/schemas';
import { SecretType, TokenService } from '../../../shared/token';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type { AuthPasswordChangedEvent } from '../../notifications/events/auth.events';
import { SessionRevocationService } from '../../users/services/session-revocation.service';
import type { ChangePasswordDto } from '../dto/change-password.dto';

@Injectable()
export class PasswordManagementService {
  constructor(
    private readonly tokenService: TokenService,
    private readonly eventEmitter: EventEmitter2,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly verify: VerificationService,
    private readonly sessionRevocation: SessionRevocationService,
  ) {}

  /**
   * Changes the authenticated user's permanent password after verifying the current one.
   */
  async changePassword(userId: string, changePasswordDto: ChangePasswordDto) {
    assertStrongPassword(changePasswordDto.newPassword);
    const user = await this.verify.requireById(this.userModel, userId, {
      errorFactory: () =>
        new UnauthorizedAppException(ErrorCode.AUTH_USER_NOT_FOUND),
    });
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
    await this.sessionRevocation.revokeUserSessions(user._id.toString());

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
