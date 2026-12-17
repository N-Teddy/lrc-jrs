import type {
  ActivityStatus,
  ActivityType,
} from '../constants/activity.constant.js';
import type { ITown } from './town.interface.js';

export interface IActivityChangeLog {
  id: string;
  changeType:
    | 'RESCHEDULED'
    | 'LOCATION_CHANGED'
    | 'STATUS_CHANGED'
    | 'CANCELLED'
    | 'REOPENED'
    | 'ATTENDANCE_LOCK_OVERRIDE'
    | 'TYPE_CHANGED'
    | 'PARTICIPANTS_CHANGED'
    | 'DETAILS_CHANGED'
    | 'UPDATED';
  changedBy: string;
  changedByName: string;
  changedAt: string;
  previousValues: {
    startDate?: string;
    endDate?: string;
    townId?: string;
    locationVenue?: string;
    status?: ActivityStatus;
    title?: string;
    activityType?: ActivityType;
    notes?: string;
    includedTownIds?: string[];
    isAttendanceLocked?: boolean;
  };
  newValues: {
    startDate?: string;
    endDate?: string;
    townId?: string;
    locationVenue?: string;
    status?: ActivityStatus;
    title?: string;
    activityType?: ActivityType;
    notes?: string;
    includedTownIds?: string[];
    isAttendanceLocked?: boolean;
  };
  reason?: string;
}

export interface IActivityReport {
  fileId: string;
  filename: string;
  webViewLink?: string;
  uploadedBy: string;
  uploadedByName?: string;
  uploadedAt: string;
  summary?: string;
  folderId?: string;
  fileSize?: number;
  uploadId?: string;
}

export interface IActivity {
  id: string;
  title: string;
  activityType: ActivityType;
  startDate: string;
  endDate: string;
  townId: string;
  town?: ITown;
  locationVenue?: string;
  notes?: string;
  hostTownId: string;
  hostTown?: ITown;
  includedTownIds?: string[];
  includedTowns?: ITown[];
  status: ActivityStatus;
  changeHistory: IActivityChangeLog[];
  attendanceCount?: {
    members: number;
    guests: number;
    total: number;
  };
  isAttendanceLocked?: boolean;
  attendanceLockedAt?: string;
  attendanceLockedBy?: string;
  attendanceLockedByName?: string;
  report?: IActivityReport;
  reports?: IActivityReport[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  /** Raised by every change; send it back as `expectedVersion` to edit. */
  editVersion?: number;
}

export interface ICreateActivityDto {
  title: string;
  activityType: ActivityType;
  startDate: string;
  endDate?: string;
  townId: string;
  notes?: string;
  hostTownId?: string;
  includedTownIds?: string[];
  status?: ActivityStatus;
}

export interface IUpdateActivityDto {
  title?: string;
  activityType?: ActivityType;
  startDate?: string;
  endDate?: string;
  townId?: string;
  notes?: string;
  status?: ActivityStatus;
  changeReason?: string;
  includedTownIds?: string[];
  /**
   * The `editVersion` the form was loaded with. When someone else saved since,
   * the edit is refused with ERR_ACTIVITY_VERSION_CONFLICT.
   */
  expectedVersion?: number;
}

export interface IActivityQueryDto {
  page?: number;
  limit?: number;
  townId?: string;
  hostTownId?: string;
  year?: number;
  month?: number;
  activityType?: ActivityType;
  status?: ActivityStatus;
  search?: string;
}

export interface IActivityStats {
  totalActivities: number;
  upcomingCount: number;
  completedCount: number;
  /** People present per completed activity, not a percentage. */
  averageAttendees: number;
  totalGuestsReached: number;
  typeBreakdown: Record<ActivityType, number>;
}

export interface IPaginatedActivitiesResponse {
  items: IActivity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
