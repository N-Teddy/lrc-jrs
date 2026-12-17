import { createHash } from 'node:crypto';
import { AUTH_LIFETIMES, DateUtil, ErrorCode } from '@jrs/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import {
  AppException,
  BadRequestAppException,
} from '../../core/exceptions/app.exception';
import {
  PasswordResetToken,
  type PasswordResetTokenDocument,
} from '../../database/schemas';
import { TokenService } from './token.service';
import { SecretType } from './token.types';

const MAX_RESET_CODE_ATTEMPTS = 5;
export const MAX_RESET_CODES_PER_HOUR = 3;
export const RESET_CODE_WINDOW_MS = 60 * 60 * 1000;

/** Too many codes asked for one identifier this hour. */
export const resetLimitReached = (): AppException =>
  new AppException(ErrorCode.AUTH_RESET_LIMIT_REACHED, {
    status: HttpStatus.TOO_MANY_REQUESTS,
  });

@Injectable()
export class PasswordResetTokenService {
  constructor(
    @InjectModel(PasswordResetToken.name)
    private readonly resetTokenModel: Model<PasswordResetTokenDocument>,
    private readonly tokens: TokenService,
  ) {}

  /** Saves a new code, unless the account already got its codes this hour. */
  async createCode(
    userId: Types.ObjectId,
    plainCode: string,
  ): Promise<boolean> {
    const recentRequests = await this.resetTokenModel.countDocuments({
      userId,
      createdAt: { $gt: new Date(Date.now() - RESET_CODE_WINDOW_MS) },
    });
    if (recentRequests >= MAX_RESET_CODES_PER_HOUR) {
      return false;
    }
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
    return true;
  }

  async verifyCode(userId: Types.ObjectId, plainCode: string): Promise<string> {
    const record = await this.resetTokenModel
      .findOneAndUpdate(
        {
          userId,
          used: false,
          expiresAt: { $gt: DateUtil.now() },
          attempts: { $lt: MAX_RESET_CODE_ATTEMPTS },
        },
        { $inc: { attempts: 1 } },
        { new: true },
      )
      .sort({ createdAt: -1 });

    if (!record) {
      // The right code, but too late: say so, a new one is needed. Any other
      // code gets the usual answer, or "expired" would reveal that the account
      // exists.
      const latest = await this.resetTokenModel
        .findOne({ userId })
        .sort({ createdAt: -1 })
        .lean()
        .exec();
      if (
        latest &&
        !latest.used &&
        latest.attempts < MAX_RESET_CODE_ATTEMPTS &&
        DateUtil.isExpired(latest.expiresAt) &&
        (await this.tokens.matchesSecret(plainCode, latest.codeHash))
      ) {
        throw new BadRequestAppException(ErrorCode.AUTH_OTP_EXPIRED);
      }
      await this.resetTokenModel.updateMany(
        {
          userId,
          used: false,
          expiresAt: { $gt: DateUtil.now() },
          attempts: { $gte: MAX_RESET_CODE_ATTEMPTS },
        },
        { $set: { used: true } },
      );
      const exhausted = await this.resetTokenModel.exists({
        userId,
        attempts: { $gte: MAX_RESET_CODE_ATTEMPTS },
      });
      if (exhausted) {
        throw new BadRequestAppException(ErrorCode.AUTH_TOO_MANY_ATTEMPTS);
      }
      throw this.invalidCode();
    }

    if (!(await this.tokens.matchesSecret(plainCode, record.codeHash))) {
      if (record.attempts >= MAX_RESET_CODE_ATTEMPTS) {
        await this.resetTokenModel.updateOne(
          { _id: record._id, used: false },
          { $set: { used: true } },
        );
      }
      throw this.invalidCode();
    }

    const resetToken = this.tokens.generateOpaqueToken();
    const resetTokenHash = this.hashResetToken(resetToken);
    const updated = await this.resetTokenModel.updateOne(
      { _id: record._id, used: false },
      {
        $set: {
          resetTokenHash,
          resetTokenExpiresAt: DateUtil.addMinutes(
            DateUtil.now(),
            AUTH_LIFETIMES.PASSWORD_RESET_TOKEN_MINUTES,
          ),
        },
      },
    );
    if (!updated.modifiedCount) throw this.invalidCode();
    return resetToken;
  }

  async requireValid(resetToken: string): Promise<PasswordResetTokenDocument> {
    const record = await this.resetTokenModel.findOne({
      resetTokenHash: this.hashResetToken(resetToken),
      used: false,
      resetTokenExpiresAt: { $gt: DateUtil.now() },
    });
    if (!record) {
      throw new BadRequestAppException(ErrorCode.AUTH_RESET_SESSION_INVALID);
    }
    return record;
  }

  async consume(record: PasswordResetTokenDocument): Promise<void> {
    const consumed = await this.resetTokenModel.updateOne(
      {
        _id: record._id,
        used: false,
        resetTokenHash: record.resetTokenHash,
        resetTokenExpiresAt: { $gt: DateUtil.now() },
      },
      { $set: { used: true } },
    );
    if (!consumed.modifiedCount) {
      throw new BadRequestAppException(ErrorCode.AUTH_RESET_SESSION_INVALID);
    }
  }

  private hashResetToken(resetToken: string): string {
    return createHash('sha256').update(resetToken).digest('hex');
  }

  private invalidCode(): BadRequestAppException {
    return new BadRequestAppException(ErrorCode.AUTH_INVALID_VERIFICATION_CODE);
  }
}
