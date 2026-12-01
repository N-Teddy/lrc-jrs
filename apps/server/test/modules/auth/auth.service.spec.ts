import { AuthService } from '../../../src/modules/auth/auth.service';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { User, RefreshToken, PasswordResetToken } from '../../../src/database/schemas';
import { AccountStatus } from '../../../src/database/schemas/user.schema';
import { UsersService } from '../../../src/modules/users/users.service';
import { EmailService } from '../../../src/services/email.service';
import { WhatsAppService } from '../../../src/services/whatsapp.service';
import { NotificationsService } from '../../../src/modules/notifications/notifications.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Types } from 'mongoose';
import { BadRequestAppException, ForbiddenAppException, UnauthorizedAppException } from '../../../src/core/exceptions/app.exception';
import { ErrorCode } from '@jrs/shared';
import { UserRole } from '@jrs/shared';
import * as bcrypt from 'bcrypt';
import * as crypto from 'node:crypto';

jest.mock('bcrypt');
jest.mock('node:crypto', () => ({
  ...jest.requireActual('node:crypto'),
  createHash: jest.fn(),
  randomBytes: jest.fn(),
  randomInt: jest.fn(),
}));

const mockedBcrypt = bcrypt as jest.Mocked<typeof bcrypt>;
const mockedCrypto = crypto as jest.Mocked<typeof crypto>;

