import {
  useActivityReservationInfoQuery,
  useActivityReservationRosterQuery,
  useReserveActivityPersonMutation,
  useSearchActivityReservationMembersQuery,
  useTranslation,
} from '@jrs/client-core';
import type { IReservationPublicMember } from '@jrs/shared';
import { MagnifyingGlass, UserPlus, UsersThree } from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useState } from 'react';
import { Button, Input, UserAvatar } from '../../../../components';

interface ActivityReservationsTabProps {
  activityId: string;
  token: string;
}

export const ActivityReservationsTab: React.FC<
  ActivityReservationsTabProps
> = ({ activityId, token }) => {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [selectedMember, setSelectedMember] =
    useState<IReservationPublicMember | null>(null);
  const [debouncedName, setDebouncedName] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedName(name.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [name]);

  const reservationInfo = useActivityReservationInfoQuery(activityId, token);
  const reservationRoster = useActivityReservationRosterQuery(activityId);
  const memberSearch = useSearchActivityReservationMembersQuery(
    activityId,
    selectedMember ? '' : debouncedName,
  );
  const reservePerson = useReserveActivityPersonMutation(activityId, token);

  const handleReserve = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fullName = selectedMember?.fullName ?? name.trim();
    if (!fullName) return;

    try {
      await reservePerson.mutateAsync({ fullName });
      setName('');
      setSelectedMember(null);
      setDebouncedName('');
    } catch {
      // The shared HTTP client displays the API error.
    }
  };

  const reservations = reservationRoster.data ?? [];
  const canReserve = reservationInfo.data?.isExpired === false;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
      <section className="flex flex-col gap-4 rounded-xl border border-surface-container-highest bg-white p-5 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-on-surface">
              {t('activities:reservations.rosterTitle', 'Reserved people')}
            </h3>
            <p className="mt-1 text-xs text-on-surface-variant">
              {t(
                'activities:reservations.rosterHint',
                'Names and profile photos of people reserved for this activity.',
              )}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-surface-container-low px-2.5 py-1 text-xs font-bold text-on-surface-variant">
            {reservations.length}
          </span>
        </div>

        {reservationInfo.isLoading ? (
          <p className="py-6 text-center text-xs text-outline">
            {t('activities:reservations.loading', 'Loading reservations…')}
          </p>
        ) : reservationInfo.isError || reservationInfo.data?.isExpired ? (
          <p
            className="rounded-md bg-error-container/40 p-3 text-xs text-error"
            role="alert"
          >
            {t(
              'activities:reservations.unavailable',
              'The reservation link is unavailable or has expired.',
            )}
          </p>
        ) : reservations.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-surface-container-highest px-4 py-8 text-center">
            <UsersThree size={24} className="text-outline" />
            <p className="text-xs font-semibold text-on-surface">
              {t('activities:reservations.emptyTitle', 'No reservations yet')}
            </p>
            <p className="max-w-sm text-xs text-outline">
              {t(
                'activities:reservations.emptyHint',
                'People reserved through the activity link will appear here.',
              )}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-surface-container-low">
            {reservations.map((reservation) => (
              <li
                key={reservation.id}
                className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <UserAvatar
                  avatarUrl={reservation.avatarUrl}
                  name={reservation.fullName}
                  size="sm"
                  alt=""
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-on-surface">
                    {reservation.fullName}
                  </p>
                  {reservation.townName && (
                    <p className="truncate text-[11px] text-outline">
                      {reservation.townName}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-4 rounded-xl border border-surface-container-highest bg-white p-5 shadow-xs">
        <div>
          <h3 className="text-sm font-bold text-on-surface">
            {t('activities:reservations.addTitle', 'Reserve someone')}
          </h3>
          <p className="mt-1 text-xs text-on-surface-variant">
            {t(
              'activities:reservations.addHint',
              'Search for a member or enter a guest name.',
            )}
          </p>
        </div>

        <form className="flex flex-col gap-3" onSubmit={handleReserve}>
          <label
            htmlFor="activity-reservation-name"
            className="text-xs font-semibold text-on-surface"
          >
            {t('activities:reservations.nameLabel', 'Name')}
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-outline">
              <MagnifyingGlass size={15} />
            </div>
            <Input
              id="activity-reservation-name"
              value={selectedMember?.fullName ?? name}
              onChange={(event) => {
                setSelectedMember(null);
                setName(event.target.value);
              }}
              autoComplete="off"
              placeholder={t(
                'activities:reservations.namePlaceholder',
                'Type at least two letters to search…',
              )}
              className="pl-9"
            />
            {!selectedMember && debouncedName.length >= 2 && (
              <div
                className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-md border border-surface-container-highest bg-white p-1 shadow-lg"
                role="listbox"
                aria-label={t(
                  'activities:reservations.memberMatches',
                  'Matching members',
                )}
              >
                {memberSearch.isFetching ? (
                  <p className="px-3 py-2 text-xs text-outline">
                    {t('activities:reservations.searching', 'Searching…')}
                  </p>
                ) : memberSearch.data?.length ? (
                  memberSearch.data.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => {
                        setSelectedMember(member);
                        setName(member.fullName);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-sm px-2 py-2 text-left hover:bg-surface-container-low"
                    >
                      <UserAvatar
                        avatarUrl={member.avatarUrl}
                        name={member.fullName}
                        size="xs"
                        alt=""
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-on-surface">
                          {member.fullName}
                        </span>
                        {member.townName && (
                          <span className="block truncate text-[11px] text-outline">
                            {member.townName}
                          </span>
                        )}
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="px-3 py-2 text-xs text-outline">
                    {t(
                      'activities:reservations.noMatches',
                      'No matching members. The entered name will be reserved as a guest.',
                    )}
                  </p>
                )}
              </div>
            )}
          </div>

          {selectedMember && (
            <p className="text-[11px] text-brand-secondary">
              {t('activities:reservations.memberSelected', {
                name: selectedMember.fullName,
                defaultValue: 'Selected member: {{name}}',
              })}
            </p>
          )}
          {reservePerson.isError && (
            <p className="text-xs text-error" role="alert">
              {t(
                'activities:reservations.saveFailed',
                'Could not save the reservation. Please try again.',
              )}
            </p>
          )}

          <Button
            variant="custom"
            type="submit"
            disabled={
              (!selectedMember && !name.trim()) ||
              reservePerson.isPending ||
              !canReserve
            }
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-brand-primary px-4 text-xs font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UserPlus size={15} />
            {reservePerson.isPending
              ? t('activities:reservations.saving', 'Saving…')
              : t('activities:reservations.save', 'Save reservation')}
          </Button>
        </form>
      </section>
    </div>
  );
};
