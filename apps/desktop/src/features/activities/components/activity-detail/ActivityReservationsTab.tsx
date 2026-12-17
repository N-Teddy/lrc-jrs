import {
  ApiError,
  ErrorService,
  useActivityReservationInfoQuery,
  useActivityReservationRosterQuery,
  useRemoveReservationMutation,
  useReserveFromAppMutation,
  useSearchActivityReservationMembersQuery,
  useTranslation,
} from '@jrs/client-core';
import { ErrorCode, type IReservationPublicMember } from '@jrs/shared';
import { MagnifyingGlass, UserPlus, UsersThree } from '@phosphor-icons/react';
import type React from 'react';
import { useRef, useState } from 'react';
import {
  Button,
  ConfirmDestructiveDialog,
  Input,
  UserAvatar,
} from '../../../../components';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { useDismiss } from '../../../../hooks/use-dismiss';
import { useSubmitOnce } from '../../../../hooks/use-submit-once';

interface ActivityReservationsTabProps {
  activityId: string;
  token: string;
  /** The town whose link the reservations go through. */
  townId: string;
}

/** The reservation that already holds a name, as the server reports it. */
interface ExistingReservation {
  id: string;
  fullName: string;
}

export const ActivityReservationsTab: React.FC<
  ActivityReservationsTabProps
