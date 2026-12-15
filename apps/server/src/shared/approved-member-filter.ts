export const APPROVED_MEMBER_FILTER = {
  intakeStatus: {
    $nin: ['PENDING_REVIEW', 'REJECTED'],
  },
} as const;
