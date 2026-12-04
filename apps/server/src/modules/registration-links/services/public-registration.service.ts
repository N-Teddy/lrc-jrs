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
import { ConflictAppException } from '../../../core/exceptions/app.exception';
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
import { MediaService } from '../../../services/media.service';
import { VerificationService } from '../../../shared/verification.service';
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
    const town = link.homeTownId as unknown as TownDocument;
    const towns = await this.townModel.find().sort({ name: 1 }).exec();

    return {
      token: link.token,
      title: link.title,
      town: {
        id: town?._id?.toString() || link.homeTownId.toString(),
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
    await this.assertApplicantIsUnique(phoneNumber, dto.email);
    this.verify.assertJrEligible(dto.dateOfBirth, UserRole.MEMBER);

    const avatarUrl = await this.resolveAvatar(dto, phoneNumber, file);
    const homeTownId = await this.resolveTownId(
      dto.homeTownId,
      link.homeTownId,
    );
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
      isActivePC: false,
      intakeStatus: IntakeStatus.PENDING_REVIEW,
      registrationLinkId: link._id,
      intakeNote: dto.intakeNote?.trim() || undefined,
      integrationDate: dto.integrationDate?.trim() || undefined,
      account: {
        status: AccountStatus.PENDING_ACTIVATION,
        hasAppAccess: false,
        isAccessRevoked: false,
        allowedReadTownIds: [],
      },
    });
    await member.save();
    link.usageCount += 1;
    await link.save();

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

  private async assertApplicantIsUnique(
    phoneNumber: string,
    rawEmail?: string,
  ): Promise<void> {
    const byPhone = await this.userModel.findOne({ phoneNumber }).exec();
    if (byPhone) this.throwApplicantConflict(byPhone);
    const email = rawEmail?.trim().toLowerCase();
    if (!email) return;
    const byEmail = await this.userModel.findOne({ email }).exec();
    if (byEmail) this.throwApplicantConflict(byEmail);
  }

  private throwApplicantConflict(user: UserDocument): never {
    throw new ConflictAppException(
      user.intakeStatus === IntakeStatus.PENDING_REVIEW
        ? ErrorCode.INTAKE_ALREADY_REVIEWED
        : ErrorCode.MEMBER_ALREADY_EXISTS,
    );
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
    const town = Types.ObjectId.isValid(requestedTownId)
      ? await this.townModel.findById(requestedTownId).exec()
      : await this.townModel
          .findOne({ code: requestedTownId.toUpperCase() })
          .exec();
    return (town?._id as Types.ObjectId | undefined) ?? defaultTownId;
  }
}
