import {
  toast,
  useAllMembersQuery,
  useAttendanceQuery,
  useAuth,
  useMembersQuery,
  useRecordAttendanceMutation,
  useTranslation,
} from '@jrs/client-core';
import {
  ActivityStatus,
  AttendanceStatus,
  AttendeeType,
  type IActivity,
  type IGuestInfo,
} from '@jrs/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { matchesSearch } from '../../../shared/filtering';
import { canManageActivity } from '../utils/activity-permissions.utils';
import { isActivityStarted } from '../utils/activity-ui.utils';
import {
  applyEdits,
  buildRoster,
  editGuest,
  editMembers,
  guestKey,
  hasEdits,
  type MemberRow,
  markNow,
  NO_EDITS,
  type RosterEdits,
  type RosterMember,
} from '../utils/roster.utils';

const { PRESENT, ABSENT } = AttendanceStatus;
const isPresent = (row: { status: AttendanceStatus }) => row.status === PRESENT;
const opposite = (status: AttendanceStatus) =>
  status === PRESENT ? ABSENT : PRESENT;

/** Unsaved marks, kept while the app is open so leaving the page loses nothing. */
const drafts = new Map<string, RosterEdits>();
const draftKey = (userId: string | undefined, activityId: string) =>
  `${userId}:${activityId}`;

export const hasUnsavedAttendance = (
  userId: string | undefined,
  activityId: string,
): boolean => drafts.has(draftKey(userId, activityId));

export type AttendanceRoster = ReturnType<typeof useAttendanceRoster>;

