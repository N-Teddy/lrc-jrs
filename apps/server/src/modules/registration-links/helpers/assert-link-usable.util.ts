import { DateUtil, ErrorCode } from '@jrs/shared';
import { GoneAppException } from '../../../core/exceptions/app.exception';
import type { RegistrationLinkDocument } from '../../../database/schemas';

/** A link works while it is active, not expired, and not used up. */
export function assertLinkUsable(link: RegistrationLinkDocument): void {
  if (!link.isActive) {
    throw new GoneAppException(ErrorCode.INTAKE_LINK_INVALID);
  }
  if (DateUtil.isExpired(link.expiresAt)) {
    throw new GoneAppException(ErrorCode.INTAKE_LINK_EXPIRED);
  }
  if (link.maxUses && link.usageCount >= link.maxUses) {
    throw new GoneAppException(ErrorCode.INTAKE_LINK_USAGE_EXCEEDED);
  }
}
