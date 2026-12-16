import type { ITown } from '@jrs/shared';
import { useQuery } from '@tanstack/react-query';
import { useHttp } from '../context/http.context';
import { queryKeys } from '../query/query-keys';

export function useTownsQuery() {
  const http = useHttp();
  return useQuery({
    queryKey: queryKeys.towns.all,
    queryFn: ({ signal }) => http.get<ITown[]>('/towns', { signal }),
  });
}
