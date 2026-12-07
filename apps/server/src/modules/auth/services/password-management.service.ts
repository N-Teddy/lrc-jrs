import { ErrorCode, operationResult, SuccessCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import {
  BadRequestAppException,
  UnauthorizedAppException,
} from '../../../core/exceptions/app.exception';
import { User, type UserDocument } from '../../../database/schemas';
import { SecretType, TokenService } from '../../../shared/token';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type { AuthPasswordChangedEvent } from '../../notifications/events/auth.events';
import type { ChangePasswordDto } from '../dto/change-password.dto';

@Injectable()
export class PasswordManagementService {
  constructor(
    private readonly tokenService: TokenService,
    private readonly eventEmitter: EventEmitter2,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly verify: VerificationService,
  ) {}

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
