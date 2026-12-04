export interface ActivityCreatedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  includedTownIds: string[];
  scheduledDate: string;
  actorId: string;
  actorName: string;
}

export interface ActivityUpdatedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  includedTownIds: string[];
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
  includedTownIds: string[];
  actorId: string;
  actorName: string;
}

export interface ActivityReopenedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  includedTownIds: string[];
  actorId: string;
  actorName: string;
}

export interface ActivityCompletedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  includedTownIds: string[];
  actorId: string;
  actorName: string;
}

export interface ActivityDeletedEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  includedTownIds: string[];
  actorId: string;
  actorName: string;
}

export interface ActivityReminderEvent {
  activityId: string;
  activityTitle: string;
  hostTownId: string;
  hostPcId: string;
  hostPcPhone: string;
  hostPcLocale: 'fr' | 'en';
  daysUntil: number;
  scheduledDate: string;
}

export interface ActivityParticipatingReminderEvent {
  activityId: string;
  activityTitle: string;
  townId: string;
  pcId: string;
  pcPhone: string;
  pcLocale: 'fr' | 'en';
  daysUntil: number;
  scheduledDate: string;
}

export interface ReportUploadWarningEvent {
  activityId: string;
  activityTitle: string;
  townId: string;
  pcId: string;
  pcPhone: string;
  pcLocale: 'fr' | 'en';
}

export interface MonthlyDigestEvent {
  townId: string;
  pcId: string;
  pcPhone: string;
  pcLocale: 'fr' | 'en';
  month: string;
  year: number;
  activitiesCount: number;
  completedCount: number;
  pendingCount: number;
}

export interface SystemAnnouncementEvent {
  titleKey: string;
  bodyKey: string;
  bodyParams?: Record<string, string | number>;
  targetRoles?: string[];
}

export interface ReminderWhatsAppRequestedEvent {
  phoneNumber: string;
  locale: 'fr' | 'en';
  templatePath: string;
  templateData: Record<string, unknown>;
}
