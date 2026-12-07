import { initSentry } from '../core/sentry';
import { applyZoom, getInitialZoom } from '../hooks/use-zoom-shortcuts';
import { setupRuntimeEnvironment } from './runtime-guards';

/**
 * Runs all one-time desktop bootstrap side effects before the app renders.
 * Order is significant and mirrors the original main.tsx sequence:
 * zoom restore -> Sentry init -> runtime environment guards.
 */
export function bootstrapDesktopApp(): void {
  // Restore user-configured UI zoom scale before initial render
  void applyZoom(getInitialZoom());

  // Initialize Sentry error tracking for desktop runtime
  initSentry();

  // process.env / NODE_ENV shim and production hardening
  setupRuntimeEnvironment();
}