> = ({ activityId, token, townId }) => {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [selectedMember, setSelectedMember] =
    useState<IReservationPublicMember | null>(null);
  const [isListOpen, setIsListOpen] = useState(false);
  const [existing, setExisting] = useState<ExistingReservation | null>(null);
  const debouncedName = useDebouncedValue(name.trim());
  const fieldRef = useRef<HTMLDivElement>(null);

  const reservationInfo = useActivityReservationInfoQuery(activityId, token);
  const reservationRoster = useActivityReservationRosterQuery(activityId);
  const memberSearch = useSearchActivityReservationMembersQuery(
    activityId,
    selectedMember ? '' : debouncedName,
  );
  const reservePerson = useReserveFromAppMutation(activityId);
  const removeReservation = useRemoveReservationMutation(activityId);
  const submit = useSubmitOnce();

  useDismiss([fieldRef], () => setIsListOpen(false), isListOpen);

  const isSearchDone =
    !selectedMember && debouncedName.length >= 2 && !memberSearch.isFetching;
  const matches = isSearchDone ? (memberSearch.data ?? []) : [];
  const showList =
    isListOpen &&
    !selectedMember &&
    debouncedName.length >= 2 &&
    (memberSearch.isFetching || matches.length > 0);
  const showGuestHint = isSearchDone && matches.length === 0;

  const handleReserve = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fullName = selectedMember?.fullName ?? name.trim();
    if (!fullName) return;

    void submit.run(async () => {
      try {
        await reservePerson.mutateAsync(
          selectedMember
            ? { townId, memberId: selectedMember.id }
            : { townId, fullName },
        );
        setName('');
        setSelectedMember(null);
      } catch (error) {
        const details =
          error instanceof ApiError &&
          error.errorCode === ErrorCode.RESERVATION_ALREADY_EXISTS
            ? error.details
            : undefined;
        if (details && typeof details.reservationId === 'string') {
          setExisting({
            id: details.reservationId,
            fullName:
              typeof details.fullName === 'string'
                ? details.fullName
                : fullName,
          });
        } else {
          ErrorService.handle(error);
        }
      }
    });
  };

  const reservations = reservationRoster.data ?? [];
  const canReserve = reservationInfo.data?.isExpired === false;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
      <section className="flex flex-col gap-4 rounded-xl border border-surface-container-highest bg-white p-5 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-on-surface">
              {t('activities:reservations.rosterTitle')}
            </h3>
            <p className="mt-1 text-xs text-on-surface-variant">
              {t('activities:reservations.rosterHint')}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-surface-container-low px-2.5 py-1 text-xs font-bold text-on-surface-variant">
            {reservations.length}
          </span>
        </div>

        {reservationInfo.isLoading ? (
          <p className="py-6 text-center text-xs text-outline">
            {t('activities:reservations.loading')}
          </p>
        ) : reservationInfo.isError || reservationInfo.data?.isExpired ? (
          <p
            className="rounded-md bg-error-container/40 p-3 text-xs text-error"
            role="alert"
          >
            {t('activities:reservations.unavailable')}
          </p>
        ) : reservations.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-surface-container-highest px-4 py-8 text-center">
            <UsersThree size={24} className="text-outline" />
            <p className="text-xs font-semibold text-on-surface">
              {t('activities:reservations.emptyTitle')}
            </p>
            <p className="max-w-sm text-xs text-outline">
              {t('activities:reservations.emptyHint')}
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
            {t('activities:reservations.addTitle')}
          </h3>
          <p className="mt-1 text-xs text-on-surface-variant">
            {t('activities:reservations.addHint')}
          </p>
        </div>

        <form className="flex flex-col gap-3" onSubmit={handleReserve}>
          <label
            htmlFor="activity-reservation-name"
            className="text-xs font-semibold text-on-surface"
          >
            {t('activities:reservations.nameLabel')}
          </label>
          <div
            ref={fieldRef}
            className="relative"
            onBlur={(event) => {
              // Leaving the field and its list closes the list.
              if (!fieldRef.current?.contains(event.relatedTarget as Node)) {
                setIsListOpen(false);
              }
            }}
          >
            <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-outline">
              <MagnifyingGlass size={15} />
            </div>
            <Input
              id="activity-reservation-name"
              value={selectedMember?.fullName ?? name}
              onChange={(event) => {
                setSelectedMember(null);
                setName(event.target.value);
                setIsListOpen(true);
              }}
              onFocus={() => setIsListOpen(true)}
              autoComplete="off"
              placeholder={t('activities:reservations.namePlaceholder')}
              className="pl-9"
            />
            {showList && (
              <div
                className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-md border border-surface-container-highest bg-white p-1 shadow-lg"
                role="listbox"
                aria-label={t('activities:reservations.memberMatches')}
                // Keeps the focus in the field, so the list is still there
                // when the click arrives.
                onMouseDown={(event) => event.preventDefault()}
              >
                {memberSearch.isFetching ? (
                  <p className="px-3 py-2 text-xs text-outline">
                    {t('activities:reservations.searching')}
                  </p>
                ) : (
                  matches.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => {
                        setSelectedMember(member);
                        setName(member.fullName);
                        setIsListOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-sm px-2 py-2 text-left hover:bg-surface-container-low"
                    >
                      <UserAvatar
                        avatarUrl={member.avatarUrl}
                        name={member.fullName}
                        size="xs"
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
                )}
              </div>
            )}
          </div>
          {showGuestHint && (
            <p className="text-[11px] text-outline">
              {t('activities:reservations.noMatches')}
            </p>
          )}

          {selectedMember && (
            <p className="text-[11px] text-brand-secondary">
              {t('activities:reservations.memberSelected', {
                name: selectedMember.fullName,
              })}
            </p>
          )}

          <Button
            type="submit"
            disabled={
              (!selectedMember && !name.trim()) ||
              submit.isRunning ||
              !canReserve
            }
          >
            <UserPlus size={15} />
            {submit.isRunning
              ? t('activities:reservations.saving')
              : t('activities:reservations.save')}
          </Button>
        </form>
      </section>

      <ConfirmDestructiveDialog
        isOpen={existing !== null}
        onClose={() => {
          setExisting(null);
        }}
        onConfirm={async () => {
          if (existing) await removeReservation.mutateAsync(existing.id);
        }}
        isConfirming={removeReservation.isPending}
        title={t('activities:reservations.duplicateTitle')}
        message={t('activities:reservations.duplicateMessage', {
          name: existing?.fullName ?? '',
        })}
        confirmLabel={t('activities:reservations.duplicateRemove')}
        confirmingLabel={t('activities:reservations.duplicateRemoving')}
      />
    </div>
  );
};
