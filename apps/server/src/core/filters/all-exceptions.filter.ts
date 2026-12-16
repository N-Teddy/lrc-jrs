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
import { routePath } from '../utils/route-path.util';

const DUPLICATE_KEY = 11000;

interface ClientError {
  status: HttpStatus;
  errorCode: ErrorCode;
  message: string;
}

/** Database errors caused by what the client sent. */
function asClientError(exception: unknown): ClientError | undefined {
  const { name, code } = (exception ?? {}) as { name?: string; code?: unknown };
  if (name === 'CastError') {
    return {
      status: HttpStatus.BAD_REQUEST,
      errorCode: ErrorCode.BAD_REQUEST,
      message: 'A value has the wrong format',
    };
  }
  if (name === 'ValidationError') {
    return {
      status: HttpStatus.BAD_REQUEST,
      errorCode: ErrorCode.VALIDATION_FAILED,
      message: 'Some values are missing or invalid',
    };
  }
  if (code === DUPLICATE_KEY) {
    return {
      status: HttpStatus.CONFLICT,
      errorCode: ErrorCode.CONFLICT,
      message: 'This value is already used',
    };
  }
  return undefined;
}

/**
 * The error type and where it happened. Never the message: it can hold personal
 * data such as a phone number.
 */
function describe(exception: unknown): { type: string; trace: string } {
  if (!(exception instanceof Error)) {
    return { type: typeof exception, trace: '' };
  }
  const lines = (exception.stack ?? '').split('\n');
  return {
    type: exception.name,
    trace: lines.filter((line) => /^\s+at /.test(line)).join('\n'),
  };
}

@Injectable()
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('AllExceptions');

  constructor(private readonly appConfig: AppConfigService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const path = routePath(request) ?? 'unmatched';
    const { type, trace } = describe(exception);
    const clientError = asClientError(exception);

    if (clientError) {
      this.logger.warn(`${type} at [${request.method}] ${path}\n${trace}`);
    } else {
      this.logger.error(`${type} at [${request.method}] ${path}`, trace);

      // Report unhandled backend crash to Sentry
      SentryService.captureException(exception, {
        method: request.method,
        path,
      });
    }

    const errorPayload: ApiErrorResponse = {
      success: false,
      statusCode: clientError?.status ?? HttpStatus.INTERNAL_SERVER_ERROR,
      errorCode: clientError?.errorCode ?? ErrorCode.INTERNAL_SERVER_ERROR,
      error: clientError ? type : 'InternalServerError',
      message: clientError?.message ?? this.internalMessage(exception),
      path,
      timestamp: new Date().toISOString(),
    };

    response.status(errorPayload.statusCode).json(errorPayload);
  }

  private internalMessage(exception: unknown): string {
    const hidden = this.appConfig.app.nodeEnv === 'production';
    return exception instanceof Error && !hidden
      ? exception.message
      : 'Internal server error';
  }
}
