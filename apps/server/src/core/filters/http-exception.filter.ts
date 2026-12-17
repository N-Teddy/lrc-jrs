import { type ApiErrorResponse, ErrorCode } from '@jrs/shared';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
  Logger,
  HttpException as NestHttpException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { SentryService } from '../sentry/sentry.service';
import { routePath } from '../utils/route-path.util';

/** Codes for errors that Nest or a library threw without one of ours. */
const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.UNAUTHORIZED]: ErrorCode.UNAUTHORIZED,
  [HttpStatus.FORBIDDEN]: ErrorCode.FORBIDDEN,
  [HttpStatus.NOT_FOUND]: ErrorCode.NOT_FOUND,
  [HttpStatus.CONFLICT]: ErrorCode.CONFLICT,
  [HttpStatus.PAYLOAD_TOO_LARGE]: ErrorCode.FILE_TOO_LARGE,
  [HttpStatus.TOO_MANY_REQUESTS]: ErrorCode.TOO_MANY_REQUESTS,
};

/**
 * Multer reports too many files with a plain message. Its wording changed
 * between releases ("Unexpected field" became "Unexpected file field").
 */
const TOO_MANY_FILES_MESSAGES = [
  'Too many files',
  'Unexpected field',
  'Unexpected file field',
];

function multerErrorCode(message: string | string[]): ErrorCode | undefined {
  const text = Array.isArray(message) ? message.join(' ') : message;
  return TOO_MANY_FILES_MESSAGES.some((prefix) => text.startsWith(prefix))
    ? ErrorCode.TOO_MANY_FILES
    : undefined;
}

@Catch(NestHttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpException');

  catch(exception: NestHttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const path = routePath(request) ?? 'unmatched';
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    let errorMessage: string | string[] = exception.message;
    let errorName = exception.name;
    let errorCode: string | undefined;
    let details: Record<string, unknown> | undefined;

    if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      const resObj = exceptionResponse as Record<string, unknown>;
      if (resObj.message) {
        errorMessage = resObj.message as string | string[];
      }
      if (resObj.error) {
        errorName = String(resObj.error);
      }
      if (resObj.errorCode) {
        errorCode = String(resObj.errorCode);
      }
      if (resObj.params || resObj.details) {
        details = {
          ...(resObj.params as Record<string, unknown>),
          ...(resObj.details as Record<string, unknown>),
        };
      }
    }

    if (status === HttpStatus.BAD_REQUEST) {
      errorCode ??= multerErrorCode(errorMessage);
    }
    errorCode ??=
      CODE_BY_STATUS[status] ??
      (status < HttpStatus.INTERNAL_SERVER_ERROR
        ? ErrorCode.BAD_REQUEST
        : ErrorCode.INTERNAL_SERVER_ERROR);

    const errorPayload: ApiErrorResponse = {
      success: false,
      statusCode: status,
      errorCode,
      error: errorName,
      message: errorMessage,
      details,
      path,
      timestamp: new Date().toISOString(),
    };

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `[${request.method}] ${path} - ${status} (${errorCode})`,
      );

      // Report internal server errors (500+) to Sentry
      SentryService.captureException(exception, {
        method: request.method,
        path,
        extra: {
          errorCode,
          errorName,
        },
      });
    } else {
      this.logger.warn(
        `[${request.method}] ${path} - ${status} (${errorCode})`,
      );
    }

    response.status(status).json(errorPayload);
  }
}
