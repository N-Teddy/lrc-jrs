import { ErrorCode, type SuccessCode } from '@jrs/shared';
import axios from 'axios';
import { ApiError } from '../http/api-error';
import { i18n } from '../i18n/i18n';
import { toast } from '../toast/toast.context';

export interface HandleErrorOptions {
  silent?: boolean;
  customMessage?: string;
  duration?: number;
  title?: string;
}

export interface ExtractedErrorInfo {
  statusCode: number;
  errorCode?: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ErrorReportContext {
  componentStack?: string;
  screen?: string;
  userId?: string;
  userRole?: string;
  townHub?: string;
  details?: Record<string, unknown>;
  statusCode?: number;
  errorCode?: string;
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
}

export type ErrorReporter = (
  error: unknown,
  context?: ErrorReportContext,
) => void;

// biome-ignore lint/complexity/noStaticOnlyClass: Centralized static utility service
export class ErrorService {
  private static lastNetworkErrorTime = 0;
  private static readonly NETWORK_ERROR_THROTTLE_MS = 6000;
  private static reporters: ErrorReporter[] = [];

  /**
   * Register a telemetry or error tracking reporter callback (e.g. Sentry)
   */
  static registerReporter(reporter: ErrorReporter): () => void {
    ErrorService.reporters.push(reporter);
    return () => {
      ErrorService.reporters = ErrorService.reporters.filter(
        (r) => r !== reporter,
      );
    };
  }

  /**
   * Dispatches an error with context to all registered telemetry reporters
   */
  static reportError(error: unknown, context?: ErrorReportContext): void {
    for (const reporter of ErrorService.reporters) {
      try {
        reporter(error, context);
      } catch (err) {
        console.warn('[ErrorService] Error reporter failed:', err);
      }
    }
  }

  /**
   * Reset the network error throttle window (e.g. when network requests resume successfully)
   */
  static resetNetworkErrorThrottle(): void {
    ErrorService.lastNetworkErrorTime = 0;
  }

  /**
   * Determine if an error message or code represents an unhandled network or connectivity failure
   */
  static isRawNetworkError(message?: string, errorCode?: string): boolean {
    if (errorCode === ErrorCode.NETWORK_ERROR || errorCode === 'ERR_NETWORK') {
      return true;
    }
    if (!message) return false;
    const lower = message.toLowerCase();
    return (
      lower.includes('network error') ||
      lower.includes('err_network') ||
      lower.includes('failed to fetch') ||
      lower.includes('network request failed') ||
      lower.includes('econnrefused') ||
      lower.includes('etimedout') ||
      lower.includes('timeout of') ||
      lower.includes('econnaborted') ||
      lower.includes('unknown network error')
    );
  }

  /**
   * Determine if an error represents an internal server crash or 500 status code
   */
  static isRawServerError(message?: string, statusCode?: number): boolean {
    if (statusCode && statusCode >= 500) return true;
    if (!message) return false;
    const lower = message.toLowerCase();
    return (
      lower.includes('request failed with status code 500') ||
      lower.includes('internal server error') ||
      lower.includes('err_internal_server') ||
      lower.includes('cannot post') ||
      lower.includes('cannot get') ||
      lower.includes('cannot patch') ||
      lower.includes('cannot put') ||
      lower.includes('cannot delete') ||
      lower.includes('cast to objectid') ||
      lower.includes('duplicate key') ||
      lower.includes('e11000') ||
      lower.includes('syntaxerror') ||
      lower.includes('typeerror') ||
      lower.includes('referenceerror') ||
      lower.includes('rangeerror')
    );
  }

  /**
   * Determine if an error message represents developer validation or technical schema jargon
   */
  static isTechnicalOrValidationJargon(message?: string): boolean {
    if (!message) return false;
    const lower = message.toLowerCase();
    return (
      lower.includes('should not exist') ||
      lower.includes('must be a') ||
      lower.includes('must be an') ||
      lower.includes('must be valid') ||
      lower.includes('should not be empty') ||
      lower.includes('cannot be empty') ||
      lower.includes('must not be empty') ||
      lower.includes('each value in') ||
      lower.includes('is not a valid') ||
      lower.includes('validation failed') ||
      lower.includes('bad request') ||
      lower.includes('dto') ||
      lower.includes('property ')
    );
  }

