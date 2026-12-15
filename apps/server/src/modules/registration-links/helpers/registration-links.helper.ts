import { IRegistrationLink } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { refId } from '../../../core/utils/ref-id.util';
import { toTownSummary } from '../../../core/utils/town-summary.util';
import { RegistrationLinkDocument } from '../../../database/schemas';

@Injectable()
export class RegistrationLinkHelper {
  /**
   * Maps a registration link document to the public IRegistrationLink shape.
   */
  mapLink(link: RegistrationLinkDocument): IRegistrationLink {
    return {
      id: link._id.toString(),
      token: link.token,
      title: link.title,
      homeTownId: refId(link.homeTownId),
      homeTown: toTownSummary(link.homeTownId),
      createdBy: link.createdBy.toString(),
      expiresAt: link.expiresAt.toISOString(),
      isActive: link.isActive,
      usageCount: link.usageCount,
      maxUses: link.maxUses,
      customMessage: link.customMessage,
      createdAt: link.createdAt?.toISOString(),
      updatedAt: link.updatedAt?.toISOString(),
    };
  }
}
