import { useLayoutEffect } from 'react';
import type { DesktopPreferences } from './preferences';

export function resolveTheme(
  theme: DesktopPreferences['theme'],
  systemDark: boolean,
) {
  return theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
}

export function applyDesktopTheme(theme: DesktopPreferences['theme']) {
  const resolved = resolveTheme(
    theme,
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
}

export function useDesktopTheme(theme: DesktopPreferences['theme']) {
  useLayoutEffect(() => {
    applyDesktopTheme(theme);
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => applyDesktopTheme(theme);
    if (theme === 'system') media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [theme]);
}
