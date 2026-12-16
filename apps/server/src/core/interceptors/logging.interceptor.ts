import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { routePath } from '../utils/route-path.util';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const ctx = context.switchToHttp();
    const req = ctx.getRequest<Request>();
    const method = req.method;
    const path = routePath(req);
    const url = path ? `${req.baseUrl}${path}` : 'unmatched';
    const startTime = Date.now();

    return next.handle().pipe(
      tap(() => {
        const res = ctx.getResponse<Response>();
        const statusCode = res.statusCode;
        const duration = Date.now() - startTime;
        this.logger.log(`[${method}] ${url} ${statusCode} - ${duration}ms`);
      }),
    );
  }
}
