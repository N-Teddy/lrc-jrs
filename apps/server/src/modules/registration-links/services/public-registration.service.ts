import { randomBytes } from 'node:crypto';
import {
  ErrorCode,
  type IRegistrationLinkPublicInfo,
  type OperationResult,
  operationResult,
  SuccessCode,
  UserRole,
} from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { GoneAppException } from '../../../core/exceptions/app.exception';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import { refId } from '../../../core/utils/ref-id.util';
import { toTownSummary } from '../../../core/utils/town-summary.util';
import {
  RegistrationLink,
  type RegistrationLinkDocument,
  Town,
  type TownDocument,
} from '../../../database/schemas';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { VerificationService } from '../../../shared/verification.service';
import { MediaService } from '../../media/media.service';
import { AppEvent } from '../../notifications/events/app.events';
import type { IntakeSubmittedEvent } from '../../notifications/events/intake.events';
import { ApplicantService } from '../../users/services/applicant.service';
import type { PublicSubmitMemberDto } from '../dto';

export interface PublicSubmissionResult {
  success: boolean;
  referenceCode: string;
  fullName: string;
  memberId: string;
}

@Injectable()
export class PublicRegistrationService {
  private readonly logger = new Logger(PublicRegistrationService.name);

  constructor(
    @InjectModel(RegistrationLink.name)
    private readonly linkModel: Model<RegistrationLinkDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly mediaService: MediaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
    private readonly applicants: ApplicantService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async getLinkInfo(token: string): Promise<IRegistrationLinkPublicInfo> {
    const link = await this.verify.require(
      this.linkModel,
      { token },
      { notFoundCode: ErrorCode.INTAKE_LINK_NOT_FOUND },
    );
    await link.populate('homeTownId');
    const isExpired =
      new Date() > link.expiresAt ||
      !link.isActive ||
      Boolean(link.maxUses && link.usageCount >= link.maxUses);
    const town = toTownSummary(link.homeTownId);
    const towns = await this.townModel.find().sort({ name: 1 }).exec();

    return {
      token: link.token,
      title: link.title,
      town: {
        id: refId(link.homeTownId),
        name: town?.name || 'Local Community Town',
        code: town?.code || 'JRS',
      },
      availableTowns: towns.map((item) => ({
        id: item._id.toString(),
        name: item.name,
        code: item.code,
      })),
      expiresAt: link.expiresAt.toISOString(),
      isExpired,
      isActive: link.isActive,
      customMessage: link.customMessage,
    };
  }

  async submitMember(
    token: string,
    dto: PublicSubmitMemberDto,
    file?: Express.Multer.File,
  ): Promise<OperationResult<PublicSubmissionResult>> {
    const link = await this.verify.require(
      this.linkModel,
      { token },
      { notFoundCode: ErrorCode.INTAKE_LINK_NOT_FOUND },
    );
    this.verify.assertLinkUsable(link);
    const phoneNumber = this.verify.sanitizePhone(dto.phoneNumber);
    this.verify.assertJrEligible(dto.dateOfBirth, UserRole.MEMBER);
    const homeTownId = await this.resolveTownId(
      dto.homeTownId,
      link.homeTownId,
    );
    const email = dto.email?.trim().toLowerCase() || undefined;
    if (await this.applicants.isKnown(phoneNumber, email)) {
      const syntheticId = randomBytes(12).toString('hex');
      return operationResult(
        {
          success: true,
          referenceCode: `JRS-${syntheticId.slice(-6).toUpperCase()}`,
          fullName: dto.fullName.trim(),
          memberId: syntheticId,
        },
        SuccessCode.INTAKE_SUBMITTED,
      );
    }

    const avatarUrl = await this.resolveAvatar(dto, phoneNumber, file);
    // A use of the link counts only when the applicant is saved.
    const member = await this.unitOfWork.run(async () => {
      await this.claimLinkUse(link._id);
      return this.applicants.create({
        fullName: dto.fullName.trim(),
        phoneNumber,
        email,
        avatarUrl,
        gender: dto.gender,
        dateOfBirth: dto.dateOfBirth,
        homeTownId,
        registrationLinkId: link._id,
        intakeNote: dto.intakeNote?.trim() || undefined,
        integrationDate: dto.integrationDate?.trim() || undefined,
      });
    });

    this.eventEmitter.emit(AppEvent.INTAKE_SUBMITTED, {
      intakeId: member._id.toString(),
      applicantName: member.fullName,
      townId: homeTownId.toString(),
    } satisfies IntakeSubmittedEvent);

    return operationResult(
      {
        success: true,
        referenceCode: `JRS-${member._id.toString().slice(-6).toUpperCase()}`,
        fullName: member.fullName,
        memberId: member._id.toString(),
      },
      SuccessCode.INTAKE_SUBMITTED,
    );
  }

  /** Two people may send the form at once, so the limit is checked here again. */
  private async claimLinkUse(linkId: Types.ObjectId): Promise<void> {
    const claimed = await this.linkModel
      .findOneAndUpdate(
        {
          _id: linkId,
          isActive: true,
          expiresAt: { $gt: new Date() },
          $or: [
            { maxUses: null },
            { maxUses: { $exists: false } },
            { $expr: { $lt: ['$usageCount', '$maxUses'] } },
          ],
        },
        { $inc: { usageCount: 1 } },
      )
      .exec();
    if (claimed) return;
    const current = await this.verify.requireById(this.linkModel, linkId, {
      notFoundCode: ErrorCode.INTAKE_LINK_NOT_FOUND,
    });
    this.verify.assertLinkUsable(current);
    throw new GoneAppException(ErrorCode.INTAKE_LINK_USAGE_EXCEEDED);
  }

  private async resolveAvatar(
    dto: PublicSubmitMemberDto,
    phoneNumber: string,
    file?: Express.Multer.File,
  ): Promise<string | undefined> {
    if (file) {
      try {
        return await this.mediaService.uploadAvatar(file);
      } catch (error) {
        this.logger.warn(
          `Avatar upload failed; generating default: ${(error as Error).message}`,
        );
      }
    }
    if (dto.avatarUrl) return dto.avatarUrl;
    return this.mediaService.generateAndSaveDefaultAvatar(
      dto.fullName,
      phoneNumber,
      dto.gender,
    );
  }

  private async resolveTownId(
    requestedTownId: string | undefined,
    defaultTownId: Types.ObjectId,
  ): Promise<Types.ObjectId> {
    if (!requestedTownId) return defaultTownId;
    const town = await this.verify.require(
      this.townModel,
      QueryFilterUtil.townIdentifier(requestedTownId),
      { required: false },
    );
    return (town?._id as Types.ObjectId | undefined) ?? defaultTownId;
  }
}
