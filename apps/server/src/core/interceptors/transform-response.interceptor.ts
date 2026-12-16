import { isOperationResult } from '@jrs/shared';
import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable()
export class TransformResponseInterceptor
  implements NestInterceptor<unknown, unknown>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler<unknown>,
  ): Observable<unknown> {
    const response = context.switchToHttp().getResponse<Response>();
    const statusCode = response.statusCode;

    return next.handle().pipe(
      map((resData) => {
        // Controllers that own the raw response (streams/downloads) must not be
        // wrapped after they have already sent headers.
        if (response.headersSent) {
          return resData;
        }

        if (isOperationResult(resData)) {
          return {
            success: true,
            statusCode,
            successCode: resData.successCode,
            data: resData.data,
            ...(resData.meta ? { meta: resData.meta } : {}),
            timestamp: new Date().toISOString(),
          };
        }

        // If handler already prepared pagination meta or message
        if (
          resData &&
          typeof resData === 'object' &&
          'data' in resData &&
          ('meta' in resData || 'message' in resData)
        ) {
          const legacyResult = resData as {
            data: unknown;
            meta?: unknown;
          };
          return {
            success: true,
            statusCode,
            data: legacyResult.data,
            meta: legacyResult.meta,
            timestamp: new Date().toISOString(),
          };
        }

        return {
          success: true,
          statusCode,
          data: resData,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }
}
