import {
  calculateAge,
  ErrorCode,
  isJrAgeEligible,
  JR_AGE_RANGE,
  UserRole,
} from '@jrs/shared';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';

/** Members and PCs are between 18 and 30; an AP is older. */
export function assertAgeEligible(dateOfBirth: string, role: UserRole): void {
  if (role === UserRole.AP) {
    if (calculateAge(dateOfBirth) <= JR_AGE_RANGE.MAX) {
      throw new BadRequestAppException(ErrorCode.MEMBER_AGE_INELIGIBLE);
    }
  } else if (!isJrAgeEligible(dateOfBirth)) {
    throw new BadRequestAppException(ErrorCode.MEMBER_AGE_INELIGIBLE, {
      min: JR_AGE_RANGE.MIN,
      max: JR_AGE_RANGE.MAX,
    });
  }
}
