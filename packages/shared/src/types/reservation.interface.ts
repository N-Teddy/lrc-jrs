import type { ActivityType } from '../constants/activity.constant.js';
import type { IAttendanceMemberSummary } from './attendance.interface.js';

export interface IReservationPublicMember {
  id: string;
  fullName: string;
  avatarUrl?: string;
  townName?: string;
}

export interface IReservation {
  id: string;
  memberId?: string;
  fullName: string;
  avatarUrl?: string;
  townName?: string;
  member?: IAttendanceMemberSummary;
  reservedAt: string;
}

export interface IReservationPublicInfo {
  token: string;
  title: string;
  activityId: string;
  activityTitle: string;
  activityType: ActivityType;
  startDate: string;
  endDate: string;
  townName: string;
  expiresAt: string;
  isExpired: boolean;
  isActive: boolean;
  reservations: IReservation[];
}

export interface IReservationEligibilitySettings {
  activityTypes: ActivityType[];
}
