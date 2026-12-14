export interface IntakeSubmittedEvent {
  intakeId: string;
  applicantName: string;
  townId: string;
}

export interface IntakeApprovedEvent {
  intakeId: string;
  memberId: string;
  memberName: string;
  townId: string;
  actorId: string;
  actorName: string;
}

export interface IntakeRejectedEvent {
  intakeId: string;
  applicantName: string;
  applicantPhone?: string;
  townId: string;
  actorId: string;
  actorName: string;
}

export interface RegistrationLinkDeactivatedEvent {
  linkId: string;
  townId: string;
  townName: string;
  actorId: string;
  actorName: string;
}

export interface BirthdayTodayEvent {
  memberId: string;
  memberName: string;
  townId: string;
  townName: string;
  age: number;
}

export interface BirthdayUpcomingEvent {
  memberId: string;
  memberName: string;
  townId: string;
  townName: string;
  age: number;
  daysUntil: number;
  formattedDate: string;
}
