export interface ReportUploadedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  /** Every town to notify: host, venue and included towns. */
  townIds: string[];
  actorId: string;
  actorName: string;
}

export interface ReportDeletedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  /** Every town to notify: host, venue and included towns. */
  townIds: string[];
  actorId: string;
  actorName: string;
}
