import type {
  ActivityType,
  IReservation,
  IReservationEligibilitySettings,
  IReservationPublicInfo,
  IReservationPublicMember,
} from '@jrs/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useHttp } from '../context/http.context';
import { queryKeys } from '../query/query-keys';

export interface IActivityReservationLink {
  id: string;
  token: string;
  activityId: string;
  townId: string;
  townName: string;
  expiresAt: string;
  isActive: boolean;
}

export interface IReservePersonInput {
  memberId?: string;
  fullName?: string;
}

interface IReservePersonResult {
  success: boolean;
  fullName: string;
  reservations: IReservation[];
}

export function useReservationSettingsQuery(enabled = true) {
  const http = useHttp();
  return useQuery({
    queryKey: queryKeys.reservations.settings,
    queryFn: () =>
      http.get<IReservationEligibilitySettings>('/reservation-settings'),
    enabled,
  });
}
export function useUpdateReservationSettingsMutation() {
  const http = useHttp();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (activityTypes: ActivityType[]) =>
      http.patch<IReservationEligibilitySettings>('/reservation-settings', {
        activityTypes,
      }),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: queryKeys.reservations.settings }),
  });
}
export function useActivityReservationLinksQuery(
  activityId: string,
  enabled = true,
) {
  const http = useHttp();
  return useQuery({
    queryKey: queryKeys.reservations.links(activityId),
    queryFn: () =>
      http.get<IActivityReservationLink[]>(
        `/activities/${encodeURIComponent(activityId)}/reservation-links`,
      ),
    enabled: enabled && Boolean(activityId),
  });
}
export function useCreateActivityReservationLinkMutation(activityId: string) {
  const http = useHttp();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (townId: string) =>
      http.post<IActivityReservationLink>('/reservation-links', {
        activityId,
        townId,
      }),
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: queryKeys.reservations.links(activityId),
      }),
  });
}

export function useActivityReservationInfoQuery(
  activityId: string,
  token: string,
  enabled = true,
) {
  const http = useHttp();
  return useQuery({
    queryKey: queryKeys.reservations.roster(activityId),
    queryFn: () =>
      http.get<IReservationPublicInfo>(
        `/public/reservations/${encodeURIComponent(token)}`,
      ),
    enabled: enabled && Boolean(activityId) && Boolean(token),
    refetchInterval: 15_000,
  });
}

export function useSearchReservationMembersQuery(
  activityId: string,
  token: string,
  query: string,
) {
  const http = useHttp();
  const term = query.trim();
  return useQuery({
    queryKey: queryKeys.reservations.memberSearch(activityId, term),
    queryFn: () =>
      http.get<IReservationPublicMember[]>(
        `/public/reservations/${encodeURIComponent(token)}/search?q=${encodeURIComponent(term)}`,
      ),
    enabled: Boolean(activityId) && Boolean(token) && term.length >= 2,
  });
}

export function useReserveActivityPersonMutation(
  activityId: string,
  token: string,
) {
  const http = useHttp();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: IReservePersonInput) =>
      http.post<IReservePersonResult>(
        `/public/reservations/${encodeURIComponent(token)}`,
        input,
      ),
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: queryKeys.reservations.roster(activityId),
      }),
  });
}
