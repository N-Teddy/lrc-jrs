/** Top-level sub-views of the activities feature. */
export enum ActivitySubView {
  List = 'list',
  Details = 'details',
  Attendance = 'attendance',
}

/** Detail tabs inside an activity. */
export enum ActivityDetailTab {
  Overview = 'overview',
  Attendance = 'attendance',
  Reservations = 'reservations',
  Report = 'report',
  History = 'history',
}

/** Deep-link targets accepted by the activities feature. */
export enum ActivitySubTab {
  Schedule = 'schedule',
  Overview = 'overview',
  Attendance = 'attendance',
  Report = 'report',
  History = 'history',
  AuditLog = 'audit-log',
}
