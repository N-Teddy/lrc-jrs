import * as crypto from 'node:crypto';
import { AUTH_LIFETIMES, DateUtil, ErrorCode } from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { type Model, Types } from 'mongoose';
import { AppConfigService } from '../../core/config/config.service';
import { UnauthorizedAppException } from '../../core/exceptions/app.exception';
import {
  RefreshToken,
  type RefreshTokenDocument,
} from '../../database/schemas';
import {
  type AccessTokenSubject,
  type AuthSessionTokens,
  type JwtPayload,
  type JwtPurpose,
  type RefreshTokenSubject,
  SecretType,
  type SetupTokenSubject,
  TokenType,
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
    private readonly configService: AppConfigService,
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

  generateToken(type: TokenType.ACCESS, subject: AccessTokenSubject): string;
  generateToken(type: TokenType.SETUP, subject: SetupTokenSubject): string;
  generateToken(
    type: TokenType.REFRESH,
    subject: RefreshTokenSubject,
  ): Promise<string>;
  generateToken(
    type: TokenType,
    subject: AccessTokenSubject | SetupTokenSubject | RefreshTokenSubject,
  ): string | Promise<string> {
    switch (type) {
      case TokenType.ACCESS:
        return this.signJwt(
          {
            sub: (subject as AccessTokenSubject).id,
            role: (subject as AccessTokenSubject).role,
            homeTownId: (subject as AccessTokenSubject).homeTownId,
            purpose: TokenType.ACCESS,
          },
          TokenType.ACCESS,
        );
      case TokenType.SETUP:
        return this.signJwt(
          {
            sub: (subject as SetupTokenSubject).userId,
            purpose: TokenType.SETUP,
          },
          TokenType.SETUP,
        );
      case TokenType.REFRESH:
        return this.createRefreshToken((subject as RefreshTokenSubject).userId);
    }
  }

  async createSession(subject: AccessTokenSubject): Promise<AuthSessionTokens> {
    const accessToken = this.generateToken(TokenType.ACCESS, subject);
    const refreshToken = await this.generateToken(TokenType.REFRESH, {
      userId: subject.id,
    });
    return {
      accessToken,
      refreshToken,
      expiresIn: AUTH_LIFETIMES.REFRESH_TOKEN_SECONDS,
    };
  }

  private signJwt(payload: JwtPayload, purpose: JwtPurpose): string {
    return this.jwtService.sign(payload, {
      expiresIn:
        purpose === TokenType.ACCESS
          ? (this.configService.jwt.expiresIn as never)
          : AUTH_LIFETIMES.SETUP_TOKEN_EXPIRES_IN,
    });
  }

  private async createRefreshToken(
    userId: string | Types.ObjectId,
  ): Promise<string> {
    const normalizedUserId =
      typeof userId === 'string' ? new Types.ObjectId(userId) : userId;
    const rawToken = this.generateOpaqueToken();
    await this.refreshTokenModel.create({
      userId: normalizedUserId,
      tokenHash: this.digestOpaqueToken(rawToken),
      expiresAt: DateUtil.addDays(
        DateUtil.now(),
        AUTH_LIFETIMES.REFRESH_TOKEN_DAYS,
      ),
      isRevoked: false,
    });
    return rawToken;
  }

  verifyToken(token: string): JwtPayload {
    return this.jwtService.verify<JwtPayload>(token);
  }

  decodeToken(token: string): JwtPayload | null {
    return this.jwtService.decode<JwtPayload>(token);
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
    const replacementHash = this.digestOpaqueToken(replacement);
    const claimed = await this.refreshTokenModel.findOneAndUpdate(
      {
        _id: storedToken._id,
        isRevoked: false,
        expiresAt: { $gt: DateUtil.now() },
      },
      {
        $set: {
          isRevoked: true,
          replacedByTokenHash: replacementHash,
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
    await this.refreshTokenModel.create({
      userId: claimed.userId,
      tokenHash: replacementHash,
      expiresAt: DateUtil.addDays(
        DateUtil.now(),
        AUTH_LIFETIMES.REFRESH_TOKEN_DAYS,
      ),
      isRevoked: false,
    });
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
