import {
  AttendanceStatus,
  AttendeeType,
  type IAttendance,
  type IGuestInfo,
  type IUser,
} from '@jrs/shared';

interface Mark {
  status: AttendanceStatus;
  checkInTime?: string;
}

/**
 * The profile fields a row needs. Saved attendance has no more than these, and
 * someone who only reads the activity gets no phone number or role.
 */
export type RosterMember = Pick<IUser, 'id' | 'fullName' | 'homeTownId'> &
  Partial<Pick<IUser, 'phoneNumber' | 'role' | 'homeTown' | 'avatarUrl'>>;

export interface MemberRow extends Mark {
  member: RosterMember;
}

export interface GuestRow extends Mark {
  key: string;
  guestInfo: IGuestInfo;
}

/**
 * Only what the user changed and hasn't saved yet. It is applied on top of the
 * latest saved list, so a refresh can't wipe it.
 */
export interface RosterEdits {
  members: ReadonlyMap<string, MemberRow>;
  /** `null` means the guest was removed. */
  guests: ReadonlyMap<string, GuestRow | null>;
}

export interface Roster {
  members: ReadonlyMap<string, MemberRow>;
  guests: ReadonlyMap<string, GuestRow>;
}

export const NO_EDITS: RosterEdits = { members: new Map(), guests: new Map() };

export const hasEdits = (edits: RosterEdits): boolean =>
  edits.members.size > 0 || edits.guests.size > 0;

const toMark = (status: AttendanceStatus, checkInTime?: string): Mark =>
  status === AttendanceStatus.PRESENT
    ? { status, checkInTime }
    : { status: AttendanceStatus.ABSENT };

/** A new mark, with the arrival time when the person is present. */
export const markNow = (status: AttendanceStatus): Mark =>
  toMark(status, new Date().toISOString());

/** Saving gives guests new IDs, so their name identifies them. */
export const guestKey = (fullName: string): string =>
  fullName.trim().toLowerCase();

/** Town members (absent by default) plus everyone on the saved list. */
export function buildRoster(
  townMembers: readonly RosterMember[],
  attendance: IAttendance | undefined,
): Roster {
  const members = new Map<string, MemberRow>(
    townMembers.map((member) => [
      member.id,
      { member, ...toMark(AttendanceStatus.ABSENT) },
    ]),
  );
  const guests = new Map<string, GuestRow>();

  for (const item of attendance?.attendees ?? []) {
    const mark = toMark(item.status, item.checkInTime);
    if (item.attendeeType === AttendeeType.GUEST && item.guestInfo) {
      let key = guestKey(item.guestInfo.fullName);
      while (guests.has(key)) key += '+';
      guests.set(key, { key, guestInfo: item.guestInfo, ...mark });
    } else if (item.memberId) {
      const member = members.get(item.memberId)?.member ?? item.member;
      if (member) members.set(item.memberId, { member, ...mark });
    }
  }
  return { members, guests };
}

export function applyEdits(saved: Roster, edits: RosterEdits): Roster {
  const guests = new Map(saved.guests);
  for (const [key, guest] of edits.guests) {
    if (guest) guests.set(key, guest);
    else guests.delete(key);
  }
  return { members: new Map([...saved.members, ...edits.members]), guests };
}

/** Records a member's mark, or forgets it when it matches the saved list. */
export function editMembers(
  saved: Roster,
  edits: RosterEdits,
  rows: readonly MemberRow[],
): RosterEdits {
  const members = new Map(edits.members);
  for (const row of rows) {
    const savedStatus =
      saved.members.get(row.member.id)?.status ?? AttendanceStatus.ABSENT;
    if (row.status === savedStatus) members.delete(row.member.id);
    else members.set(row.member.id, row);
  }
  return { ...edits, members };
}

/** Records a guest, or removes them with `null`. */
export function editGuest(
  saved: Roster,
  edits: RosterEdits,
  key: string,
  guest: GuestRow | null,
): RosterEdits {
  const guests = new Map(edits.guests);
  const savedGuest = saved.guests.get(key);
  const isUnchanged = guest
    ? savedGuest?.guestInfo === guest.guestInfo &&
      savedGuest.status === guest.status
    : !savedGuest;
  if (isUnchanged) guests.delete(key);
  else guests.set(key, guest);
  return { ...edits, guests };
}
