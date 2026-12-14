import { type ApiErrorResponse, ErrorCode } from '@jrs/shared';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AppConfigService } from '../../core/config/config.service';
import { SentryService } from '../sentry/sentry.service';

@Injectable()
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('AllExceptions');

  constructor(private readonly appConfig: AppConfigService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorName = 'InternalServerError';
    const message =
      exception instanceof Error
        ? exception.message
        : 'An unexpected internal server error occurred';

    if (exception && typeof exception === 'object' && 'name' in exception) {
      if ((exception as Error).name === 'ValidationError') {
        status = HttpStatus.BAD_REQUEST;
        errorName = 'ValidationError';
      }
    }

    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `Unhandled error at [${request.method}] ${request.route?.path ?? 'unmatched'}`,
      );

      // Report unhandled backend crash to Sentry
      SentryService.captureException(exception, {
        method: request.method,
        path: request.route?.path ?? 'unmatched',
      });
    } else {
      this.logger.warn(
        `Mongoose validation error at [${request.method}] ${request.route?.path ?? 'unmatched'}`,
      );
    }

    const errorPayload: ApiErrorResponse = {
      success: false,
      statusCode: status,
      errorCode: ErrorCode.INTERNAL_SERVER_ERROR,
      error: errorName,
      message:
        status === HttpStatus.INTERNAL_SERVER_ERROR &&
        this.appConfig.app.nodeEnv === 'production'
          ? 'Internal server error'
          : message,
      path: request.route?.path ?? 'unmatched',
      timestamp: new Date().toISOString(),
    };

    response.status(status).json(errorPayload);
  }
}
