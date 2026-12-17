import type { NotificationCategory } from '../constants/notification-categories.constant.js';
import type { UserRole } from '../constants/roles.constant.js';

/** Why the server ended the sessions of someone who is connected. */
export type SessionEndReason =
  | 'SIGNED_OUT'
  | 'ACCESS_REVOKED'
  /** Password, contact details, town or rights changed. */
  | 'ACCOUNT_CHANGED';

export type NotificationLevel = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';

export type NotificationAction =
  | 'ACTIVITY_CREATED'
  | 'ACTIVITY_UPDATED'
  | 'ACTIVITY_RESCHEDULED'
  | 'ACTIVITY_LOCATION_CHANGED'
  | 'ACTIVITY_CANCELLED'
  | 'ACTIVITY_REOPENED'
  | 'ACTIVITY_COMPLETED'
  | 'ACTIVITY_DELETED'
  | 'ATTENDANCE_RECORDED'
  | 'ATTENDANCE_LOCKED'
  | 'ATTENDANCE_UNLOCKED'
  | 'REPORT_UPLOADED'
  | 'REPORT_DELETED'
  | 'DRIVE_FILE_UPLOADED'
  | 'DRIVE_FILE_DELETED'
  | 'MEMBER_REGISTERED'
  | 'MEMBER_UPDATED'
  | 'MEMBER_DELETED'
  | 'MEMBER_INTAKE_SUBMITTED'
  | 'MEMBER_INTAKE_APPROVED'
  | 'MEMBER_INTAKE_REJECTED'
  | 'TOWN_TRANSFER'
  | 'ACCESS_GRANTED'
  | 'ACCESS_REVOKED'
  | 'ROLE_CHANGED'
  | 'TOWN_SCOPE_UPDATED'
  | 'PASSWORD_CHANGED'
  | 'MEMBER_BIRTHDAY_UPCOMING_7D'
  | 'MEMBER_BIRTHDAY_TODAY'
  | 'SYSTEM_ANNOUNCEMENT';

export type NotificationResourceType =
  | 'ACTIVITY'
  | 'MEMBER'
  | 'BIRTHDAY'
  | 'TOWN_TRANSFER'
  | 'ATTENDANCE'
  | 'ACCESS'
  | 'INTAKE'
  | 'REPORT'
  | 'DRIVE_FILE'
  | 'SYSTEM';

export type NotificationPlatform = 'ios' | 'android' | 'desktop';

export interface NotificationResource {
  entityType: NotificationResourceType;
  entityId?: string;
  townId?: string;
  subTab?: string;
  metadata?: Record<string, unknown>;
}

export interface INotification {
  _id: string;
  recipientId: string;
  townId?: string;
  level: NotificationLevel;
  action?: NotificationAction;
  titleKey: string;
  titleParams?: Record<string, string | number>;
  bodyKey: string;
  bodyParams?: Record<string, string | number>;
  resource?: NotificationResource;
  read: boolean;
  readAt?: string;
  createdAt: string;
}

export interface NotificationTarget {
  userIds?: string[];
  roles?: UserRole[];
  townId?: string;
  townIds?: string[];
  global?: boolean;
  excludeUserIds?: string[];
}

export interface IPushToken {
  token: string;
  platform: NotificationPlatform;
  deviceName?: string;
  updatedAt: string;
}

export interface NotificationQueryDto {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
  category?: NotificationCategory;
  townId?: string;
  /** Words to find in the title or body, in French or English. */
  q?: string;
}

export interface NotificationStatsDto {
  unreadCount: number;
}

export interface RegisterPushTokenDto {
  token: string;
  platform: NotificationPlatform;
  deviceName?: string;
}
