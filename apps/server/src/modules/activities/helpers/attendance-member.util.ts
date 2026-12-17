import {
  type IAttendanceItem,
  type IAttendanceMemberSummary,
  UserRole,
} from '@jrs/shared';
import { Types } from 'mongoose';
import { refId } from '../../../core/utils/ref-id.util';
import type { User } from '../../../database/schemas';
import { APPROVED_MEMBER_FILTER } from '../../../shared/approved-member-filter';

/** What `toAttendanceMember` needs: pass it as the `select` of a populate. */
export const ATTENDANCE_MEMBER_FIELDS =
  'fullName phoneNumber email role homeTownId avatarUrl';

type PopulatedMember = Pick<User, 'fullName' | 'homeTownId'> &
  Partial<Pick<User, 'phoneNumber' | 'email' | 'role' | 'avatarUrl'>> & {
    _id: Types.ObjectId;
  };

/** The member a populated reference points to, if that member still exists. */
export function toAttendanceMember(
  ref: unknown,
): IAttendanceMemberSummary | undefined {
  if (!ref || ref instanceof Types.ObjectId) return undefined;
  const member = ref as PopulatedMember;
  return {
    id: member._id.toString(),
    fullName: member.fullName,
    phoneNumber: member.phoneNumber ?? '',
    email: member.email,
    role: member.role ?? UserRole.MEMBER,
    homeTownId: refId(member.homeTownId),
    avatarUrl: member.avatarUrl,
  };
}

/** Who may be put on a roster: not erased, not waiting for review, not refused. */
export const ELIGIBLE_ATTENDEE_FILTER = {
  isAnonymized: { $ne: true },
  ...APPROVED_MEMBER_FILTER,
};

/** A roster line as a reader who doesn't manage the activity sees it. */
export function withoutContacts(item: IAttendanceItem): IAttendanceItem {
  return {
    ...item,
    member: item.member && {
      ...item.member,
      phoneNumber: '',
      email: undefined,
      role: undefined,
    },
    guestInfo: item.guestInfo && { fullName: item.guestInfo.fullName },
  };
}
