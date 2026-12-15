import { ErrorCode, operationResult, SuccessCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { Types } from 'mongoose';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import { CredentialService, TokenService } from '../../../shared/token';
import type { ChangePasswordDto } from '../dto/change-password.dto';
import { PasswordChangeService } from './password-change.service';

@Injectable()
export class PasswordManagementService {
  constructor(
    private readonly tokenService: TokenService,
    private readonly credentials: CredentialService,
    private readonly passwordChange: PasswordChangeService,
  ) {}

  /**
   * Changes the authenticated user's permanent password after verifying the current one.
   */
  async changePassword(userId: string, changePasswordDto: ChangePasswordDto) {
    const id = new Types.ObjectId(userId);
    const credential = await this.credentials.find(id);
    await this.tokenService.assertSecretMatches(
      changePasswordDto.currentPassword,
      credential?.passwordHash,
      () =>
        new BadRequestAppException(ErrorCode.AUTH_CURRENT_PASSWORD_INCORRECT),
    );
    await this.passwordChange.apply(id, changePasswordDto.newPassword);

    return operationResult(
      { success: true },
      SuccessCode.AUTH_PASSWORD_UPDATED,
    );
  }
}
