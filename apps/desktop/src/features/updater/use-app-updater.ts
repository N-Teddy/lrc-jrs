import { i18n, toast } from '@jrs/client-core';
import type { Update } from '@tauri-apps/plugin-updater';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isTauri } from '../../shared/tauri';
import { useDesktopPreferences } from '../settings/preferences';

const FIRST_CHECK_DELAY_MS = 3000;
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

type UpdaterPhase =
  | 'idle'
  | 'checking'
  | 'upToDate'
  | 'downloading'
  | 'installed';

export type AppUpdater = ReturnType<typeof useAppUpdater>;

export function useAppUpdater() {
  const { automaticUpdates } = useDesktopPreferences();
  const [phase, setPhase] = useState<UpdaterPhase>('idle');
  const [availableUpdate, setAvailableUpdate] = useState<Update | null>(null);
  const [downloadProgress, setDownloadProgress] = useState(0);
  /** A text key, so the message follows a change of language. */
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  /** A check, a download or a finished installation rules out another check. */
  const isBusy = useRef(false);
  const lastCheckedAt = useRef(0);

  const checkForUpdates = useCallback(async (manual = false) => {
    if (isBusy.current) return;
    if (!isTauri()) {
      if (manual) setErrorKey('common:settings.updateUnavailable');
      return;
    }

    isBusy.current = true;
    setPhase('checking');
    setErrorKey(null);
    try {
      const { check } = await import('@tauri-apps/plugin-updater');
      const update = await check({ timeout: 15000 });
      setAvailableUpdate(update);
      setPhase(update ? 'idle' : 'upToDate');
      if (manual && !update) {
        toast.info(i18n.t('dashboard:whatsNewModal.upToDate'));
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn('[Updater] Check failed:', message);
      // No release published yet: nothing to install, not a failure.
      const isManifestMissing =
        /404|Could not fetch a valid release JSON/i.test(message);
      if (isManifestMissing) {
        setAvailableUpdate(null);
        setPhase('upToDate');
        if (manual) toast.info(i18n.t('common:settings.updateMissing'));
      } else {
        setPhase('idle');
        setErrorKey('common:settings.updateFailed');
      }
    } finally {
      lastCheckedAt.current = Date.now();
      isBusy.current = false;
    }
  }, []);

  const startUpdate = async () => {
    if (!availableUpdate || isBusy.current) return;

    isBusy.current = true;
    setPhase('downloading');
    setDownloadProgress(0);
    setErrorKey(null);
    try {
      let total = 0;
      let downloaded = 0;
      await availableUpdate.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          total = event.data.contentLength ?? 0;
        } else if (event.event === 'Progress') {
          downloaded += event.data.chunkLength;
          if (total > 0) {
            setDownloadProgress(Math.round((downloaded / total) * 100));
          }
        } else {
          setDownloadProgress(100);
        }
      });
      setPhase('installed');
    } catch (err: unknown) {
      console.warn(
        '[Updater] Install failed:',
        err instanceof Error ? err.message : String(err),
      );
      isBusy.current = false;
      setPhase('idle');
      setErrorKey('dashboard:whatsNewModal.installFailed');
    }
  };

  // Check shortly after launch, then now and then while the app stays open.
  useEffect(() => {
    if (!automaticUpdates) return;

    const checkIfDue = () => {
      if (Date.now() - lastCheckedAt.current >= CHECK_INTERVAL_MS) {
        void checkForUpdates();
      }
    };

    const firstCheck = setTimeout(checkIfDue, FIRST_CHECK_DELAY_MS);
    const interval = setInterval(checkIfDue, CHECK_INTERVAL_MS);
    window.addEventListener('focus', checkIfDue);
    return () => {
      clearTimeout(firstCheck);
      clearInterval(interval);
      window.removeEventListener('focus', checkIfDue);
    };
  }, [checkForUpdates, automaticUpdates]);

  return {
    phase,
    availableUpdate,
    downloadProgress,
    errorKey,
    isOpen,
    checkForUpdates,
    startUpdate,
    open: () => setIsOpen(true),
    close: () => setIsOpen(false),
  };
}
