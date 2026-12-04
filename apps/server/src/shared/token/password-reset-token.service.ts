import { AUTH_LIFETIMES, DateUtil, ErrorCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { BadRequestAppException } from '../../core/exceptions/app.exception';
import {
  PasswordResetToken,
  type PasswordResetTokenDocument,
} from '../../database/schemas';
import { TokenService } from './token.service';
import { SecretType } from './token.types';

const MAX_RESET_CODE_ATTEMPTS = 5;

@Injectable()
export class PasswordResetTokenService {
  constructor(
    @InjectModel(PasswordResetToken.name)
    private readonly resetTokenModel: Model<PasswordResetTokenDocument>,
    private readonly tokens: TokenService,
  ) {}

  async createCode(userId: Types.ObjectId, plainCode: string): Promise<void> {
    await this.resetTokenModel.updateMany(
      { userId, used: false },
      { used: true },
    );
    await this.resetTokenModel.create({
      userId,
      codeHash: await this.tokens.hashSecret(plainCode, SecretType.OTP),
      expiresAt: DateUtil.addMinutes(
        DateUtil.now(),
        AUTH_LIFETIMES.PASSWORD_RESET_CODE_MINUTES,
      ),
      attempts: 0,
      used: false,
    });
  }

  async verifyCode(userId: Types.ObjectId, plainCode: string): Promise<string> {
    const record = await this.resetTokenModel
      .findOne({
        userId,
        used: false,
        expiresAt: { $gt: DateUtil.now() },
      })
      .sort({ createdAt: -1 });

    if (!record) {
      throw this.invalidCode();
    }
    if (record.attempts >= MAX_RESET_CODE_ATTEMPTS) {
      record.used = true;
      await record.save();
      throw new BadRequestAppException(ErrorCode.AUTH_TOO_MANY_ATTEMPTS);
    }

    record.attempts += 1;
    if (!(await this.tokens.matchesSecret(plainCode, record.codeHash))) {
      await record.save();
      throw this.invalidCode();
    }

    const resetToken = this.tokens.generateOpaqueToken();
    record.resetToken = resetToken;
    record.resetTokenExpiresAt = DateUtil.addMinutes(
      DateUtil.now(),
      AUTH_LIFETIMES.PASSWORD_RESET_TOKEN_MINUTES,
    );
    await record.save();
    return resetToken;
  }

  async requireValid(resetToken: string): Promise<PasswordResetTokenDocument> {
    const record = await this.resetTokenModel.findOne({
      resetToken,
      used: false,
      resetTokenExpiresAt: { $gt: DateUtil.now() },
    });
    if (!record) {
      throw new BadRequestAppException(ErrorCode.AUTH_RESET_SESSION_INVALID);
    }
    return record;
  }

  async consume(record: PasswordResetTokenDocument): Promise<void> {
    record.used = true;
    await record.save();
  }

  private invalidCode(): BadRequestAppException {
    return new BadRequestAppException(ErrorCode.AUTH_INVALID_VERIFICATION_CODE);
  }
}
