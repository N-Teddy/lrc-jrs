export interface AuthPasswordChangedEvent {
  /** The user whose password changed. No actorId — always self-directed. */
  userId: string;
}

export interface AuthAccountSetupCompleteEvent {
  /** The user who completed their initial password setup. */
  userId: string;
  memberName: string;
  townId: string;
}

export interface AuthPasswordResetRequestedEvent {
  userId: string;
  fullName: string;
  code: string;
  expiresInMinutes: number;
  phoneNumber?: string;
  email?: string;
  locale: 'fr' | 'en';
}
