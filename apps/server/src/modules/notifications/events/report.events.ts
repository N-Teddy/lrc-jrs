export interface ReportUploadedEvent {
  activityId: string;
  activityTitle: string;
  townId: string;
  actorId: string;
  actorName: string;
}

export interface ReportDeletedEvent {
  activityId: string;
  activityTitle: string;
  townId: string;
  actorId: string;
  actorName: string;
}

export interface DriveFileUploadedEvent {
  activityId: string;
  activityTitle: string;
  townId: string;
  fileName: string;
  actorId: string;
  actorName: string;
}

export interface DriveFileDeletedEvent {
  activityId: string;
  activityTitle: string;
  townId: string;
  fileName: string;
  actorId: string;
  actorName: string;
}
