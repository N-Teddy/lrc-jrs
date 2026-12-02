export interface AttendanceRecordedEvent {
  activityId: string;
  activityTitle: string;
  townId: string;
  actorId: string;
  actorName: string;
  attendeeCount: number;
}

export interface AttendanceLockedEvent {
  activityId: string;
  activityTitle: string;
  townId: string;
  actorId: string;
  actorName: string;
}

export interface AttendanceUnlockedEvent {
  activityId: string;
  activityTitle: string;
  townId: string;
  actorId: string;
  actorName: string;
}
