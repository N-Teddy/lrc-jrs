/**
 * The name stored in Drive. Letters and digits of every language stay, accents
 * included; characters that mean something in a path are replaced.
 */
export function safeDriveFilename(name: string): string {
  const safe = name
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N} ._()'-]/gu, '_')
    .replace(/^[.\s]+/, '')
    .trim();
  return safe || 'file';
}
