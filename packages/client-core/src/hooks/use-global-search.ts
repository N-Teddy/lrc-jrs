import type { IGlobalSearchQueryDto, IGlobalSearchResponse } from '@jrs/shared';
import { useQuery } from '@tanstack/react-query';
import { useHttp } from '../context/http.context';
import { queryKeys } from '../query/query-keys';

export function useGlobalSearchQuery(
  query: IGlobalSearchQueryDto,
  options?: { enabled?: boolean },
) {
  const http = useHttp();
  return useQuery({
    queryKey: queryKeys.search.global(query),
    queryFn: ({ signal }) =>
      http.get<IGlobalSearchResponse>('/search', {
        params: query as unknown as Record<string, unknown>,
        signal,
        // The search panel shows its own error message.
        skipToast: true,
      }),
    enabled:
      (options?.enabled ?? true) &&
      query.q.trim().length >= 2 &&
      Boolean(query.townId),
    staleTime: 30_000,
  });
}
