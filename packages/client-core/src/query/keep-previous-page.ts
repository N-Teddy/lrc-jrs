import type { Query } from '@tanstack/react-query';

/**
 * Keeps the current rows on screen while the next page or search loads, but never
 * the rows of another town. For lists whose query object ends their query key.
 */
export function keepPreviousPage<TQuery extends { townId?: string }>(
  query: TQuery | undefined,
) {
  return <TData>(
    previousData: TData | undefined,
    // biome-ignore lint/suspicious/noExplicitAny: the key type differs per list
    previousQuery: Query<TData, any, any, any> | undefined,
  ): TData | undefined => {
    const previous = previousQuery?.queryKey.at(-1) as TQuery | undefined;
    return previous?.townId === query?.townId ? previousData : undefined;
  };
}
