import { createHash } from 'node:crypto';
import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';

type Bucket = { startedAt: number; count: number };
type LimitedRequest = Request & {
  body?: Record<string, unknown>;
  params?: Record<string, string>;
};

const WINDOW_MS = 60_000;
const MAX_PER_IP = 20;
const MAX_PER_ACCOUNT = 6;

@Injectable()
export class PublicAuthRateLimitGuard implements CanActivate {
  private static readonly buckets = new Map<string, Bucket>();

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<LimitedRequest>();
    const target = this.getTarget(request);
    if (!target) return true;

    const now = Date.now();
    const ip = request.ip || request.socket.remoteAddress || 'unknown';
    const account = this.getAccount(request);
    this.consume(`${target}:ip:${ip}`, MAX_PER_IP, now);
    if (account) {
      const digest = createHash('sha256')
        .update(account.trim().toLowerCase())
        .digest('hex');
      this.consume(`${target}:account:${digest}`, MAX_PER_ACCOUNT, now);
    }
    this.prune(now);
    return true;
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

  private consume(key: string, limit: number, now: number): void {
    let bucket = PublicAuthRateLimitGuard.buckets.get(key);
    if (!bucket || now - bucket.startedAt >= WINDOW_MS) {
      bucket = { startedAt: now, count: 0 };
      PublicAuthRateLimitGuard.buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > limit) {
      throw new HttpException(
        'Too many requests. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private prune(now: number): void {
    if (PublicAuthRateLimitGuard.buckets.size < 10_000) return;
    for (const [key, bucket] of PublicAuthRateLimitGuard.buckets) {
      if (now - bucket.startedAt >= WINDOW_MS) {
        PublicAuthRateLimitGuard.buckets.delete(key);
      }
    }
  }
}
