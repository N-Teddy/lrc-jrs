import { ErrorService, i18n, toast } from '@jrs/client-core';
import type { Update } from '@tauri-apps/plugin-updater';
import { useCallback, useEffect, useRef, useState } from 'react';
import pkg from '../../../package.json';
import { useDesktopPreferences } from '../settings/preferences';

export const CURRENT_APP_VERSION = pkg.version;
const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

export interface UpdaterStatus {
  isChecking: boolean;
  isDownloading: boolean;
  isInstalled: boolean;
  downloadProgress: number; // 0 - 100
  contentLength: number;
  downloadedBytes: number;
  availableUpdate: Update | null;
  error: string | null;
  lastCheckedAt: Date | null;
}

export function useAppUpdater() {
  const { automaticUpdates } = useDesktopPreferences();
  const checking = useRef(false);
  const lastCheckedAtRef = useRef<Date | null>(null);
  const [realVersion, setRealVersion] = useState<string>(CURRENT_APP_VERSION);
  const [status, setStatus] = useState<UpdaterStatus>({
    isChecking: false,
    isDownloading: false,
    isInstalled: false,
    downloadProgress: 0,
    contentLength: 0,
    downloadedBytes: 0,
    availableUpdate: null,
    error: null,
    lastCheckedAt: null,
  });

  const [isOpen, setIsOpen] = useState(false);

  // Dynamically resolve real app version from Tauri runtime
  useEffect(() => {
    async function resolveRealVersion() {
      try {
        const isTauriEnv =
          typeof window !== 'undefined' &&
          ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);
        if (isTauriEnv) {
          const { getVersion } = await import('@tauri-apps/api/app');
          const v = await getVersion();
          if (v) {
            setRealVersion(v);
          }
        }
      } catch (err) {
        console.warn('[Updater] Could not resolve runtime version:', err);
      }
    }
    resolveRealVersion();
  }, []);

  const checkForUpdates = useCallback(async (manual = false) => {
    // Only check if running inside Tauri environment
    const isTauriEnv =
      typeof window !== 'undefined' &&
      ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);

    if (!isTauriEnv) {
      const lastCheckedAt = new Date();
      lastCheckedAtRef.current = lastCheckedAt;
      if (manual) {
        setStatus((s) => ({
          ...s,
          isChecking: false,
          lastCheckedAt,
          error: i18n.t('common:settings.updateUnavailable'),
        }));
      }
      return;
    }

    if (checking.current) return;
    checking.current = true;
    try {
      setStatus((s) => ({ ...s, isChecking: true, error: null }));
      const { check } = await import('@tauri-apps/plugin-updater');
      const update = await check({ timeout: 15000 });
      const lastCheckedAt = new Date();
      lastCheckedAtRef.current = lastCheckedAt;

      if (update) {
        setStatus((s) => ({
          ...s,
          isChecking: false,
          availableUpdate: update,
          lastCheckedAt,
          error: null,
        }));
        // If manually checked or found update, show modal
        if (manual) {
          setIsOpen(true);
        }
      } else {
        setStatus((s) => ({
          ...s,
          isChecking: false,
          availableUpdate: null,
          lastCheckedAt,
          error: null,
        }));
        if (manual) {
          toast.info(
            i18n.t(
              'dashboard:whatsNewModal.upToDate',
              'You are running the latest version of the application.',
            ),
          );
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[Updater] Check failed:', msg);
      const missing = /404|Could not fetch a valid release JSON/i.test(msg);
      const lastCheckedAt = new Date();
      lastCheckedAtRef.current = lastCheckedAt;
      setStatus((s) => ({
        ...s,
        isChecking: false,
        lastCheckedAt,
        error: i18n.t(
          missing
            ? 'common:settings.updateMissing'
            : 'common:settings.updateFailed',
        ),
      }));
    } finally {
      checking.current = false;
    }
  }, []);

  const startUpdate = useCallback(async () => {
    if (!status.availableUpdate) return;

    try {
      setStatus((s) => ({
        ...s,
        isDownloading: true,
        downloadProgress: 0,
        downloadedBytes: 0,
        contentLength: 0,
        error: null,
      }));

      let totalSize = 0;
      let downloaded = 0;

      await status.availableUpdate.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          totalSize = event.data.contentLength ?? 0;
          setStatus((s) => ({
            ...s,
            contentLength: totalSize,
          }));
        } else if (event.event === 'Progress') {
          downloaded += event.data.chunkLength;
          const percent =
            totalSize > 0 ? Math.round((downloaded / totalSize) * 100) : 0;
          setStatus((s) => ({
            ...s,
            downloadedBytes: downloaded,
            downloadProgress: percent,
          }));
        } else if (event.event === 'Finished') {
          setStatus((s) => ({
            ...s,
            downloadProgress: 100,
          }));
        }
      });

      setStatus((s) => ({
        ...s,
        isDownloading: false,
        isInstalled: true,
      }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[Updater] Download & install failed:', msg);
      setStatus((s) => ({
        ...s,
        isDownloading: false,
        error: msg,
      }));
      ErrorService.handle(err);
    }
  }, [status.availableUpdate]);

  const dismiss = useCallback(() => {
    setIsOpen(false);
  }, []);

  const openWhatsNew = useCallback(() => {
    setIsOpen(true);
  }, []);

  // Check on launch and occasionally while the app remains open.
  useEffect(() => {
    if (!automaticUpdates) return;
    const timer = setTimeout(() => {
      checkForUpdates(false);
    }, 3000);

    const checkIfDue = () => {
      const lastCheckedAt = lastCheckedAtRef.current;
      if (
        lastCheckedAt &&
        Date.now() - lastCheckedAt.getTime() < UPDATE_CHECK_INTERVAL_MS
      ) {
        return;
      }
      void checkForUpdates(false);
    };

    const interval = window.setInterval(checkIfDue, UPDATE_CHECK_INTERVAL_MS);
    window.addEventListener('focus', checkIfDue);
    return () => {
      clearTimeout(timer);
      window.clearInterval(interval);
      window.removeEventListener('focus', checkIfDue);
    };
  }, [checkForUpdates, automaticUpdates]);

  return {
    ...status,
    currentVersion: realVersion,
    hasUpdate: Boolean(status.availableUpdate),
    isOpen,
    checkForUpdates,
    startUpdate,
    dismiss,
    openWhatsNew,
  };
}
