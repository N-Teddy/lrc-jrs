import * as crypto from 'node:crypto';
import {
  DateUtil,
  ErrorCode,
  type IAuthUser,
  type IRegistrationLink,
  type OperationResult,
  operationResult,
  REGISTRATION_LINK,
  SuccessCode,
  UserRole,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import type { AuthorizedTownScope } from '../../../core/access/access-policy.types';
import { intakeTownIds } from '../../../core/access/town-access.policy';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import {
  type RegistrationLinkDocument,
  type TownDocument,
} from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type { RegistrationLinkDeactivatedEvent } from '../../notifications/events/intake.events';
import { type CreateRegistrationLinkDto } from '../dto';
import { RegistrationLinkHelper } from '../helpers/registration-links.helper';

@Injectable()
export class RegistrationLinksService {
  constructor(
    @InjectModel('RegistrationLink')
    private readonly linkModel: Model<RegistrationLinkDocument>,
    @InjectModel('Town')
    private readonly townModel: Model<TownDocument>,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
    private readonly registrationLinkHelper: RegistrationLinkHelper,
  ) {}

  /**
   * Generates a new expiring registration link
   */
  async createLink(
    dto: CreateRegistrationLinkDto,
    currentUser: IAuthUser,
  ): Promise<OperationResult<IRegistrationLink>> {
    // Determine target town
    const targetTownId =
      currentUser.role === UserRole.AP && dto.homeTownId
        ? dto.homeTownId
        : currentUser.homeTownId;

    if (!targetTownId) {
      throw new BadRequestAppException(ErrorCode.INTAKE_TARGET_TOWN_REQUIRED);
    }

    const targetTown = await this.verify.require(
      this.townModel,
      QueryFilterUtil.townIdentifier(targetTownId),
      {
        errorFactory: () =>
          new BadRequestAppException(ErrorCode.TOWN_NOT_FOUND),
      },
    );
    const townObjectId = targetTown._id as Types.ObjectId;

    // Determine expiration
    let expiresAt: Date;
    if (dto.expiresAt) {
      try {
        expiresAt = DateUtil.parse(dto.expiresAt);
      } catch {
        throw new BadRequestAppException(ErrorCode.INTAKE_EXPIRATION_INVALID);
      }
      if (DateUtil.isExpired(expiresAt)) {
        throw new BadRequestAppException(ErrorCode.INTAKE_EXPIRATION_INVALID);
      }
    } else {
      const hours =
        dto.expiresInHours || REGISTRATION_LINK.DEFAULT_EXPIRATION_HOURS;
      expiresAt = DateUtil.addHours(DateUtil.now(), hours);
    }

    // Generate secure random alphanumeric token (12 chars url safe)
    const token = crypto.randomBytes(9).toString('base64url');

    let linkTitle = dto.title?.trim();
    if (!linkTitle) {
      const townLabel = targetTown.name || targetTown.code || 'Hub';
      linkTitle = `${townLabel} Intake (${token.slice(0, 6).toUpperCase()})`;
    }

    const link = new this.linkModel({
      token,
      title: linkTitle,
      homeTownId: townObjectId,
      createdBy: new Types.ObjectId(currentUser.id),
      expiresAt,
      isActive: true,
      usageCount: 0,
      maxUses: dto.maxUses || null,
      customMessage: dto.customMessage?.trim() || undefined,
    });

    await link.save();
    await link.populate('homeTownId');

    return operationResult(
      this.registrationLinkHelper.mapLink(link),
      SuccessCode.INTAKE_LINK_CREATED,
    );
  }

  /**
   * Retrieves all links for a given town or leader
   */
  async getLinks(
    scope: AuthorizedTownScope,
    currentUser: IAuthUser,
  ): Promise<IRegistrationLink[]> {
    const filter: Record<string, any> = {};
    const townIds = intakeTownIds(currentUser, scope);
    if (townIds) filter.homeTownId = { $in: townIds };

    const links = await this.linkModel
      .find(filter)
      .populate('homeTownId')
      .sort({ createdAt: -1 })
      .exec();

    return links.map((link) => this.registrationLinkHelper.mapLink(link));
  }

  /**
   * Deactivates a link immediately
   */
  async deactivateLink(
    linkId: string,
    currentUser: IAuthUser,
  ): Promise<OperationResult<{ success: boolean }>> {
    const link = await this.verify.requireById(this.linkModel, linkId, {
      notFoundCode: ErrorCode.INTAKE_LINK_NOT_FOUND,
      invalidIdCode: ErrorCode.INTAKE_LINK_INVALID_ID,
    });

    link.isActive = false;
    await link.save();

    const town = await this.verify.require(
      this.townModel,
      { _id: link.homeTownId },
      { required: false },
    );
    const townName = town?.name || 'Town';
    const townIdStr = link.homeTownId.toString();

    this.eventEmitter.emit(AppEvent.REGISTRATION_LINK_DEACTIVATED, {
      linkId: link._id.toString(),
      townId: townIdStr,
      townName: townName,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies RegistrationLinkDeactivatedEvent);

    return operationResult(
      {
        success: true,
      },
      SuccessCode.INTAKE_LINK_DEACTIVATED,
    );
  }
}
