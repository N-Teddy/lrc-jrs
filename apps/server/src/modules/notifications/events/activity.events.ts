/** Shared by every event about an activity, its attendance or its reports. */
export interface ActivityEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  /** Every town to notify: host, venue and included towns. */
  townIds: string[];
  actorId: string;
  actorName: string;
}

export interface ActivityCreatedEvent extends ActivityEvent {
  scheduledDate: string;
}

export interface ActivityUpdatedEvent extends ActivityEvent {
  /** Picks the message: rescheduled, moved, or simply updated. */
  changedFields: ('date' | 'location')[];
  newDate?: string;
  newLocation?: string;
  /** Towns taken out of the activity: no longer in `townIds`. */
  removedTownIds?: string[];
}

export interface AttendanceRecordedEvent extends ActivityEvent {
  attendeeCount: number;
}
