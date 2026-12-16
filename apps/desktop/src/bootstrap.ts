import { desktopConfig } from './config';
import { initSentry } from './core/sentry';
import { applyZoom, getInitialZoom } from './hooks/use-zoom-shortcuts';
import { removeOldLocalCopies } from './storage/tauri-store.adapter';

/** Runs once, before the app is drawn. */
export function bootstrapDesktopApp(): void {
  void applyZoom(getInitialZoom());
  initSentry();
  removeOldLocalCopies();

  if (desktopConfig.isDev) {
    document.title = 'LRC JRS (Dev) - Youth Fellowship Portal';
  } else {
    blockInspection();
  }
}

/** Turns off the context menu and the usual developer tool shortcuts. */
function blockInspection(): void {
  document.addEventListener('contextmenu', (event) => event.preventDefault());
  document.addEventListener('keydown', (event) => {
    const key = event.key.toUpperCase();
    const hasModifier = event.ctrlKey || event.metaKey;
    if (
      key === 'F12' ||
      (hasModifier && key === 'U') ||
      (hasModifier && event.shiftKey && ['I', 'J', 'C'].includes(key))
    ) {
      event.preventDefault();
    }
  });
}
