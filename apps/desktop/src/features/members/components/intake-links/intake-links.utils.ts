import { openUrl } from '@tauri-apps/plugin-opener';
import { desktopConfig } from '../../../../config';

export interface CopiedItem {
  id: string;
  type: 'link' | 'code';
}

// Helper to open link in system browser via Tauri or window.open
export async function openExternalLink(targetUrl: string) {
  try {
    await openUrl(targetUrl);
  } catch {
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  }
}

// Compute intake base url from configured environment or runtime origin
export function getIntakeBaseUrl() {
  const envUrl = desktopConfig.intakeUrl;
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined' && window.location) {
    const { hostname } = window.location;
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.includes('tauri.localhost')
    ) {
      return 'http://localhost:5174';
    }
  }

  return 'http://localhost:5174';
}

export function getPublicLinkUrl(token: string) {
  return `${getIntakeBaseUrl()}/r/${token}`;
}

export async function copyTextToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.select();
    document.execCommand('copy');
    document.body.removeChild(textArea);
  }
}
