import { type ErrorReportContext, ErrorService } from '@jrs/client-core';
import * as Sentry from '@sentry/react';
import { desktopConfig } from '../config';
import { colors } from '../constants/colors';
import { APP_VERSION } from '../constants/version';

let isInitialized = false;

/**
 * Initializes Sentry for the desktop application if VITE_SENTRY_DSN is configured.
 */
export function initSentry(): void {
  if (isInitialized) return;

  const dsn = desktopConfig.sentryDsn;

  if (!dsn || dsn.trim() === '') {
    console.log(
      '[Sentry Desktop] VITE_SENTRY_DSN not configured. Error tracking in local mode.',
    );
    return;
  }

  try {
    const environment =
      desktopConfig.sentryEnvironment || desktopConfig.mode || 'development';

    Sentry.init({
      dsn,
      environment,
      release: APP_VERSION,
      sampleRate: 1.0,
      tracesSampleRate: 0.1, // Sample 10% of transactions to respect free quota
      attachStacktrace: true,
      beforeSend(event) {
        // Redact any sensitive tokens or cookies
        if (event.request?.headers) {
          delete event.request.headers.authorization;
          delete event.request.headers.cookie;
        }
        if (event.user) {
          delete event.user.email;
          delete event.user.username;
        }
        return event;
      },
    });

    isInitialized = true;
    console.log(`[Sentry Desktop] Initialized [env: ${environment}]`);

    // Register Sentry as a telemetry reporter in ErrorService
    ErrorService.registerReporter(
      (error: unknown, context?: ErrorReportContext) => {
        if (!isInitialized) return;
        if ([400, 401, 403, 404, 409].includes(context?.statusCode ?? -1)) {
          return;
        }

        Sentry.captureException(error, (scope) => {
          if (context?.screen) {
            scope.setTag('screen', context.screen);
          }
          if (context?.statusCode) {
            scope.setTag('http.status', String(context.statusCode));
          }
          if (context?.errorCode) {
            scope.setTag('error.code', context.errorCode);
          }
          if (context?.userId) {
            scope.setUser({ id: context.userId });
          }
          return scope;
        });
      },
    );

    // Capture unhandled global window errors
    window.addEventListener('error', (event) => {
      if (event.error) {
        Sentry.captureException(event.error);
      }
    });

    // Capture unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      if (event.reason) {
        Sentry.captureException(event.reason);
      }
    });

    // Expose convenient test helper in dev mode
    const win = window as unknown as { testSentry?: () => string | undefined };
    win.testSentry = () => {
      const eventId = Sentry.captureException(
        new Error('LRC JRS Desktop Alert Verification Test'),
      );
      console.log(
        `%c[Sentry Desktop]%c Dispatched test alert to Sentry! Event ID: ${eventId}`,
        `background: ${colors.primary}; color: white; padding: 2px 4px; border-radius: 4px; font-weight: bold;`,
        'color: inherit; font-weight: bold;',
      );
      return eventId;
    };
  } catch (err) {
    console.warn('[Sentry Desktop] Initialization error:', err);
  }
}

/**
 * Updates Sentry user context when coordinator/member logs in
 */
export function setSentryUser(
  user?: {
    id?: string;
  } | null,
): void {
  if (!isInitialized) return;

  if (user) {
    Sentry.setUser({
      id: user.id,
    });
  } else {
    Sentry.setUser(null);
  }
}