export function useAttendanceRoster(activity: IActivity) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const key = draftKey(user?.id, activity.id);
  const [draft, setDraft] = useState(() => drafts.get(key) ?? NO_EDITS);
  const [memberSearch, setMemberSearch] = useState('');

  const canManage = canManageActivity(user, activity);
  const attendanceQuery = useAttendanceQuery(activity.id);
  // Only those who manage the activity may list members. Everyone else gets
  // the people who may attend with the attendance, without their contacts.
  const townMembersQuery = useAllMembersQuery(
    activity.includedTownIds?.length
      ? { townIds: [activity.townId, ...activity.includedTownIds].join(',') }
      : { townId: activity.townId },
    { enabled: canManage },
  );
  const recordAttendance = useRecordAttendanceMutation();

  const attendance = attendanceQuery.data;
  const townMembers: readonly RosterMember[] | undefined = canManage
    ? townMembersQuery.data?.items
    : attendance?.people;
  const isLoading =
    attendanceQuery.isLoading || (canManage && townMembersQuery.isLoading);
  const isError = !isLoading && !(attendance && townMembers);
  const isReady = !isLoading && !isError;
  /** Nothing was ever saved: saving the list as it is still counts. */
  const isNeverSaved = isReady && !attendance?.recordedAt;

  const isCancelled = activity.status === ActivityStatus.CANCELLED;
  const isStarted = isActivityStarted(activity.startDate);
  const isLocked = Boolean(activity.isAttendanceLocked || attendance?.isLocked);
  const isEditable =
    canManage && isStarted && !isCancelled && !isLocked && isReady;
  const isSaving = recordAttendance.isPending;

  const edits = isEditable ? draft : NO_EDITS;
  const isDirty = hasEdits(edits);
  const saved = useMemo(
    () => buildRoster(townMembers ?? [], attendance),
    [townMembers, attendance],
  );
  const { members, guests } = useMemo(() => {
    const roster = applyEdits(saved, edits);
    return {
      members: [...roster.members.values()],
      guests: [...roster.guests.values()],
    };
  }, [saved, edits]);

  const updateDraft = (next: RosterEdits) => {
    if (hasEdits(next)) drafts.set(key, next);
    else drafts.delete(key);
    setDraft(next);
  };

  // Tell people who leave with unsaved marks that they can still come back.
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;
  const translateRef = useRef(t);
  translateRef.current = t;
  useEffect(
    () => () => {
      if (isDirtyRef.current) {
        toast.warning(translateRef.current('activities:roster.unsavedKept'));
      }
    },
    [],
  );

  // Someone from a town that isn't invited can still attend, so a search looks
  // everywhere.
  const search = memberSearch.trim();
  const remoteSearch = useDebouncedValue(search);
  const searchQuery = useMembersQuery(
    { search: remoteSearch, townId: 'all', limit: 50 },
    { enabled: isEditable && Boolean(remoteSearch) },
  );
  const visibleMembers = useMemo<MemberRow[]>(() => {
    const listed = isLocked ? members.filter(isPresent) : members;
    if (!search) return listed;
    const matches = listed.filter(({ member }) =>
      [
        member.fullName,
        member.phoneNumber,
        member.role,
        member.homeTown?.name,
      ].some((value) => matchesSearch(value, search)),
    );
    if (!isEditable || search !== remoteSearch) return matches;
    const listedIds = new Set(listed.map(({ member }) => member.id));
    const visitors = (searchQuery.data?.items ?? [])
      .filter((member) => !listedIds.has(member.id))
      .map((member) => ({ member, status: ABSENT }));
    return [...matches, ...visitors];
  }, [members, search, remoteSearch, searchQuery.data, isLocked, isEditable]);

  const membersPresent = members.filter(isPresent).length;
  const guestsPresent = guests.filter(isPresent).length;
  const totalMembers =
    (canManage ? townMembersQuery.data?.total : townMembers?.length) ??
    members.length;

  // While searching, "all" means the listed members the search shows.
  const listedIds = new Set(members.map(({ member }) => member.id));
  const bulkTargets = search
    ? visibleMembers.filter(({ member }) => listedIds.has(member.id))
    : members;
  const setAllMembers = (status: AttendanceStatus) =>
    updateDraft(
      editMembers(
        saved,
        edits,
        bulkTargets
          .filter((row) => row.status !== status)
          .map((row) => ({ member: row.member, ...markNow(status) })),
      ),
    );

  const toggleMember = ({ member, status }: MemberRow) =>
    updateDraft(
      editMembers(saved, edits, [{ member, ...markNow(opposite(status)) }]),
    );

  const toggleGuest = (guest: (typeof guests)[number]) =>
    updateDraft(
      editGuest(saved, edits, guest.key, {
        key: guest.key,
        guestInfo: guest.guestInfo,
        ...markNow(opposite(guest.status)),
      }),
    );

  const removeGuest = (guestId: string) =>
    updateDraft(editGuest(saved, edits, guestId, null));

  /** Returns false when someone with that name is already on the list. */
  const addGuest = (guestInfo: IGuestInfo): boolean => {
    const newKey = guestKey(guestInfo.fullName);
    if (guests.some((guest) => guest.key === newKey)) return false;
    updateDraft(
      editGuest(saved, edits, newKey, {
        key: newKey,
        guestInfo,
        ...markNow(PRESENT),
      }),
    );
    return true;
  };

  /** Returns false when saving failed. The error is already on screen. */
  const save = async (): Promise<boolean> => {
    if (!attendance) return false;
    try {
      await recordAttendance.mutateAsync({
        activityId: activity.id,
        dto: {
          activityId: activity.id,
          expectedVersion: attendance.version,
          attendees: [
            ...members.map(({ member, status, checkInTime }) => ({
              attendeeType: AttendeeType.MEMBER,
              memberId: member.id,
              status,
              checkInTime,
            })),
            ...guests.map(({ guestInfo, status, checkInTime }) => ({
              attendeeType: AttendeeType.GUEST,
              guestInfo,
              status,
              checkInTime,
            })),
          ],
        },
      });
      updateDraft(NO_EDITS);
      return true;
    } catch {
      // Someone else may have saved first: show their marks under ours.
      void attendanceQuery.refetch();
      return false;
    }
  };

  return {
    canManage,
    isLoading,
    isError,
    isRetrying: attendanceQuery.isFetching || townMembersQuery.isFetching,
    retry: () => {
      if (!attendance) void attendanceQuery.refetch();
      if (canManage && !townMembers) void townMembersQuery.refetch();
    },
    isCancelled,
    isStarted,
    isLocked,
    isEditable,
    isSaving,
    isDirty,
    isNeverSaved,
    memberSearch,
    setMemberSearch,
    isSearching: searchQuery.isFetching,
    visibleMembers,
    guests,
    totals: {
      members: totalMembers,
      membersPresent,
      guestsPresent,
      present: membersPresent + guestsPresent,
      rate: totalMembers
        ? Math.round((membersPresent / totalMembers) * 100)
        : 0,
    },
    toggleMember,
    /** How many members "mark all" acts on while a search is active. */
    bulkCount: search ? bulkTargets.length : undefined,
    markAllPresent: () => setAllMembers(PRESENT),
    clearAll: () => setAllMembers(ABSENT),
    toggleGuest,
    removeGuest,
    addGuest,
    save,
  };
}
