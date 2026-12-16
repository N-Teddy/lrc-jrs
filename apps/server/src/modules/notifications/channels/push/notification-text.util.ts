import { notificationMessages } from '@jrs/shared';

/**
 * Turns a key such as `notifications:report.uploadedTitle` into readable text.
 * An unknown key is returned as it is, like the apps do.
 */
export function notificationText(
  key: string,
  params: Record<string, string | number> = {},
  locale: keyof typeof notificationMessages = 'fr',
): string {
  const text = key
    .replace(/^notifications:/, '')
    .split('.')
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      notificationMessages[locale],
    );
  if (typeof text !== 'string') return key;
  return text.replace(/{{(\w+)}}/g, (_, name: string) =>
    String(params[name] ?? ''),
  );
}
