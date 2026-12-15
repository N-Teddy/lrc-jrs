import { IntakeStatus } from './enums';

export const APPROVED_MEMBER_FILTER = {
  intakeStatus: {
    $nin: [IntakeStatus.PENDING_REVIEW, IntakeStatus.REJECTED],
  },
};
