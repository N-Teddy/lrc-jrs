export interface AttendanceRecordedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  /** Every town to notify: host, venue and included towns. */
  townIds: string[];
  actorId: string;
  actorName: string;
  attendeeCount: number;
}

export interface AttendanceLockedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  /** Every town to notify: host, venue and included towns. */
  townIds: string[];
  actorId: string;
  actorName: string;
}

export interface AttendanceUnlockedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  /** Every town to notify: host, venue and included towns. */
  townIds: string[];
  actorId: string;
  actorName: string;
}
