import * as crypto from 'node:crypto';
import { AUTH_LIFETIMES, DateUtil, ErrorCode } from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { type Model, Types } from 'mongoose';
import { UnauthorizedAppException } from '../../core/exceptions/app.exception';
import {
  RefreshToken,
  type RefreshTokenDocument,
  type UserDocument,
} from '../../database/schemas';
import {
  type AuthSessionTokens,
  type JwtPayload,
  SecretType,
} from './token.types';

const SALT_ROUNDS: Record<SecretType, number> = {
  [SecretType.PASSWORD]: 12,
  [SecretType.OTP]: 10,
};
const REFRESH_TOKEN_REUSE_GRACE_MS = 30_000;

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);
  private readonly dummyPasswordHash = bcrypt.hash(
    'not-a-real-account-password',
    SALT_ROUNDS[SecretType.PASSWORD],
  );

  constructor(
    private readonly jwtService: JwtService,
    @InjectModel(RefreshToken.name)
    private readonly refreshTokenModel: Model<RefreshTokenDocument>,
  ) {}

  generateOpaqueToken(bytes = 32): string {
    return crypto.randomBytes(bytes).toString('hex');
  }

  digestOpaqueToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  hashSecret(value: string, type: SecretType): Promise<string> {
    return bcrypt.hash(value, SALT_ROUNDS[type]);
  }

  async matchesSecret(
    value: string,
    hash: string | undefined,
  ): Promise<boolean> {
    const resolvedHash = hash ?? (await this.dummyPasswordHash);
    const matches = await bcrypt.compare(value, resolvedHash);
    return hash ? matches : false;
  }

  async assertSecretMatches(
    value: string,
    hash: string | undefined,
    errorFactory: () => Error = () =>
      new UnauthorizedAppException(ErrorCode.AUTH_INVALID_CREDENTIALS),
  ): Promise<void> {
    if (!(await this.matchesSecret(value, hash))) {
      throw errorFactory();
    }
  }

  assertNotExpired(value: Date | undefined, errorFactory: () => Error): void {
    if (value && DateUtil.isExpired(value)) {
      throw errorFactory();
    }
  }

  signAccessToken(user: UserDocument): string {
    const payload: JwtPayload = {
      sub: user._id.toString(),
      role: user.role,
      homeTownId: user.homeTownId.toString(),
      purpose: 'access',
    };
    return this.jwtService.sign(payload);
  }

  /** A short token that only allows choosing a password. */
  signSetupToken(user: UserDocument): string {
    const payload: JwtPayload = { sub: user._id.toString(), purpose: 'setup' };
    return this.jwtService.sign(payload, {
      expiresIn: AUTH_LIFETIMES.SETUP_TOKEN_EXPIRES_IN,
    });
  }

  async createSession(user: UserDocument): Promise<AuthSessionTokens> {
    const refreshToken = this.generateOpaqueToken();
    await this.storeRefreshToken(user._id, refreshToken);
    return {
      accessToken: this.signAccessToken(user),
      refreshToken,
      expiresIn: AUTH_LIFETIMES.REFRESH_TOKEN_SECONDS,
    };
  }

  private async storeRefreshToken(
    userId: Types.ObjectId,
    rawToken: string,
  ): Promise<void> {
    await this.refreshTokenModel.create({
      userId,
      tokenHash: this.digestOpaqueToken(rawToken),
      expiresAt: DateUtil.addDays(
        DateUtil.now(),
        AUTH_LIFETIMES.REFRESH_TOKEN_DAYS,
      ),
      isRevoked: false,
    });
  }

  async rotateRefreshToken<T>(
    rawToken: string,
    validateSubject: (userId: Types.ObjectId) => Promise<T>,
  ): Promise<{
    userId: Types.ObjectId;
    refreshToken: string;
    subject: T;
  }> {
    const storedToken = await this.refreshTokenModel.findOne({
      tokenHash: this.digestOpaqueToken(rawToken),
    });
    if (!storedToken) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_TOKEN);
    }
    if (storedToken.isRevoked) {
      if (this.isWithinRefreshReuseGrace(storedToken.rotatedAt)) {
        this.logger.warn(
          `Recently rotated refresh token reused for user ${storedToken.userId}`,
        );
        throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_TOKEN);
      }
      this.logger.warn(
        `Refresh token reuse detected for user ${storedToken.userId}`,
      );
      await this.revokeAllForUser(storedToken.userId);
      throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_TOKEN);
    }
    if (DateUtil.isExpired(storedToken.expiresAt)) {
      throw new UnauthorizedAppException(ErrorCode.AUTH_REFRESH_TOKEN_EXPIRED);
    }

    // Validate the account before mutating the token chain. A rejected account
    // must never receive a newly persisted replacement token.
    const subject = await validateSubject(storedToken.userId);
    const replacement = this.generateOpaqueToken();
    const claimed = await this.refreshTokenModel.findOneAndUpdate(
      {
        _id: storedToken._id,
        isRevoked: false,
        expiresAt: { $gt: DateUtil.now() },
      },
      {
        $set: {
          isRevoked: true,
          replacedByTokenHash: this.digestOpaqueToken(replacement),
          rotatedAt: DateUtil.now(),
        },
      },
      { new: true },
    );
    if (!claimed) {
      const latest = await this.refreshTokenModel.findById(storedToken._id);
      if (latest?.isRevoked) {
        if (this.isWithinRefreshReuseGrace(latest.rotatedAt)) {
          throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_TOKEN);
        }
        this.logger.warn(
          `Refresh token reuse detected for user ${latest.userId}`,
        );
        await this.revokeAllForUser(latest.userId);
      }
      throw new UnauthorizedAppException(ErrorCode.AUTH_INVALID_TOKEN);
    }
    await this.storeRefreshToken(claimed.userId, replacement);
    return {
      userId: claimed.userId,
      refreshToken: replacement,
      subject,
    };
  }

  private isWithinRefreshReuseGrace(rotatedAt?: Date): boolean {
    if (!rotatedAt) return false;
    const ageMs = DateUtil.now().getTime() - new Date(rotatedAt).getTime();
    return ageMs >= 0 && ageMs <= REFRESH_TOKEN_REUSE_GRACE_MS;
  }

  async revokeToken(rawToken: string): Promise<void> {
    await this.refreshTokenModel.updateOne(
      { tokenHash: this.digestOpaqueToken(rawToken) },
      { isRevoked: true },
    );
  }

  async revokeAllForUser(userId: string | Types.ObjectId): Promise<void> {
    const normalized =
      typeof userId === 'string' && Types.ObjectId.isValid(userId)
        ? new Types.ObjectId(userId)
        : userId;
    await this.refreshTokenModel.updateMany(
      { userId: normalized },
      { isRevoked: true },
    );
  }
}
