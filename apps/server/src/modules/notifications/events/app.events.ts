export const AppEvent = {
  // Auth
  AUTH_PASSWORD_CHANGED: 'auth.password_changed',
  AUTH_ACCOUNT_SETUP_COMPLETE: 'auth.account_setup_complete',
  AUTH_PASSWORD_RESET_REQUESTED: 'auth.password_reset_requested',

  // Users / Members
  USER_MEMBER_REGISTERED: 'user.member_registered',
  USER_MEMBER_UPDATED: 'user.member_updated',
  USER_MEMBER_DELETED: 'user.member_deleted',
  USER_MEMBER_TRANSFERRED: 'user.member_transferred',

  // Access & roles
  USER_ACCESS_GRANTED: 'user.access_granted',
  USER_ACCESS_REVOKED: 'user.access_revoked',
  USER_ROLE_CHANGED: 'user.role_changed',
  USER_PC_APPOINTED: 'user.pc_appointed',
  USER_PC_STEPPED_DOWN: 'user.pc_stepped_down',
  USER_TOWN_SCOPE_UPDATED: 'user.town_scope_updated',
  USER_CREDENTIALS_ISSUED: 'user.credentials_issued',

  // Activities
  ACTIVITY_CREATED: 'activity.created',
  ACTIVITY_UPDATED: 'activity.updated',
  ACTIVITY_RESCHEDULED: 'activity.rescheduled',
  ACTIVITY_LOCATION_CHANGED: 'activity.location_changed',
  ACTIVITY_CANCELLED: 'activity.cancelled',
  ACTIVITY_REOPENED: 'activity.reopened',
  ACTIVITY_COMPLETED: 'activity.completed',
  ACTIVITY_DELETED: 'activity.deleted',

  // Attendance
  ATTENDANCE_RECORDED: 'attendance.recorded',
  ATTENDANCE_LOCKED: 'attendance.locked',
  ATTENDANCE_UNLOCKED: 'attendance.unlocked',

  // Reports
  REPORT_UPLOADED: 'report.uploaded',
  REPORT_DELETED: 'report.deleted',

  // Drive files
  DRIVE_FILE_UPLOADED: 'drive.file_uploaded',
  DRIVE_FILE_DELETED: 'drive.file_deleted',

  // Member intake / registration links
  INTAKE_SUBMITTED: 'intake.submitted',
  INTAKE_APPROVED: 'intake.approved',
  INTAKE_REJECTED: 'intake.rejected',
  REGISTRATION_LINK_DEACTIVATED: 'registration_link.deactivated',

  // Scheduled reminders (cron-triggered)
  REMINDER_BIRTHDAY_TODAY: 'reminder.birthday_today',
  REMINDER_BIRTHDAY_UPCOMING: 'reminder.birthday_upcoming',

  // System
  SYSTEM_ANNOUNCEMENT: 'system.announcement',
} as const;

export type AppEventName = (typeof AppEvent)[keyof typeof AppEvent];
