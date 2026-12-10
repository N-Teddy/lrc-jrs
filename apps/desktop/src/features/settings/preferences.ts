import { useSyncExternalStore } from 'react';

export const startupPages = [
  'dashboard',
  'members',
  'activities',
  'reports',
  'notifications',
] as const;
export interface DesktopPreferences {
  theme: 'light' | 'dark' | 'system';
  startupPage: (typeof startupPages)[number];
  desktopNotifications: boolean;
  notificationPopups: boolean;
  reduceMotion: boolean;
  automaticUpdates: boolean;
}
export const defaultPreferences: DesktopPreferences = {
  theme: 'system',
  startupPage: 'dashboard',
  desktopNotifications: true,
  notificationPopups: true,
  reduceMotion: false,
  automaticUpdates: true,
};
const key = 'jrs_desktop_preferences';
export function parsePreferences(raw: string | null): DesktopPreferences {
  try {
    const value: unknown = JSON.parse(raw ?? '{}');
    if (!value || typeof value !== 'object') return { ...defaultPreferences };
    const p = value as Record<string, unknown>;
    return {
      theme: p.theme === 'light' || p.theme === 'dark' ? p.theme : 'system',
      startupPage:
        startupPages.find((page) => page === p.startupPage) ?? 'dashboard',
      desktopNotifications:
        typeof p.desktopNotifications === 'boolean'
          ? p.desktopNotifications
          : true,
      notificationPopups:
        typeof p.notificationPopups === 'boolean' ? p.notificationPopups : true,
      reduceMotion:
        typeof p.reduceMotion === 'boolean' ? p.reduceMotion : false,
      automaticUpdates:
        typeof p.automaticUpdates === 'boolean' ? p.automaticUpdates : true,
    };
  } catch {
    return { ...defaultPreferences };
  }
}
function read(): DesktopPreferences {
  try {
    return parsePreferences(localStorage.getItem(key));
  } catch {
    return { ...defaultPreferences };
  }
}
let preferences = read();
const listeners = new Set<() => void>();
export function getDesktopPreferences() {
  return preferences;
}
export function updateDesktopPreferences(patch: Partial<DesktopPreferences>) {
  const next = parsePreferences(JSON.stringify({ ...preferences, ...patch }));
  // Persist before publishing so the UI never claims an unsuccessful save.
  localStorage.setItem(key, JSON.stringify(next));
  preferences = next;
  for (const listener of listeners) listener();
}
export function useDesktopPreferences() {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, getDesktopPreferences);
}
