export interface UserMemberRegisteredEvent {
  memberId: string;
  memberName: string;
  townId: string;
  townName: string;
  actorId: string;
  actorName: string;
}

export interface UserMemberUpdatedEvent {
  memberId: string;
  memberName: string;
  townId: string;
  actorId: string;
  actorName: string;
  /**
   * Names of the fields that were actually modified.
   * Drives specific notification body text so recipients know exactly what changed.
   * e.g. ['phoneNumber'] → "John's phone number was updated by Paul"
   */
  changedFields: string[];
}

export interface UserMemberDeletedEvent {
  memberId: string;
  memberName: string;
  townId: string;
  townName: string;
  actorId: string;
  actorName: string;
}

export interface UserMemberTransferredEvent {
  memberId: string;
  memberName: string;
  fromTownId: string;
  fromTownName: string;
  toTownId: string;
  toTownName: string;
  actorId: string;
  actorName: string;
}

export interface UserAccessGrantedEvent {
  userId: string;
  memberName: string;
  townId: string;
  actorId: string;
  actorName: string;
}

export interface UserAccessRevokedEvent {
  userId: string;
  memberName: string;
  townId: string;
  actorId: string;
  actorName: string;
  /** The user can no longer open the app, so they are told by message. */
  phoneNumber?: string;
  email?: string;
  locale: 'fr' | 'en';
}

export interface UserRoleChangedEvent {
  userId: string;
  memberName: string;
  townId: string;
  newRole: string;
  actorId: string;
  actorName: string;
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
  locale: 'fr' | 'en';
}
