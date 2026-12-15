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

export interface DriveFileUploadedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  /** Every town to notify: host, venue and included towns. */
  townIds: string[];
  fileName: string;
  actorId: string;
  actorName: string;
}

export interface DriveFileDeletedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  /** Every town to notify: host, venue and included towns. */
  townIds: string[];
  fileName: string;
  actorId: string;
  actorName: string;
}
