import type { NotificationResourceType } from '../types/notification.interface.js';

/** The filters of the notification list, and what each one shows. */
export const NOTIFICATION_CATEGORIES = {
  ACTIVITY: ['ACTIVITY', 'REPORT', 'DRIVE_FILE'],
  ATTENDANCE: ['ATTENDANCE'],
  MEMBER: ['MEMBER', 'INTAKE', 'BIRTHDAY'],
  TRANSFER: ['TOWN_TRANSFER'],
  SECURITY: ['ACCESS', 'SYSTEM'],
} as const satisfies Record<string, readonly NotificationResourceType[]>;

export type NotificationCategory = keyof typeof NOTIFICATION_CATEGORIES;
