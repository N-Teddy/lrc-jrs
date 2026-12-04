import { ErrorCode } from '@jrs/shared';
import { Types } from 'mongoose';
import { PasswordResetTokenService } from './password-reset-token.service';
import { SecretType } from './token.types';

describe('PasswordResetTokenService', () => {
  const model = {
    updateMany: jest.fn(),
    create: jest.fn(),
    findOne: jest.fn(),
  };
  const tokens = {
    hashSecret: jest.fn(),
    matchesSecret: jest.fn(),
    generateOpaqueToken: jest.fn(),
  };
  let service: PasswordResetTokenService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PasswordResetTokenService(model as never, tokens as never);
  });

  it('invalidates old codes before creating a newly hashed code', async () => {
    const userId = new Types.ObjectId();
    tokens.hashSecret.mockResolvedValue('code-hash');
    model.updateMany.mockResolvedValue({ modifiedCount: 1 });
    model.create.mockResolvedValue({});

    await service.createCode(userId, '123456');

    expect(model.updateMany).toHaveBeenCalledWith(
      { userId, used: false },
      { used: true },
    );
    expect(model.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId, codeHash: 'code-hash', used: false }),
    );
    expect(tokens.hashSecret).toHaveBeenCalledWith('123456', SecretType.OTP);
  });

  it('counts an incorrect attempt and owns the verification exception', async () => {
    const record = { attempts: 0, codeHash: 'hash', save: jest.fn() };
    model.findOne.mockReturnValue({
      sort: jest.fn().mockResolvedValue(record),
    });
    tokens.matchesSecret.mockResolvedValue(false);

    await expect(
      service.verifyCode(new Types.ObjectId(), 'wrong'),
    ).rejects.toMatchObject({
      errorCode: ErrorCode.AUTH_INVALID_VERIFICATION_CODE,
    });
    expect(record.attempts).toBe(1);
    expect(record.save).toHaveBeenCalled();
  });

  it('issues and persists a one-time reset token after a valid code', async () => {
    const record = { attempts: 0, codeHash: 'hash', save: jest.fn() };
    model.findOne.mockReturnValue({
      sort: jest.fn().mockResolvedValue(record),
    });
    tokens.matchesSecret.mockResolvedValue(true);
    tokens.generateOpaqueToken.mockReturnValue('reset-token');

    await expect(
      service.verifyCode(new Types.ObjectId(), '123456'),
    ).resolves.toBe('reset-token');
    expect(record).toMatchObject({
      attempts: 1,
      resetToken: 'reset-token',
      resetTokenExpiresAt: expect.any(Date),
    });
  });

  it('rejects an expired or already consumed reset session', async () => {
    model.findOne.mockResolvedValue(null);
    await expect(service.requireValid('invalid')).rejects.toMatchObject({
      errorCode: ErrorCode.AUTH_RESET_SESSION_INVALID,
    });
  });
});
