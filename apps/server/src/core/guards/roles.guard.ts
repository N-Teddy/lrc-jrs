import { ErrorCode, UserRole } from '@jrs/shared';
import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type {
  AccessAction,
  AccessPolicy,
  AuthorizedRequest,
  TownSource,
} from '../access/access-policy.types';
import { ResourceTownResolverService } from '../access/resource-town-resolver.service';
import { ACCESS_POLICY_KEY } from '../decorators/authorize.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { TOWN_SCOPE_KEY } from '../decorators/town-scope.decorator';
import { ForbiddenAppException } from '../exceptions/app.exception';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly townResolver: ResourceTownResolverService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const policy = this.reflector.getAllAndOverride<AccessPolicy>(
      ACCESS_POLICY_KEY,
      [context.getHandler(), context.getClass()],
    );
    const legacyRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    const legacyTownKey = this.reflector.getAllAndOverride<string>(
      TOWN_SCOPE_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!policy && !legacyRoles?.length && !legacyTownKey) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthorizedRequest>();
    const user = request.user;
    if (!user || user.account?.isAccessRevoked) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }

    const roles = policy?.roles ?? legacyRoles;
    if (roles?.length && !roles.includes(user.role)) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }

    const action =
      policy?.action ??
      (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method.toUpperCase())
        ? 'write'
        : 'read');
    let targetTown: unknown;
    if (policy?.town) {
      targetTown = this.readTown(request, policy.town.source, policy.town.key);
    } else if (legacyTownKey) {
      targetTown =
        request.params?.[legacyTownKey] ??
        request.query?.[legacyTownKey] ??
        request.body?.[legacyTownKey] ??
        request.headers?.['x-town-id'];
    }
    if (policy?.resource) {
      const resourceId = String(request.params?.[policy.resource.param] ?? '');
      targetTown = await this.townResolver.resolve(
        policy.resource.type,
        resourceId,
      );
    }
    targetTown ??= user.homeTownId;
    const townId = targetTown
      ? await this.townResolver.canonicalizeTown(targetTown)
      : undefined;
    this.assertTownAccess(user, townId, action);
    request.accessScope = { action, townId };
    return true;
  }

  private readTown(
    request: AuthorizedRequest,
    source: TownSource,
    key: string,
  ): unknown {
    return (
      request[
        source === 'param' ? 'params' : source === 'header' ? 'headers' : source
      ]?.[key] ??
      (key === 'townId' || key === 'homeTownId'
        ? request.headers?.['x-town-id']
        : undefined)
    );
  }

  private assertTownAccess(
    user: NonNullable<AuthorizedRequest['user']>,
    townId: string | undefined,
    action: AccessAction,
  ): void {
    if (!townId || user.role === UserRole.AP) return;
    const isHomeTown = String(user.homeTownId) === townId;
    if (user.role === UserRole.PC) {
      if (action === 'write' && !isHomeTown) {
        throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
      }
      return;
    }
    if (
      user.role !== UserRole.MEMBER ||
      !user.account?.hasAppAccess ||
      action === 'write'
    ) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }
    const allowed = new Set([
      String(user.homeTownId),
      ...(user.account.allowedReadTownIds ?? []).map(String),
    ]);
    if (!allowed.has(townId)) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }
  }
}