  /**
   * Extract normalized error code, message, and details from any error object
   */
  static extractErrorInfo(error: unknown): ExtractedErrorInfo {
    if (error instanceof ApiError) {
      let code = error.errorCode;
      if (!code && ErrorService.isRawNetworkError(error.message, code)) {
        code = ErrorCode.NETWORK_ERROR;
      } else if (
        !code &&
        ErrorService.isRawServerError(error.message, error.statusCode)
      ) {
        code = ErrorCode.INTERNAL_SERVER_ERROR;
      }
      return {
        statusCode: error.statusCode,
        errorCode: code,
        message: error.message,
        details: error.details,
      };
    }

    if (axios.isAxiosError(error)) {
      const data = error.response?.data as
        | {
            errorCode?: string;
            message?: string | string[];
            details?: Record<string, unknown>;
          }
        | undefined;

      const rawMsg = data?.message;
      const message = Array.isArray(rawMsg)
        ? rawMsg.join(', ')
        : rawMsg || error.message || 'Unknown network error';

      const isNetwork =
        !error.response ||
        error.code === 'ERR_NETWORK' ||
        error.code === 'ECONNABORTED' ||
        error.code === 'ETIMEDOUT' ||
        ErrorService.isRawNetworkError(message, data?.errorCode);

      const statusCode = error.response?.status || (isNetwork ? 0 : 500);
      const isServerCrash = !isNetwork && statusCode >= 500;

      const errorCode =
        data?.errorCode ||
        (isNetwork
          ? ErrorCode.NETWORK_ERROR
          : isServerCrash
            ? ErrorCode.INTERNAL_SERVER_ERROR
            : undefined);

      return {
        statusCode,
        errorCode,
        message,
        details: data?.details,
      };
    }

    if (error instanceof Error) {
      const isNetwork = ErrorService.isRawNetworkError(error.message);
      return {
        statusCode: isNetwork ? 0 : 500,
        errorCode: isNetwork
          ? ErrorCode.NETWORK_ERROR
          : ErrorCode.INTERNAL_SERVER_ERROR,
        message: error.message,
      };
    }

    if (typeof error === 'string') {
      const isNetwork = ErrorService.isRawNetworkError(error);
      return {
        statusCode: isNetwork ? 0 : 400,
        errorCode: isNetwork ? ErrorCode.NETWORK_ERROR : undefined,
        message: error,
      };
    }

    return {
      statusCode: 500,
      errorCode: ErrorCode.INTERNAL_SERVER_ERROR,
      message: 'An unexpected error occurred',
    };
  }

  /**
   * No answer came back. Offline, the Internet connection is the cause;
   * online, the server is down or refuses this app (CORS), which only an
   * administrator can fix.
   */
  private static networkErrorText(): string {
    const isOnline =
      typeof navigator !== 'undefined' && navigator.onLine === true;
    return isOnline
      ? i18n.t('errors:ERR_SERVER_UNREACHABLE', {
          defaultValue:
            'The server cannot be reached or does not accept this app. Contact the administrator.',
        })
      : i18n.t(`errors:${ErrorCode.NETWORK_ERROR}`, {
          defaultValue:
            'Network connection error. Please verify your internet connection.',
        });
  }

