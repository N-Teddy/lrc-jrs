export enum AccountStatus {
  PENDING_ACTIVATION = 'PENDING_ACTIVATION',
  MUST_CHANGE_PASSWORD = `MUST_CHANGE_PASSWORD`,
  ACTIVE = 'ACTIVE',
  REVOKED = 'REVOKED',
}

export enum IntakeStatus {
  PENDING_REVIEW = 'PENDING_REVIEW',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum IntakeReviewAction {
  APPROVE = 'APPROVE',
  REJECT = 'REJECT',
}

export enum TokenType {
  ACCESS = 'access',
  SETUP = 'setup',
  REFRESH = 'refresh',
}

export enum SecretType {
  PASSWORD = 'password',
  OTP = 'otp',
}
