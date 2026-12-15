import { AttendanceStatus, AttendeeType } from '@jrs/shared';

export interface AttendanceCounts {
  members: number;
  guests: number;
  total: number;
}

/** Counts the people marked present, split by member and guest. */
export function countPresentByType(
  attendees:
    | ReadonlyArray<{ status?: string; attendeeType?: string }>
    | null
    | undefined,
): AttendanceCounts {
  let members = 0;
  let guests = 0;
  for (const item of attendees ?? []) {
    if (item.status !== AttendanceStatus.PRESENT) continue;
    if (item.attendeeType === AttendeeType.GUEST) guests++;
    else members++;
  }
  return { members, guests, total: members + guests };
}
