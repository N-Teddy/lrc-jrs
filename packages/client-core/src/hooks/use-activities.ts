import type {
  IActivity,
  IActivityQueryDto,
  IActivityStats,
  ICreateActivityDto,
  IPaginatedActivitiesResponse,
  IUpdateActivityDto,
} from '@jrs/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useHttp } from '../context/http.context';
import { keepPreviousPage } from '../query/keep-previous-page';
import { queryKeys } from '../query/query-keys';

export function useActivitiesQuery(query?: IActivityQueryDto) {
  const http = useHttp();
  return useQuery({
    queryKey: queryKeys.activities.list(query),
    queryFn: ({ signal }) =>
      http.get<IPaginatedActivitiesResponse>('/activities', {
        params: query as Record<string, any>,
        signal,
      }),
    placeholderData: keepPreviousPage(query),
  });
}

export function useActivityStatsQuery(params?: {
  townId?: string;
  year?: number;
  month?: number;
}) {
  const http = useHttp();
  return useQuery({
    queryKey: queryKeys.activities.stats(params),
    queryFn: ({ signal }) =>
      http.get<IActivityStats>('/activities/stats', {
        params: params as Record<string, any>,
        signal,
      }),
  });
}

export function useActivityDetailQuery(id: string) {
  const http = useHttp();
  return useQuery({
    queryKey: queryKeys.activities.detail(id),
    queryFn: ({ signal }) =>
      http.get<IActivity>(`/activities/${id}`, { signal }),
    enabled: Boolean(id),
  });
}

export function useCreateActivityMutation() {
  const http = useHttp();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: ICreateActivityDto) =>
      http.post<IActivity>('/activities', dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.activities.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useUpdateActivityMutation() {
  const http = useHttp();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: IUpdateActivityDto }) =>
      http.patch<IActivity>(`/activities/${id}`, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.activities.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useDeleteActivityMutation() {
  const http = useHttp();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => http.delete(`/activities/${id}`),
    onSuccess: (_, id) => {
      // Not the deleted activity's own page: reloading it would fail.
      queryClient.invalidateQueries({
        queryKey: queryKeys.activities.all,
        predicate: ({ queryKey }) => queryKey[1] !== id,
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}
