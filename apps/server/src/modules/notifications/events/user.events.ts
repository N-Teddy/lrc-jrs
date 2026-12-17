import type { Locale } from '../channels/message-template.interface';

interface MemberEvent {
  memberId: string;
  memberName: string;
  actorId: string;
  actorName: string;
}

export interface UserMemberRegisteredEvent extends MemberEvent {
  townId: string;
  townName: string;
}

export interface UserMemberDeletedEvent extends MemberEvent {
  townId: string;
  townName: string;
}

export interface UserMemberUpdatedEvent extends MemberEvent {
  townId: string;
  /**
   * The fields that were modified. A single one gets its own text, such as
   * "John's phone number was updated by Paul".
   */
  changedFields: string[];
}

/** A PC changed the phone or email of another PC. */
export interface UserPcContactChangedEvent extends MemberEvent {
  townId: string;
  /** The contact details before the change, which are warned. */
  phoneNumber?: string;
  email?: string;
  locale: Locale;
}

export interface UserMemberTransferredEvent extends MemberEvent {
  fromTownId: string;
  fromTownName: string;
  toTownId: string;
  toTownName: string;
}

export interface UserAccessGrantedEvent {
  userId: string;
  memberName: string;
  townId: string;
  actorId: string;
  actorName: string;
}

export interface UserAccessRevokedEvent extends UserAccessGrantedEvent {
  /** The user can no longer open the app, so they are told by message. */
  phoneNumber?: string;
  email?: string;
  locale: Locale;
}

export interface UserPcAppointedEvent {
  newPcId: string;
  newPcName: string;
  outgoingPcId?: string;
  outgoingPcName?: string;
  outgoingPcRevoked: boolean;
  townId: string;
  townName: string;
  actorId: string;
  actorName: string;
}

export interface UserTownScopeUpdatedEvent {
  userId: string;
  memberName: string;
  townId: string;
  actorId: string;
}

export interface UserCredentialsIssuedEvent {
  userId: string;
  fullName: string;
  temporaryPassword: string;
  expiresInHours: number;
  phoneNumber?: string;
  email?: string;
  locale: Locale;
}
