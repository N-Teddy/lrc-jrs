/**
 * Case-insensitive substring match used by desktop filter screens.
 *
 * `query` is expected to be the raw search text; matching lowercases both
 * sides. An empty query matches everything, so callers may use this
 * unconditionally inside `.filter()` predicates.
 */
export function matchesSearch(
  text: string | null | undefined,
  query: string,
): boolean {
  const q = query.toLowerCase();
  if (q === '') return true;
  return (text ?? '').toLowerCase().includes(q);
}