const createMockUserDoc = (overrides = {}) => {
  const id = new Types.ObjectId();
  return {
    _id: id,
    id: id.toString(),
    fullName: 'Test User',
    phoneNumber: '237693087159',
    email: 'test@example.com',
    passwordHash: 'hashed-password',
    tempPasswordHash: undefined,
    tempPasswordExpiresAt: undefined,
    isTemporaryPassword: false,
    role: UserRole.MEMBER,
    isActivePC: false,
    homeTownId: new Types.ObjectId(),
    account: {
      hasAppAccess: true,
      isAccessRevoked: false,
      status: AccountStatus.ACTIVE,
      allowedReadTownIds: [],
    },
    lastLogoutAt: undefined,
    save: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
};

const mockUserDoc = createMockUserDoc();

describe('AuthService', () => {
  let service: AuthService;
  let mockUsersService: Partial<UsersService>;
  let mockJwtService: Partial<JwtService>;
  let mockConfigService: Partial<ConfigService>;
  let mockWhatsAppService: Partial<WhatsAppService>;
  let mockEmailService: Partial<EmailService>;
  let mockNotificationsService: Partial<NotificationsService>;
  let mockRefreshTokenModel: any;
  let mockPasswordResetModel: any;

  beforeEach(async () => {
    jest.clearAllMocks();

    mockedBcrypt.hash.mockResolvedValue('hashed-password');
    mockedBcrypt.compare.mockResolvedValue(true);
    mockedCrypto.createHash.mockReturnValue({
      update: jest.fn().mockReturnThis(),
      digest: jest.fn().mockReturnValue('token-hash'),
    });
    mockedCrypto.randomBytes.mockReturnValue(Buffer.from('random-bytes'));
    mockedCrypto.randomInt.mockImplementation((min, max) => min);

    mockUsersService = {
      findByIdentifier: jest.fn().mockResolvedValue(mockUserDoc),
      findById: jest.fn().mockResolvedValue(mockUserDoc),
      update: jest.fn().mockResolvedValue(mockUserDoc),
    };

    mockJwtService = {
      sign: jest.fn().mockReturnValue('mock-jwt-token'),
      decode: jest.fn().mockReturnValue({ sub: 'user-id' }),
      verify: jest.fn(),
    };

    mockConfigService = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'jwt.expiresIn') return '7d';
        return undefined;
      }),
    };

    mockWhatsAppService = {
      sendPasswordResetMessage: jest.fn().mockResolvedValue(true),
    };

    mockEmailService = {
      sendPasswordResetEmail: jest.fn().mockResolvedValue(true),
    };

    mockNotificationsService = {
      createNotification: jest.fn().mockResolvedValue({ deliveredCount: 1 }),
    };

    mockRefreshTokenModel = {
      findOne: jest.fn(),
      create: jest.fn().mockResolvedValue(undefined),
      updateMany: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(undefined),
    };

    mockPasswordResetModel = {
      findOne: jest.fn(),
      create: jest.fn().mockResolvedValue(undefined),
      updateMany: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(undefined),
      sort: jest.fn().mockReturnThis(),
      save: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: EmailService, useValue: mockEmailService },
        { provide: WhatsAppService, useValue: mockWhatsAppService },
        { provide: NotificationsService, useValue: mockNotificationsService },
        { provide: getModelToken(RefreshToken.name), useValue: mockRefreshTokenModel },
        { provide: getModelToken(PasswordResetToken.name), useValue: mockPasswordResetModel },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('login', () => {
    it('should return tokens for valid permanent password', async () => {
      const user = createMockUserDoc({ passwordHash: 'hashed', isTemporaryPassword: false });
      mockUsersService.findByIdentifier.mockResolvedValue(user);
      mockedBcrypt.compare.mockResolvedValueOnce(true);

      const result = await service.login({ identifier: 'test@example.com', password: 'password' });

      expect(result.accessToken).toBe('mock-jwt-token');
      expect(result.refreshToken).toBeDefined();
      expect(result.requiresPasswordChange).toBe(false);
    });

    it('should return setup token for valid temporary password', async () => {
      const user = createMockUserDoc({
        isTemporaryPassword: true,
        tempPasswordHash: 'hashed-temp',
        tempPasswordExpiresAt: new Date(Date.now() + 86400000),
      });
      mockUsersService.findByIdentifier.mockResolvedValue(user);
      mockedBcrypt.compare.mockResolvedValueOnce(true);

      const result = await service.login({ identifier: 'test@example.com', password: 'temp-password' });

      expect(result.requiresPasswordChange).toBe(true);
      expect(result.setupToken).toBeDefined();
    });

    it('should throw UnauthorizedAppException for expired temporary password', async () => {
      const user = createMockUserDoc({
        isTemporaryPassword: true,
        tempPasswordHash: 'hashed-temp',
        tempPasswordExpiresAt: new Date(Date.now() - 86400000),
      });
      mockUsersService.findByIdentifier.mockResolvedValue(user);
      mockedBcrypt.compare.mockResolvedValueOnce(true);

      await expect(service.login({ identifier: 'test@example.com', password: 'temp-password' })).rejects.toThrow(
        UnauthorizedAppException,
      );
    });

    it('should throw UnauthorizedAppException for invalid credentials', async () => {
      mockedBcrypt.compare.mockResolvedValue(false);

      await expect(service.login({ identifier: 'test@example.com', password: 'wrong' })).rejects.toThrow(
        UnauthorizedAppException,
      );
    });

    it('should throw ForbiddenAppException for revoked account', async () => {
      const user = createMockUserDoc({ account: { isAccessRevoked: true, hasAppAccess: true, status: AccountStatus.REVOKED } });
      mockUsersService.findByIdentifier.mockResolvedValue(user);

      await expect(service.login({ identifier: 'test@example.com', password: 'password' })).rejects.toThrow(
        ForbiddenAppException,
      );
    });

    it('should throw ForbiddenAppException for no app access', async () => {
      const user = createMockUserDoc({ account: { hasAppAccess: false, isAccessRevoked: false, status: AccountStatus.PENDING_ACTIVATION } });
      mockUsersService.findByIdentifier.mockResolvedValue(user);

      await expect(service.login({ identifier: 'test@example.com', password: 'password' })).rejects.toThrow(
        ForbiddenAppException,
      );
    });

    it('should throw UnauthorizedAppException for non-existent user', async () => {
      mockUsersService.findByIdentifier.mockResolvedValue(null);

      await expect(service.login({ identifier: 'unknown@example.com', password: 'password' })).rejects.toThrow(
        UnauthorizedAppException,
      );
    });
  });

  describe('completeSetup', () => {
    it('should set permanent password and return tokens', async () => {
      const user = createMockUserDoc({
        isTemporaryPassword: true,
        tempPasswordHash: 'hashed-temp',
      });
      mockUsersService.findById.mockResolvedValue(user);
      mockedBcrypt.hash.mockResolvedValue('new-hashed-password');

      const result = await service.completeSetup(user._id.toString(), { newPassword: 'new-password' } as any);

      expect(user.passwordHash).toBe('new-hashed-password');
      expect(user.tempPasswordHash).toBeUndefined();
      expect(user.isTemporaryPassword).toBe(false);
      expect(user.account.status).toBe(AccountStatus.ACTIVE);
      expect(result.accessToken).toBe('mock-jwt-token');
      expect(result.refreshToken).toBeDefined();
    });

    it('should throw UnauthorizedAppException for non-existent user', async () => {
      mockUsersService.findById.mockResolvedValue(null);

      await expect(service.completeSetup('invalid-id', { newPassword: 'new-password' } as any)).rejects.toThrow(
        UnauthorizedAppException,
      );
    });
  });

  describe('refresh', () => {
    it('should rotate refresh token and return new access token', async () => {
      const storedToken = {
        _id: new Types.ObjectId(),
        userId: mockUserDoc._id,
        tokenHash: 'token-hash',
        expiresAt: new Date(Date.now() + 86400000),
        isRevoked: false,
        replacedByTokenHash: undefined,
        save: jest.fn().mockResolvedValue(undefined),
      };
      mockRefreshTokenModel.findOne.mockResolvedValue(storedToken);
      mockUsersService.findById.mockResolvedValue(mockUserDoc);

      const result = await service.refresh({ refreshToken: 'valid-refresh-token' } as any);

      expect(result.accessToken).toBe('mock-jwt-token');
      expect(result.refreshToken).toBeDefined();
      expect(storedToken.isRevoked).toBe(true);
      expect(mockRefreshTokenModel.create).toHaveBeenCalled();
    });

    it('should revoke all sessions on token reuse', async () => {
      const storedToken = {
        _id: new Types.ObjectId(),
        userId: mockUserDoc._id,
        tokenHash: 'token-hash',
        expiresAt: new Date(Date.now() + 86400000),
        isRevoked: true,
      };
      mockRefreshTokenModel.findOne.mockResolvedValue(storedToken);

      await expect(service.refresh({ refreshToken: 'reused-token' } as any)).rejects.toThrow(
        UnauthorizedAppException,
      );
      expect(mockRefreshTokenModel.updateMany).toHaveBeenCalledWith(
        { userId: mockUserDoc._id },
        { isRevoked: true },
      );
    });

    it('should throw UnauthorizedAppException for expired token', async () => {
      const storedToken = {
        _id: new Types.ObjectId(),
        userId: mockUserDoc._id,
        tokenHash: 'token-hash',
        expiresAt: new Date(Date.now() - 86400000),
        isRevoked: false,
      };
      mockRefreshTokenModel.findOne.mockResolvedValue(storedToken);

      await expect(service.refresh({ refreshToken: 'expired-token' } as any)).rejects.toThrow(
        UnauthorizedAppException,
      );
    });
  });

  describe('logout', () => {
    it('should revoke refresh token and update lastLogoutAt', async () => {
      const storedToken = {
        _id: new Types.ObjectId(),
        userId: mockUserDoc._id,
        tokenHash: 'token-hash',
        isRevoked: false,
        save: jest.fn().mockResolvedValue(undefined),
      };
      mockRefreshTokenModel.findOne.mockResolvedValue(storedToken);
      mockUsersService.update.mockResolvedValue(mockUserDoc);

      await service.logout({ refreshToken: 'token' } as any, undefined);

      expect(storedToken.isRevoked).toBe(true);
      expect(mockUsersService.update).toHaveBeenCalledWith(mockUserDoc._id.toString(), { lastLogoutAt: expect.any(Date) });
      expect(mockRefreshTokenModel.updateMany).toHaveBeenCalledWith(
        { userId: mockUserDoc._id.toString() },
        { isRevoked: true },
      );
    });

    it('should handle logout with only access token', async () => {
      mockJwtService.decode.mockReturnValue({ sub: mockUserDoc._id.toString() });
      mockUsersService.update.mockResolvedValue(mockUserDoc);

      await service.logout(undefined, 'Bearer access-token');

      expect(mockUsersService.update).toHaveBeenCalled();
      expect(mockRefreshTokenModel.updateMany).toHaveBeenCalled();
    });
  });

  describe('forgotPassword', () => {
    it('should always return success (anti-enumeration)', async () => {
      mockUsersService.findByIdentifier.mockResolvedValue(null);

      const result = await service.forgotPassword({ identifier: 'unknown@example.com' });

      expect(result.sent).toBe(true);
      expect(result.message).toContain('If an account matches');
    });

    it('should create reset token and send via WhatsApp/Email for existing user', async () => {
      const user = createMockUserDoc({ phoneNumber: '237693087159', email: 'test@example.com' });
      mockUsersService.findByIdentifier.mockResolvedValue(user);
      mockedBcrypt.hash.mockResolvedValue('hashed-otp');

      const result = await service.forgotPassword({ identifier: 'test@example.com' });

      expect(result.sent).toBe(true);
      expect(result.channel).toBe('whatsapp');
      expect(mockWhatsAppService.sendPasswordResetMessage).toHaveBeenCalled();
      expect(mockEmailService.sendPasswordResetEmail).toHaveBeenCalled();
      expect(mockPasswordResetModel.create).toHaveBeenCalled();
    });

    it('should invalidate existing pending tokens', async () => {
      const user = createMockUserDoc();
      mockUsersService.findByIdentifier.mockResolvedValue(user);

      await service.forgotPassword({ identifier: 'test@example.com' });

      expect(mockPasswordResetModel.updateMany).toHaveBeenCalledWith(
        { userId: user._id, used: false },
        { used: true },
      );
    });
  });

  describe('verifyResetCode', () => {
    it('should throw BadRequestAppException for non-existent user', async () => {
      mockUsersService.findByIdentifier.mockResolvedValue(null);

      await expect(service.verifyResetCode({ identifier: 'unknown@example.com', code: '123456' } as any)).rejects.toThrow(
        BadRequestAppException,
      );
    });

    it('should throw BadRequestAppException for invalid/expired reset record', async () => {
      const user = createMockUserDoc();
      mockUsersService.findByIdentifier.mockResolvedValue(user);
      mockPasswordResetModel.findOne.mockReturnValue({
        sort: jest.fn().mockResolvedValue(null),
      });

      await expect(service.verifyResetCode({ identifier: 'test@example.com', code: '123456' } as any)).rejects.toThrow(
        BadRequestAppException,
      );
    });

    it('should throw BadRequestAppException after 5 failed attempts', async () => {
      const user = createMockUserDoc();
      mockUsersService.findByIdentifier.mockResolvedValue(user);
      const resetRecord = {
        attempts: 5,
        used: false,
        expiresAt: new Date(Date.now() + 86400000),
        save: jest.fn().mockResolvedValue(undefined),
      };
      mockPasswordResetModel.findOne.mockReturnValue({
        sort: jest.fn().mockResolvedValue(resetRecord),
      });

      await expect(service.verifyResetCode({ identifier: 'test@example.com', code: '123456' } as any)).rejects.toThrow(
        BadRequestAppException,
      );
    });

    it('should return resetToken on successful verification', async () => {
      const user = createMockUserDoc();
      mockUsersService.findByIdentifier.mockResolvedValue(user);
      const resetRecord = {
        attempts: 0,
        used: false,
        expiresAt: new Date(Date.now() + 86400000),
        codeHash: 'hashed-code',
        save: jest.fn().mockResolvedValue(undefined),
      };
      mockPasswordResetModel.findOne.mockReturnValue({
        sort: jest.fn().mockResolvedValue(resetRecord),
      });
      mockedBcrypt.compare.mockResolvedValue(true);

      const result = await service.verifyResetCode({ identifier: 'test@example.com', code: '123456' } as any);

      expect(result.valid).toBe(true);
      expect(result.resetToken).toBeDefined();
      expect(resetRecord.resetToken).toBeDefined();
    });
  });

  describe('resetPassword', () => {
    it('should throw BadRequestAppException for invalid reset token', async () => {
      mockPasswordResetModel.findOne.mockResolvedValue(null);

      await expect(service.resetPassword({ resetToken: 'invalid', newPassword: 'new-password' } as any)).rejects.toThrow(
        BadRequestAppException,
      );
    });

    it('should reset password and revoke all sessions', async () => {
      const user = createMockUserDoc();
      const resetRecord = {
        userId: user._id,
        used: false,
        resetTokenExpiresAt: new Date(Date.now() + 86400000),
        save: jest.fn().mockResolvedValue(undefined),
      };
      mockPasswordResetModel.findOne.mockResolvedValue(resetRecord);
      mockUsersService.findById.mockResolvedValue(user);
      mockedBcrypt.hash.mockResolvedValue('new-hashed-password');

      const result = await service.resetPassword({ resetToken: 'valid-token', newPassword: 'new-password' } as any);

      expect(result.success).toBe(true);
      expect(user.passwordHash).toBe('new-hashed-password');
      expect(user.isTemporaryPassword).toBe(false);
      expect(resetRecord.used).toBe(true);
      expect(mockRefreshTokenModel.updateMany).toHaveBeenCalledWith(
        { userId: user._id },
        { isRevoked: true },
      );
    });
  });

  describe('changePassword', () => {
    it('should change password for authenticated user', async () => {
      const user = createMockUserDoc({ passwordHash: 'current-hash' });
      mockUsersService.findById.mockResolvedValue(user);
      mockedBcrypt.compare.mockResolvedValue(true);
      mockedBcrypt.hash.mockResolvedValue('new-hash');

      const result = await service.changePassword(user._id.toString(), {
        currentPassword: 'current',
        newPassword: 'new',
      } as any);

      expect(result.success).toBe(true);
      expect(user.passwordHash).toBe('new-hash');
      expect(mockNotificationsService.createNotification).toHaveBeenCalled();
    });

    it('should throw UnauthorizedAppException for non-existent user', async () => {
      mockUsersService.findById.mockResolvedValue(null);

      await expect(service.changePassword('invalid-id', { currentPassword: 'current', newPassword: 'new' } as any)).rejects.toThrow(
        UnauthorizedAppException,
      );
    });

    it('should throw BadRequestAppException for incorrect current password', async () => {
      const user = createMockUserDoc({ passwordHash: 'current-hash' });
      mockUsersService.findById.mockResolvedValue(user);
      mockedBcrypt.compare.mockResolvedValue(false);

      await expect(service.changePassword(user._id.toString(), { currentPassword: 'wrong', newPassword: 'new' } as any)).rejects.toThrow(
        BadRequestAppException,
      );
    });
  });
});