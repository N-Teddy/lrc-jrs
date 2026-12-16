import { useCallback, useEffect, useState } from 'react';
import type { AuthScreen } from '../features/auth';

/** What an `lrc-jrs://` link from an email asks the app to open. */
export type AppLink = Extract<AuthScreen, { name: 'login' | 'verify-otp' }>;

function parseAppLink(rawUrl: string): AppLink | null {
  // Browsers parse custom schemes differently, so read it as a web address.
  const address = rawUrl.replace(/^lrc(-jrs)?:\/\//i, 'http://desktop.local/');
  if (!URL.canParse(address)) return null;
  const url = new URL(address);
  const identifier =
    url.searchParams.get('identifier') ||
    url.searchParams.get('email') ||
    undefined;

  switch (url.pathname.replace(/^\/|\/$/g, '').toLowerCase()) {
    case 'reset-password':
    case 'verify-otp':
      return identifier
        ? {
            name: 'verify-otp',
            identifier,
            channel: 'auto',
            code: url.searchParams.get('code') ?? undefined,
          }
        : null;
    case 'login':
    case 'setup':
      return { name: 'login', identifier };
    default:
      return null;
  }
}

/**
 * The link that started the app, then each link opened while it runs. The
 * start-up link is read only once, because the plugin never forgets it.
 */
export function useAppLink() {
  const [link, setLink] = useState<AppLink | null>(null);

  useEffect(() => {
    let isActive = true;
    let stopListening: (() => void) | undefined;
    const open = (urls: string[] | null) => {
      const next = urls?.[0] ? parseAppLink(urls[0]) : null;
      if (next && isActive) setLink(next);
    };

    const listen = async () => {
      const { getCurrent, onOpenUrl } = await import(
        '@tauri-apps/plugin-deep-link'
      );
      const stop = await onOpenUrl(open);
      if (isActive) stopListening = stop;
      else stop();
      open(await getCurrent());
    };
    // Outside the desktop shell there are no links to listen to.
    listen().catch(() => {});

    return () => {
      isActive = false;
      stopListening?.();
    };
  }, []);

  const clearLink = useCallback(() => setLink(null), []);
  return { link, clearLink };
}
