import { i18n } from '@jrs/client-core';

const UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;

/** e.g. "340 kB" or "1.2 MB" ("1,2 Mo" in French). */
export function formatFileSize(bytes = 0): string {
  const power =
    bytes < 1 ? 0 : Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 3);
  return new Intl.NumberFormat(i18n.language, {
    style: 'unit',
    unit: UNITS[power],
    unitDisplay: power === 0 ? 'long' : 'short',
    maximumFractionDigits: 1,
  }).format(bytes / 1024 ** power);
}
