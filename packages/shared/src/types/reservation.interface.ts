import type { ActivityType } from '../constants/activity.constant.js';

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
