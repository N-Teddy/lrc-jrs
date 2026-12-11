import type {
  ActivityType,
  IReservationEligibilitySettings,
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
