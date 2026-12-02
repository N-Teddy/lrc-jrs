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
