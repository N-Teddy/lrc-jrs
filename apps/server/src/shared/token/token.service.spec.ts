import { ErrorCode, UserRole } from '@jrs/shared';
import { UnauthorizedAppException } from '../../core/exceptions/app.exception';
import { TokenService } from './token.service';
import { TokenType } from './token.types';

describe('TokenService', () => {
  const jwt = {
    sign: jest.fn((payload) => payload),
    verify: jest.fn(),
    decode: jest.fn(),
  };
  const config = { jwt: { expiresIn: '7d' } };
  const refreshTokens = {
    create: jest.fn(),
    findOne: jest.fn(),
    updateOne: jest.fn(),
    updateMany: jest.fn(),
  };
  let service: TokenService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new TokenService(
      jwt as never,
      config as never,
      refreshTokens as never,
    );
  });

  it('marks access and setup JWTs with distinct purposes', () => {
    expect(
      service.generateToken(TokenType.ACCESS, {
        id: 'user-1',
        role: UserRole.PC,
        homeTownId: 'town-1',
      }),
    ).toMatchObject({ purpose: 'access', sub: 'user-1' });
    expect(
      service.generateToken(TokenType.SETUP, { userId: 'user-1' }),
    ).toMatchObject({
      purpose: 'setup',
      sub: 'user-1',
    });
  });

  it('asserts a secret match and owns the failure exception', async () => {
    jest.spyOn(service, 'matchesSecret').mockResolvedValue(false);
    await expect(
      service.assertSecretMatches('wrong', 'hash'),
    ).rejects.toMatchObject({
      errorCode: ErrorCode.AUTH_INVALID_CREDENTIALS,
    });
    await expect(
      service.assertSecretMatches('wrong', 'hash'),
    ).rejects.toBeInstanceOf(UnauthorizedAppException);
  });

  it('revokes all refresh tokens for a user', async () => {
    refreshTokens.updateMany.mockResolvedValue({ modifiedCount: 2 });
    await service.revokeAllForUser('507f1f77bcf86cd799439011');
    expect(refreshTokens.updateMany).toHaveBeenCalledWith(
      { userId: expect.anything() },
      { isRevoked: true },
    );
  });
});
