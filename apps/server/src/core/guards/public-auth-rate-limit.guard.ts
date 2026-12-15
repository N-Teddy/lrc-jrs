import { createHash } from 'node:crypto';
import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Request } from 'express';
import { PublicRateLimitService } from '../rate-limit/public-rate-limit.service';

type LimitedRequest = Request & {
  body?: Record<string, unknown>;
  params?: Record<string, string>;
};

const MAX_PER_IP = 20;
const MAX_PER_ACCOUNT = 6;

@Injectable()
export class PublicAuthRateLimitGuard implements CanActivate {
  constructor(private readonly rateLimits: PublicRateLimitService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<LimitedRequest>();
    const target = this.getTarget(request);
    if (!target) return true;

    const ip = request.ip || request.socket.remoteAddress || 'unknown';
    const account = this.getAccount(request);
    try {
      if (
        !(await this.rateLimits.consume(
          `${target}:ip:${this.digest(ip)}`,
          MAX_PER_IP,
        ))
      ) {
        this.throwTooManyRequests();
      }
      if (
        account &&
        !(await this.rateLimits.consume(
          `${target}:account:${this.digest(account.trim().toLowerCase())}`,
          MAX_PER_ACCOUNT,
        ))
      ) {
        this.throwTooManyRequests();
      }
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException(
        'Request protection is temporarily unavailable. Please try again.',
      );
    }
    return true;
  }

  private digest(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  private getTarget(request: LimitedRequest): string | undefined {
    const method = request.method.toUpperCase();
    const path = request.path.replace(/^\/api\//, '/');
    if (method === 'POST' && path === '/auth/login') return 'login';
    if (
      method === 'POST' &&
      [
        '/auth/forgot-password',
        '/auth/verify-reset-code',
        '/auth/reset-password',
      ].includes(path)
    ) {
      return path.slice('/auth/'.length);
    }
    if (method === 'POST' && /^\/public\/registration\/[^/]+$/.test(path)) {
      return 'registration';
    }
    return undefined;
  }

  private getAccount(request: LimitedRequest): string | undefined {
    const body = request.body ?? {};
    const identifier = body.identifier ?? body.email ?? body.phoneNumber;
    if (typeof identifier === 'string' && identifier.trim()) return identifier;
    const token = request.params?.token;
    if (typeof token === 'string' && token) return token;
    const resetToken = body.resetToken;
    return typeof resetToken === 'string' && resetToken
      ? resetToken
      : undefined;
  }

  private throwTooManyRequests(): never {
    throw new HttpException(
      'Too many requests. Please try again later.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