  /**
   * The text of an error in the current language, with no toast and no
   * report. Safe to call while rendering, so a language change shows at once.
   */
  static localize(error: unknown): string {
    const { statusCode, errorCode, message, details } =
      ErrorService.extractErrorInfo(error);

    let localizedMessage: string | undefined;
    let hasErrorCodeTranslation = false;

    if (errorCode === ErrorCode.NETWORK_ERROR) {
      return ErrorService.networkErrorText();
    }

    if (errorCode) {
      // Look up translation in errors namespace
      const key = `errors:${errorCode}`;
      if (i18n.exists(key)) {
        localizedMessage = i18n.t(key, {
          ...(details || {}),
        });
        hasErrorCodeTranslation = true;
      } else {
        localizedMessage = message;
      }
    }

    // Safeguard: Never display raw technical error messages in the user toast
    if (
      !localizedMessage ||
      ErrorService.isRawNetworkError(localizedMessage, errorCode)
    ) {
      localizedMessage = ErrorService.networkErrorText();
    } else if (
      ErrorService.isRawServerError(localizedMessage, statusCode) ||
      localizedMessage.toLowerCase().includes('axioserror')
    ) {
      localizedMessage = i18n.t(`errors:${ErrorCode.INTERNAL_SERVER_ERROR}`, {
        defaultValue: 'A server error occurred. Please try again later.',
      });
    } else if (
      !hasErrorCodeTranslation &&
      (ErrorService.isTechnicalOrValidationJargon(localizedMessage) ||
        statusCode === 400)
    ) {
      const lower = (localizedMessage || '').toLowerCase();
      if (lower.includes('attendance')) {
        localizedMessage = i18n.t('errors:ERR_ATTENDANCE_RECORDING_FAILED', {
          defaultValue: 'Failed to record attendance for the selected members.',
        });
      } else {
        localizedMessage = i18n.t('errors:ERR_VALIDATION_FAILED', {
          defaultValue:
            'Some entered information is invalid or incomplete. Please verify the form and try again.',
        });
      }
    }
    return localizedMessage;
  }

  /**
   * Centralized error handler that localizes the error using i18n and triggers a toast notification
   */
  static handle(error: unknown, options?: HandleErrorOptions): string {
    const { statusCode, errorCode, message, details } =
      ErrorService.extractErrorInfo(error);
    const localizedMessage =
      options?.customMessage ?? ErrorService.localize(error);

    const isNetwork =
      errorCode === ErrorCode.NETWORK_ERROR ||
      ErrorService.isRawNetworkError(message, errorCode) ||
      ErrorService.isRawNetworkError(localizedMessage);

    if (isNetwork) {
      const now = Date.now();
      if (
        now - ErrorService.lastNetworkErrorTime <
        ErrorService.NETWORK_ERROR_THROTTLE_MS
      ) {
        // A network error toast was already shown recently; suppress concurrent duplicates
        return localizedMessage;
      }
      ErrorService.lastNetworkErrorTime = now;
    }

    // Forward server crashes (500s), uncaught exceptions, and non-routine errors to telemetry
    const isRoutineClientValidation =
      statusCode === 400 &&
      !ErrorService.isRawServerError(message, statusCode) &&
      !(message || '').toLowerCase().includes('axioserror');

    if (!isNetwork && !isRoutineClientValidation) {
      ErrorService.reportError(error, {
        statusCode,
        errorCode,
        details,
        extra: {
          localizedMessage,
          title: options?.title,
        },
      });
    }

    if (!options?.silent) {
      toast.error(localizedMessage, {
        duration: options?.duration ?? 5000,
        title: options?.title,
      });
    }

    return localizedMessage;
  }

  /**
   * Centralized success handler that localizes the success code and triggers a success toast
   */
  static handleSuccess(
    codeOrMessage: SuccessCode | string,
    options?: {
      title?: string;
      duration?: number;
      params?: Record<string, string | number>;
    },
  ): string {
    const translation = i18n.t(`success:${codeOrMessage}`, {
      defaultValue: codeOrMessage,
      ...(options?.params || {}),
    });

    const localizedMessage =
      translation !== `success:${codeOrMessage}` ? translation : codeOrMessage;

    toast.success(localizedMessage, {
      duration: options?.duration ?? 4000,
      title: options?.title,
    });

    return localizedMessage;
  }
}
