import type {
  AttendanceStatus,
  AttendeeType,
} from '../constants/activity.constant.js';
import type { UserRole } from '../constants/roles.constant.js';
import type { IActivity } from './activity.interface.js';
import type { ITown } from './town.interface.js';

export interface IGuestInfo {
  fullName: string;
  phoneNumber?: string;
  notes?: string;
}

export interface IAttendanceMemberSummary {
  id: string;
  fullName: string;
  phoneNumber: string;
  email?: string;
  /** Left out for a reader who doesn't manage the activity. */
  role?: UserRole;
  homeTownId: string;
  avatarUrl?: string;
}

/**
 * Someone who may attend, as shown to a reader who doesn't manage the
 * activity: no phone number, e-mail or role.
 */
export interface IAttendancePerson {
  id: string;
  fullName: string;
  homeTownId: string;
  homeTown?: ITown;
  avatarUrl?: string;
}

export interface IAttendanceItem {
  id?: string;
  attendeeType: AttendeeType;
  memberId?: string;
  member?: IAttendanceMemberSummary;
  guestInfo?: IGuestInfo;
  checkInTime: string;
  status: AttendanceStatus;
}

export interface IAttendance {
  id: string;
  activityId: string;
  activity?: IActivity;
  recordedBy: string;
  recordedAt: string;
  isLocked?: boolean;
  version: number;
  lockedAt?: string;
  lockedBy?: string;
  lockReason?: string;
  attendees: IAttendanceItem[];
  /**
   * The members of the venue and included towns. Only sent to readers who
   * don't manage the activity, who can't list members themselves.
   */
  people?: IAttendancePerson[];
  summary: {
    totalPresent: number;
    membersPresent: number;
    guestsPresent: number;
  };
}

export interface IRecordAttendanceItemDto {
  attendeeType: AttendeeType;
  memberId?: string;
  guestInfo?: IGuestInfo;
  status: AttendanceStatus;
  checkInTime?: string;
}

export interface IRecordAttendanceDto {
  activityId?: string;
  expectedVersion: number;
  attendees: IRecordAttendanceItemDto[];
}

export type MemberEngagementLevel =
  | 'COMMITTED'
  | 'OCCASIONAL'
  | 'IRREGULAR'
  | 'NEEDS_FOLLOW_UP'
  | 'NEW';

export interface IMemberVisitedHub {
  townId: string;
  townName: string;
  townCode: string;
  visitCount: number;
}

export interface IMemberAttendanceHistoryItem {
  id: string;
  activityId: string;
  activityTitle: string;
  activityType: string;
  startDate: string;
  endDate: string;
  venue?: string;
  townId: string;
  townName: string;
  townCode: string;
  isExternal: boolean;
  status: AttendanceStatus;
  checkInTime?: string;
}

export interface IMemberAttendanceHistoryResponse {
  memberId: string;
  totalAttended: number;
  totalAbsent: number;
  hubActivitiesCount: number;
  hubAttendanceRate: number;
  externalVisitsCount: number;
  consecutiveAttended: number;
  consecutiveMissed: number;
  engagementLevel: MemberEngagementLevel;
  recentTurnoutRatio: string;
  visitedHubs: IMemberVisitedHub[];
  totalRecords: number;
  isTruncated: boolean;
  items: IMemberAttendanceHistoryItem[];
}
