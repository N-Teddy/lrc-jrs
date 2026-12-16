import { openUrl } from '@tauri-apps/plugin-opener';
import { desktopConfig } from '../config';

const LOCAL_INTAKE_URL = 'http://localhost:5174';

/** The page where a member fills in their details or books an activity. */
export function getPublicLinkUrl(token: string): string {
  const baseUrl = desktopConfig.intakeUrl ?? LOCAL_INTAKE_URL;
  return `${baseUrl.replace(/\/+$/, '')}/r/${token}`;
}

/** Opens a page in the person's own browser, not in the app window. */
export async function openExternalLink(url: string): Promise<void> {
  try {
    await openUrl(url);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
