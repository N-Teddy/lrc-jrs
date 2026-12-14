/**
 * Centralized desktop configuration service.
 *
 * This module is the ONLY place allowed to read `import.meta.env`.
 * Required variables fail fast at startup; optional variables resolve to
 * `undefined` — never to silent fallback values.
 */

function requireEnv(key: string): string {
  const value = import.meta.env[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(
      `[desktop-config] Missing required environment variable: ${key}`,
    );
  }
  return value.trim();
}

function optionalEnv(key: string): string | undefined {
  const value = import.meta.env[key];
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  return value.trim();
}

export const desktopConfig = {
  /** Base URL of the JRS API (e.g. http://localhost:3000/api). */
  apiUrl: requireEnv('VITE_API_URL'),

  /** Public web intake app URL used to build member registration links. */
  intakeUrl: optionalEnv('VITE_INTAKE_URL'),

  /** Sentry DSN for desktop error tracking (legacy FRONTEND_DSN accepted). */
  sentryDsn:
    optionalEnv('VITE_SENTRY_DSN') ?? optionalEnv('VITE_SENTRY_FRONTEND_DSN'),

  /** Sentry environment tag override, defaulting to the configured app env. */
  sentryEnvironment:
    optionalEnv('VITE_SENTRY_ENVIRONMENT') ?? optionalEnv('VITE_APP_ENV'),

  /** Vite build mode (e.g. 'development' | 'production'). */
  mode: import.meta.env.MODE as string,

  /** True only for `vite dev` builds. */
  isDev: import.meta.env.DEV,
} as const;

export type DesktopConfig = typeof desktopConfig;
