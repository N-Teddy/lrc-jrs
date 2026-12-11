export enum ActivityType {
  MONTHLY_MEETING = 'MONTHLY_MEETING',
  RECREATIONAL = 'RECREATIONAL',
  SERVICE = 'SERVICE',
  CAUSERIE = 'CAUSERIE',
  CONFERENCE = 'CONFERENCE',
  JPO = 'JPO',
  AG = 'AG',
}

export enum ActivityStatus {
  SCHEDULED = 'SCHEDULED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum AttendeeType {
  MEMBER = 'MEMBER',
  GUEST = 'GUEST',
}

export enum AttendanceStatus {
  PRESENT = 'PRESENT',
  ABSENT = 'ABSENT',
}

export const ACTIVITY_TYPE_LABELS: Record<
  ActivityType,
  { en: string; fr: string }
> = {
  [ActivityType.MONTHLY_MEETING]: {
    en: 'Monthly Meeting',
    fr: 'Réunion Mensuelle',
  },
  [ActivityType.SERVICE]: { en: 'Service', fr: 'Service' },
  [ActivityType.CAUSERIE]: { en: 'Educational Talk', fr: 'Causerie Éducative' },
  [ActivityType.CONFERENCE]: { en: 'Conference', fr: 'Conférence' },
  [ActivityType.RECREATIONAL]: {
    en: 'Recreational Activity',
    fr: 'Activité Récréative',
  },
  [ActivityType.AG]: { en: 'General Assembly', fr: 'Assemblée Générale' },
  [ActivityType.JPO]: { en: 'Open House Day', fr: 'Journée Portes Ouvertes' },
};
