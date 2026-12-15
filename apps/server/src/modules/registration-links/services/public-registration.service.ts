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
  AccountStatus,
  IntakeStatus,
  RegistrationLink,
  type RegistrationLinkDocument,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';
import { MediaService } from '../../media/media.service';
import { AppEvent } from '../../notifications/events/app.events';
import type { IntakeSubmittedEvent } from '../../notifications/events/intake.events';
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
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly mediaService: MediaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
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
    if (await this.isApplicantDuplicate(phoneNumber, dto.email)) {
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
    const member = new this.userModel({
      fullName: dto.fullName.trim(),
      phoneNumber,
      email: dto.email?.trim().toLowerCase() || undefined,
      avatarUrl,
      gender: dto.gender,
      dateOfBirth: dto.dateOfBirth,
      isJr: true,
      homeTownId,
      role: UserRole.MEMBER,
      intakeStatus: IntakeStatus.PENDING_REVIEW,
      registrationLinkId: link._id,
      intakeNote: dto.intakeNote?.trim() || undefined,
      integrationDate: dto.integrationDate?.trim() || undefined,
      account: {
        status: AccountStatus.PENDING_ACTIVATION,
        hasAppAccess: false,
        allowedReadTownIds: [],
      },
    });
    const claimedLinkUse = await this.linkModel
      .findOneAndUpdate(
        {
          _id: link._id,
          isActive: true,
          expiresAt: { $gt: new Date() },
          $or: [
            { maxUses: null },
            { maxUses: { $exists: false } },
            { $expr: { $lt: ['$usageCount', '$maxUses'] } },
          ],
        },
        { $inc: { usageCount: 1 } },
        { new: true },
      )
      .exec();
    if (!claimedLinkUse) {
      const currentLink = await this.verify.requireById(
        this.linkModel,
        link._id,
        { notFoundCode: ErrorCode.INTAKE_LINK_NOT_FOUND },
      );
      this.verify.assertLinkUsable(currentLink);
      throw new GoneAppException(ErrorCode.INTAKE_LINK_USAGE_EXCEEDED);
    }
    try {
      await member.save();
    } catch (error) {
      await this.linkModel.updateOne(
        { _id: claimedLinkUse._id, usageCount: { $gt: 0 } },
        { $inc: { usageCount: -1 } },
      );
      throw error;
    }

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

  private async isApplicantDuplicate(
    phoneNumber: string,
    rawEmail?: string,
  ): Promise<boolean> {
    const byPhone = await this.userModel.findOne({ phoneNumber }).exec();
    if (byPhone) return true;
    const email = rawEmail?.trim().toLowerCase();
    if (!email) return false;
    const byEmail = await this.userModel.findOne({ email }).exec();
    return Boolean(byEmail);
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
