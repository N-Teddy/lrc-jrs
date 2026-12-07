/**
 * Generates up to two uppercase initials from a display name
 * (first letter of the first two words). Returns '?' when empty.
 */
export function getInitials(name: string | undefined | null): string {
  if (!name?.trim()) return '?';
  return name
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
