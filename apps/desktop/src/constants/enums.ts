/** Detail tabs inside an activity. */
export enum ActivityDetailTab {
  Overview = 'overview',
  Attendance = 'attendance',
  Reservations = 'reservations',
  Report = 'report',
  History = 'history',
}

/**
 * Available content view modes for directory-style features.
 * Most features support table/grid; activities additionally supports calendar.
 */
export enum ViewMode {
  Table = 'table',
  Grid = 'grid',
  Calendar = 'calendar',
}

/** View modes supported by features without a calendar view. */
export type TableGridViewMode = ViewMode.Table | ViewMode.Grid;

/** Account state filter for the access/accounts directory. */
export enum AccountStateFilter {
  All = 'ALL',
  Active = 'ACTIVE',
  Pending = 'PENDING',
  Revoked = 'REVOKED',
}

/** Scope filter for member attendance history records. */
export enum AttendanceScopeFilter {
  All = 'ALL',
  Home = 'HOME',
  External = 'EXTERNAL',
}

/** Sort options for the drive explorer file list. */
export enum DriveSortBy {
  DateDesc = 'date_desc',
  DateAsc = 'date_asc',
  NameAsc = 'name_asc',
  SizeDesc = 'size_desc',
}

/** Tabs inside the member detail page. */
export enum MemberDetailTab {
  Identity = 'identity',
  Transfers = 'transfers',
  Attendance = 'attendance',
  Access = 'access',
}

/** Sub-tabs of the members feature. */
export enum MemberSubTab {
  Directory = 'directory',
  Access = 'access',
  Reviews = 'reviews',
}

/** Selection mode of the shared date period filter. */
export enum PeriodMode {
  All = 'all',
  Year = 'year',
  Month = 'month',
}

/** Sort direction for list views that order by recency. */
export enum SortOrder {
  Newest = 'NEWEST',
  Oldest = 'OLDEST',
}

/** Transfer direction filter values (relative to the active hub). */
export enum DirectionFilter {
  All = 'ALL',
  Inbound = 'INBOUND',
  Outbound = 'OUTBOUND',
}
