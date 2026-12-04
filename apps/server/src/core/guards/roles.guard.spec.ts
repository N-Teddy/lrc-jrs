import { UserRole } from '@jrs/shared';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type {
  AccessPolicy,
  AuthorizedRequest,
} from '../access/access-policy.types';
import { ResourceTownResolverService } from '../access/resource-town-resolver.service';
import { ForbiddenAppException } from '../exceptions/app.exception';
import { RolesGuard } from './roles.guard';

describe('RolesGuard access policy', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const resolver = {
    canonicalizeTown: jest.fn(async (value) => String(value)),
    resolve: jest.fn(),
  };
  let guard: RolesGuard;

  const contextFor = (
    request: AuthorizedRequest,
    policy: AccessPolicy,
  ): ExecutionContext => {
    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === 'accessPolicy' ? policy : undefined,
    );
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  };

  const user = (role: UserRole, homeTownId = 'town-a') => ({
    id: 'user-1',
    fullName: 'Test User',
    role,
    homeTownId,
    account: {
      hasAppAccess: true,
      isAccessRevoked: false,
      allowedReadTownIds: ['town-b'],
    },
  });

  beforeEach(() => {
    jest.clearAllMocks();
    guard = new RolesGuard(
      reflector as unknown as Reflector,
      resolver as unknown as ResourceTownResolverService,
    );
  });

  it('allows AP cross-town writes and attaches normalized scope', async () => {
    const request: AuthorizedRequest = {
      method: 'PATCH',
      user: user(UserRole.AP),
      body: { townId: 'town-b' },
    };
    await expect(
      guard.canActivate(
        contextFor(request, {
          action: 'write',
          town: { source: 'body', key: 'townId' },
        }),
      ),
    ).resolves.toBe(true);
    expect(request.accessScope).toEqual({ action: 'write', townId: 'town-b' });
  });

  it('allows PC cross-town reads but rejects cross-town writes', async () => {
    const readRequest: AuthorizedRequest = {
      method: 'GET',
      user: user(UserRole.PC),
      query: { townId: 'town-b' },
    };
    await expect(
      guard.canActivate(
        contextFor(readRequest, {
          action: 'read',
          town: { source: 'query', key: 'townId' },
        }),
      ),
    ).resolves.toBe(true);

    const writeRequest = { ...readRequest, method: 'PATCH' };
    await expect(
      guard.canActivate(
        contextFor(writeRequest, {
          action: 'write',
          town: { source: 'query', key: 'townId' },
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenAppException);
  });

  it('limits members to allow-listed reads and rejects every write', async () => {
    const request: AuthorizedRequest = {
      method: 'GET',
      user: user(UserRole.MEMBER),
      query: { townId: 'town-b' },
    };
    await expect(
      guard.canActivate(
        contextFor(request, {
          action: 'read',
          town: { source: 'query', key: 'townId' },
        }),
      ),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(
        contextFor({ ...request, method: 'POST' }, { action: 'write' }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenAppException);
  });

  it('resolves resource-owned towns before applying policy', async () => {
    resolver.resolve.mockResolvedValue('town-a');
    const request: AuthorizedRequest = {
      method: 'PATCH',
      user: user(UserRole.PC),
      params: { id: 'member-1' },
    };
    await expect(
      guard.canActivate(
        contextFor(request, {
          action: 'write',
          resource: { type: 'member', param: 'id' },
        }),
      ),
    ).resolves.toBe(true);
    expect(resolver.resolve).toHaveBeenCalledWith('member', 'member-1');
  });

  it('rejects missing and revoked users before controller execution', async () => {
    await expect(
      guard.canActivate(contextFor({ method: 'GET' }, { action: 'read' })),
    ).rejects.toBeInstanceOf(ForbiddenAppException);

    const revoked = user(UserRole.AP);
    revoked.account.isAccessRevoked = true;
    await expect(
      guard.canActivate(
        contextFor({ method: 'GET', user: revoked }, { action: 'read' }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenAppException);
  });

  it('extracts a town from headers and canonicalizes it', async () => {
    resolver.canonicalizeTown.mockResolvedValue('canonical-town');
    const request: AuthorizedRequest = {
      method: 'GET',
      user: user(UserRole.PC),
      headers: { 'x-town-id': 'town-code' },
    };
    await guard.canActivate(
      contextFor(request, {
        action: 'read',
        town: { source: 'header', key: 'x-town-id' },
      }),
    );
    expect(resolver.canonicalizeTown).toHaveBeenCalledWith('town-code');
    expect(request.accessScope?.townId).toBe('canonical-town');
  });

  it('rejects a member read outside home and allow-listed towns', async () => {
    const request: AuthorizedRequest = {
      method: 'GET',
      user: user(UserRole.MEMBER),
      query: { townId: 'town-c' },
    };
    await expect(
      guard.canActivate(
        contextFor(request, {
          action: 'read',
          town: { source: 'query', key: 'townId' },
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenAppException);
  });
});
