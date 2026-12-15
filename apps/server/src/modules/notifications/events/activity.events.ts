export interface ActivityCreatedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  /** Every town to notify: host, venue and included towns. */
  townIds: string[];
  scheduledDate: string;
  actorId: string;
  actorName: string;
}

export interface ActivityUpdatedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  /** Every town to notify: host, venue and included towns. */
  townIds: string[];
  actorId: string;
  actorName: string;
  /** Subset of fields that changed — drives the specific action code emitted */
  changedFields: string[];
  newDate?: string;
  newLocation?: string;
}

export interface ActivityCancelledEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  /** Every town to notify: host, venue and included towns. */
  townIds: string[];
  actorId: string;
  actorName: string;
}

export interface ActivityReopenedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  /** Every town to notify: host, venue and included towns. */
  townIds: string[];
  actorId: string;
  actorName: string;
}

export interface ActivityCompletedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  /** Every town to notify: host, venue and included towns. */
  townIds: string[];
  actorId: string;
  actorName: string;
}

export interface ActivityDeletedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  /** Every town to notify: host, venue and included towns. */
  townIds: string[];
  actorId: string;
  actorName: string;
}

export interface SystemAnnouncementEvent {
  titleKey: string;
  bodyKey: string;
  bodyParams?: Record<string, string | number>;
  targetRoles?: string[];
}
