import { desktopConfig } from '../config';

/**
 * Runtime environment guards applied once at application bootstrap.
 *
 * - Exposes `process.env.NODE_ENV` and `__DEV__` for libraries that expect a
 *   Node-style environment inside the desktop webview.
 * - Sets a development window title.
 * - In production builds, disables context menu and common devtools shortcuts
 *   as a light tamper/inspection deterrent.
 */
export function setupRuntimeEnvironment(): void {
  if (typeof window === 'undefined') return;

  const isDev = desktopConfig.isDev || desktopConfig.mode === 'development';
  const nodeEnv = isDev ? 'development' : 'production';
  const win = window as any;
  win.process = win.process || {};
  win.process.env = win.process.env || {};
  win.process.env.NODE_ENV = nodeEnv;
  win.__DEV__ = isDev;

  if (isDev) {
    document.title = 'LRC JRS (Dev) - Youth Fellowship Portal';
  } else {
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('keydown', (e) => {
      if (
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) &&
          e.shiftKey &&
          ['I', 'J', 'C'].includes(e.key.toUpperCase())) ||
        ((e.ctrlKey || e.metaKey) && e.key.toUpperCase() === 'U')
      ) {
        e.preventDefault();
      }
    });
  }
}
