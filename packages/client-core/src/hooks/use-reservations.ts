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
  fullName?: string;
}

/** A reservation made from the app: a member picked from the list counts as them. */
export interface IReserveFromAppInput extends IReservePersonInput {
  /** The town whose reservation link is used. */
  townId: string;
  memberId?: string;
}

interface IReservePersonResult {
  success: boolean;
  id: string;
  fullName: string;
  memberId?: string;
  reservations: IReservation[];
}

/** Everything that shows who reserved, so all of it shows a change at once. */
function useRefreshReservations(activityId: string) {
  const client = useQueryClient();
  return () =>
    Promise.all(
      [
        queryKeys.reservations.privateRoster(activityId),
        queryKeys.reservations.roster(activityId),
        queryKeys.attendance.byActivity(activityId),
      ].map((queryKey) => client.invalidateQueries({ queryKey })),
    );
}

export function useReservationSettingsQuery(enabled = true) {
  const http = useHttp();
  return useQuery({
    queryKey: queryKeys.reservations.settings,
    queryFn: ({ signal }) =>
      http.get<IReservationEligibilitySettings>('/reservation-settings', {
        signal,
      }),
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
    queryFn: ({ signal }) =>
      http.get<IActivityReservationLink[]>(
        `/activities/${encodeURIComponent(activityId)}/reservation-links`,
        { signal },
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
    queryFn: ({ signal }) =>
      http.get<IReservationPublicInfo>(
        `/public/reservations/${encodeURIComponent(token)}`,
        { signal },
      ),
    enabled: enabled && Boolean(activityId) && Boolean(token),
    refetchInterval: 15_000,
  });
}

export function useActivityReservationRosterQuery(activityId: string) {
  const http = useHttp();
  return useQuery({
    queryKey: queryKeys.reservations.privateRoster(activityId),
    queryFn: ({ signal }) =>
      http.get<IReservation[]>(`/activities/${activityId}/reservations`, {
        signal,
      }),
    enabled: Boolean(activityId),
    refetchInterval: 15_000,
  });
}

export function useSearchActivityReservationMembersQuery(
  activityId: string,
  query: string,
) {
  const http = useHttp();
  const term = query.trim();
  return useQuery({
    queryKey: queryKeys.reservations.memberSearch(activityId, term),
    queryFn: ({ signal }) =>
      http.get<IReservationPublicMember[]>(
        `/activities/${encodeURIComponent(activityId)}/reservation-members?q=${encodeURIComponent(term)}`,
        { signal },
      ),
    enabled: Boolean(activityId) && term.length >= 2,
  });
}

export function useReserveActivityPersonMutation(
  activityId: string,
  token: string,
) {
  const http = useHttp();
  const refresh = useRefreshReservations(activityId);
  return useMutation({
    mutationFn: (input: IReservePersonInput) =>
      http.post<IReservePersonResult>(
        `/public/reservations/${encodeURIComponent(token)}`,
        input,
      ),
    onSuccess: refresh,
  });
}

/**
 * Reserves from the app. A name already reserved fails with
 * ERR_RESERVATION_ALREADY_EXISTS, which the caller shows itself.
 */
export function useReserveFromAppMutation(activityId: string) {
  const http = useHttp();
  const refresh = useRefreshReservations(activityId);
  return useMutation({
    mutationFn: (input: IReserveFromAppInput) =>
      http.post<IReservePersonResult>(
        `/activities/${encodeURIComponent(activityId)}/reservations`,
        input,
        { skipErrorToast: true },
      ),
    onSuccess: refresh,
  });
}

export function useRemoveReservationMutation(activityId: string) {
  const http = useHttp();
  const refresh = useRefreshReservations(activityId);
  return useMutation({
    mutationFn: (reservationId: string) =>
      http.delete<{ success: boolean; id: string }>(
        `/activities/${encodeURIComponent(activityId)}/reservations/${encodeURIComponent(reservationId)}`,
      ),
    onSuccess: refresh,
  });
}
