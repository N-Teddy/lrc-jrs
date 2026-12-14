import { IRegistrationLink } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import {
  RegistrationLinkDocument,
  TownDocument,
} from '../../../database/schemas';

@Injectable()
export class RegistrationLinkHelper {
  /**
   * Maps a registration link document to the public IRegistrationLink shape.
   */
  mapLink(link: RegistrationLinkDocument): IRegistrationLink {
    const populatedTown = link.homeTownId as unknown as TownDocument;
    return {
      id: link._id.toString(),
      token: link.token,
      title: link.title,
      homeTownId: link.homeTownId._id
        ? link.homeTownId._id.toString()
        : link.homeTownId.toString(),
      homeTown: populatedTown?.name
        ? {
            id: populatedTown._id.toString(),
            name: populatedTown.name,
            code: populatedTown.code,
            activePcCount: 0,
          }
        : undefined,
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
