import * as crypto from 'node:crypto';
import {
  ErrorCode,
  type IAuthUser,
  type IRegistrationLink,
  type IRegistrationLinkPublicInfo,
  type IUser,
  isJrAgeEligible,
  JR_AGE_RANGE,
  type OperationResult,
  operationResult,
  SuccessCode,
  UserRole,
} from '@jrs/shared';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import {
  BadRequestAppException,
  ConflictAppException,
  ForbiddenAppException,
  GoneAppException,
  NotFoundAppException,
} from '../../core/exceptions/app.exception';
import { PhoneSanitizer } from '../../core/utils/phone-sanitizer.util';
import { UserMapperUtil } from '../../core/utils/user-mapper.util';
import {
  AccountStatus,
  IntakeStatus,
  type RegistrationLinkDocument,
  type TownDocument,
  type UserDocument,
} from '../../database/schemas';
import { MediaService } from '../../services/media.service';
import type { IWhatsAppChannel } from '../notifications/channels/whatsapp/whatsapp.channel.interface';
import { WHATSAPP_CHANNEL } from '../notifications/channels/whatsapp/whatsapp.channel.interface';
import { AppEvent } from '../notifications/events/app.events';
import type {
  IntakeApprovedEvent,
  IntakeRejectedEvent,
  IntakeSubmittedEvent,
  RegistrationLinkDeactivatedEvent,
} from '../notifications/events/intake.events';
import {
  type CreateRegistrationLinkDto,
  IntakeReviewAction,
  type PublicSubmitMemberDto,
  type ReviewMemberDto,
} from './dto';

@Injectable()
export class RegistrationLinksService {
  private readonly logger = new Logger(RegistrationLinksService.name);

  constructor(
    @InjectModel('RegistrationLink')
    private readonly linkModel: Model<RegistrationLinkDocument>,
    @InjectModel('User')
    private readonly userModel: Model<UserDocument>,
    @InjectModel('Town')
    private readonly townModel: Model<TownDocument>,
    private readonly mediaService: MediaService,
    private readonly eventEmitter: EventEmitter2,
    @Inject(WHATSAPP_CHANNEL) private readonly whatsApp: IWhatsAppChannel,
  ) {}

  /**
   * Helper to map a mongoose user document to a clean IUser object
   */
  private mapUser(doc: UserDocument): IUser {
    return UserMapperUtil.mapUser(doc);
  }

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

    const townObjectId = Types.ObjectId.isValid(targetTownId)
      ? new Types.ObjectId(targetTownId)
      : (await this.townModel.findOne({ code: targetTownId.toUpperCase() }))
          ?._id;

    if (!townObjectId) {
      throw new BadRequestAppException(ErrorCode.TOWN_NOT_FOUND);
    }

    // Determine expiration
    let expiresAt: Date;
    if (dto.expiresAt) {
      expiresAt = new Date(dto.expiresAt);
      if (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date()) {
        throw new BadRequestAppException(ErrorCode.INTAKE_EXPIRATION_INVALID);
      }
    } else {
      const hours = dto.expiresInHours || 72; // default 3 days
      expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);
    }

    // Generate secure random alphanumeric token (12 chars url safe)
    const token = crypto.randomBytes(9).toString('base64url');

    let linkTitle = dto.title?.trim();
    if (!linkTitle) {
      const townDoc = await this.townModel.findById(townObjectId).lean().exec();
      const townLabel = townDoc?.name || townDoc?.code || 'Hub';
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
      customMessage: undefined,
    });

    await link.save();
    await link.populate('homeTownId');

    const populatedTown = link.homeTownId as unknown as TownDocument;

    return operationResult(
      {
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
        createdAt: (link as any).createdAt?.toISOString(),
        updatedAt: (link as any).updatedAt?.toISOString(),
      },
      SuccessCode.INTAKE_LINK_CREATED,
    );
  }

  /**
   * Retrieves all links for a given town or leader
   */
  async getLinks(
    townId?: string,
    currentUser?: IAuthUser,
  ): Promise<IRegistrationLink[]> {
    const filter: Record<string, any> = {};

    if (currentUser?.role === UserRole.AP) {
      if (townId && townId !== 'all') {
        const resolvedId = Types.ObjectId.isValid(townId)
          ? new Types.ObjectId(townId)
          : (await this.townModel.findOne({ code: townId.toUpperCase() }))?._id;
        if (resolvedId) filter.homeTownId = resolvedId;
      }
    } else if (currentUser?.homeTownId) {
      const resolvedId = Types.ObjectId.isValid(currentUser.homeTownId)
        ? new Types.ObjectId(currentUser.homeTownId)
        : (
            await this.townModel.findOne({
              code: currentUser.homeTownId.toUpperCase(),
            })
          )?._id;
      if (resolvedId) filter.homeTownId = resolvedId;
    }

    const links = await this.linkModel
      .find(filter)
      .populate('homeTownId')
      .sort({ createdAt: -1 })
      .exec();

    return links.map((link) => {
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
        createdAt: (link as any).createdAt?.toISOString(),
        updatedAt: (link as any).updatedAt?.toISOString(),
      };
    });
  }

  /**
   * Deactivates a link immediately
   */
  async deactivateLink(
    linkId: string,
    currentUser: IAuthUser,
  ): Promise<OperationResult<{ success: boolean }>> {
    const link = await this.linkModel.findById(linkId).exec();
    if (!link) {
      throw new NotFoundAppException(ErrorCode.INTAKE_LINK_NOT_FOUND);
    }

    // Role check: PC cannot deactivate links for other towns
    const rawUserTownId =
      (currentUser.homeTownId as any)?._id?.toString() ||
      currentUser.homeTownId?.toString();
    if (
      currentUser.role !== UserRole.AP &&
      link.homeTownId.toString() !== rawUserTownId
    ) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }

    link.isActive = false;
    await link.save();

    const town = await this.townModel.findById(link.homeTownId).lean().exec();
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

  /**
   * Public info query to validate token and return presentation metadata
   */
  async getPublicLinkInfo(token: string): Promise<IRegistrationLinkPublicInfo> {
    const link = await this.linkModel
      .findOne({ token })
      .populate('homeTownId')
      .exec();

    if (!link) {
      throw new NotFoundAppException(ErrorCode.INTAKE_LINK_NOT_FOUND);
    }

    const now = new Date();
    const isExpired =
      now > link.expiresAt ||
      !link.isActive ||
      Boolean(link.maxUses && link.usageCount >= link.maxUses);

    const town = link.homeTownId as unknown as TownDocument;
    const towns = await this.townModel.find().sort({ name: 1 }).exec();
    const availableTowns = towns.map((t) => ({
      id: t._id.toString(),
      name: t.name,
      code: t.code,
    }));

    return {
      token: link.token,
      title: link.title,
      town: {
        id: town?._id?.toString() || link.homeTownId.toString(),
        name: town?.name || 'Local Community Town',
        code: town?.code || 'JRS',
      },
      availableTowns,
      expiresAt: link.expiresAt.toISOString(),
      isExpired,
      isActive: link.isActive,
      customMessage: link.customMessage,
    };
  }

  /**
   * Public submission of member registration through the link
   */
  async publicSubmitMember(
    token: string,
    dto: PublicSubmitMemberDto,
    file?: Express.Multer.File,
  ): Promise<
    OperationResult<{
      success: boolean;
      referenceCode: string;
      fullName: string;
      memberId: string;
    }>
  > {
    const link = await this.linkModel.findOne({ token }).exec();
    if (!link) {
      throw new NotFoundAppException(ErrorCode.INTAKE_LINK_NOT_FOUND);
    }

    // Check validity
    if (!link.isActive) {
      throw new GoneAppException(ErrorCode.INTAKE_LINK_INVALID);
    }

    const now = new Date();
    if (now > link.expiresAt) {
      throw new GoneAppException(ErrorCode.INTAKE_LINK_EXPIRED);
    }

    if (link.maxUses && link.usageCount >= link.maxUses) {
      throw new GoneAppException(ErrorCode.INTAKE_LINK_USAGE_EXCEEDED);
    }

    // Sanitize phone
    const sanitizedPhone = PhoneSanitizer.toInternationalDigits(
      dto.phoneNumber,
    );
    if (!sanitizedPhone) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }

    // Check phone uniqueness
    const existingPhone = await this.userModel
      .findOne({ phoneNumber: sanitizedPhone })
      .exec();
    if (existingPhone) {
      if (existingPhone.intakeStatus === IntakeStatus.PENDING_REVIEW) {
        throw new ConflictAppException(ErrorCode.INTAKE_ALREADY_REVIEWED);
      }
      throw new ConflictAppException(ErrorCode.MEMBER_ALREADY_EXISTS);
    }

    // Email check if provided
    const normalizedEmail = dto.email?.trim().toLowerCase();
    if (normalizedEmail) {
      const existingEmail = await this.userModel
        .findOne({ email: normalizedEmail })
        .exec();
      if (existingEmail) {
        if (existingEmail.intakeStatus === IntakeStatus.PENDING_REVIEW) {
          throw new ConflictAppException(ErrorCode.INTAKE_ALREADY_REVIEWED);
        }
        throw new ConflictAppException(ErrorCode.MEMBER_ALREADY_EXISTS);
      }
    }

    // Age validation
    const _isJr = isJrAgeEligible(dto.dateOfBirth);
    const isJr = _isJr;
    if (!isJr) {
      throw new BadRequestAppException(ErrorCode.MEMBER_AGE_INELIGIBLE, {
        min: JR_AGE_RANGE.MIN,
        max: JR_AGE_RANGE.MAX,
      });
    }

    // Avatar resolution
    let avatarUrl = dto.avatarUrl;
    if (file) {
      try {
        avatarUrl = await this.mediaService.uploadAvatar(file);
      } catch (err) {
        this.logger.warn(
          `Failed uploading uploaded avatar file, generating default: ${(err as Error)?.message}`,
        );
        avatarUrl = await this.mediaService.generateAndSaveDefaultAvatar(
          dto.fullName,
          sanitizedPhone,
          dto.gender,
        );
      }
    } else if (!avatarUrl) {
      avatarUrl = await this.mediaService.generateAndSaveDefaultAvatar(
        dto.fullName,
        sanitizedPhone,
        dto.gender,
      );
    }

    // Resolve homeTownId (user selection overrides link default)
    let effectiveTownId = link.homeTownId;
    if (dto.homeTownId) {
      const resolvedTown = Types.ObjectId.isValid(dto.homeTownId)
        ? await this.townModel.findById(dto.homeTownId).exec()
        : await this.townModel
            .findOne({ code: dto.homeTownId.toUpperCase() })
            .exec();
      if (resolvedTown) {
        effectiveTownId = resolvedTown._id as Types.ObjectId;
      }
    }

    // Create user with intakeStatus: PENDING_REVIEW & hasAppAccess: FALSE
    const newMember = new this.userModel({
      fullName: dto.fullName.trim(),
      phoneNumber: sanitizedPhone,
      email: normalizedEmail || undefined,
      avatarUrl,
      gender: dto.gender,
      dateOfBirth: dto.dateOfBirth,
      isJr: true,
      homeTownId: effectiveTownId,
      role: UserRole.MEMBER,
      isActivePC: false,
      intakeStatus: IntakeStatus.PENDING_REVIEW,
      registrationLinkId: link._id,
      intakeNote: dto.intakeNote?.trim() || undefined,
      integrationDate: dto.integrationDate?.trim() || undefined,
      account: {
        status: AccountStatus.PENDING_ACTIVATION,
        hasAppAccess: false, // CRUCIAL CONSTRAINT: members created through this method will not have access to the app
        isAccessRevoked: false,
        allowedReadTownIds: [],
      },
    });

    await newMember.save();

    // Increment link usage
    link.usageCount += 1;
    await link.save();

    const shortId = newMember._id.toString().slice(-6).toUpperCase();
    const referenceCode = `JRS-${shortId}`;

    const town = await this.townModel.findById(effectiveTownId).exec();
    const townName = town?.name || 'Town';

    this.eventEmitter.emit(AppEvent.INTAKE_SUBMITTED, {
      intakeId: newMember._id.toString(),
      applicantName: newMember.fullName,
      townId: effectiveTownId.toString(),
    } satisfies IntakeSubmittedEvent);

    return operationResult(
      {
        success: true,
        referenceCode,
        fullName: newMember.fullName,
        memberId: newMember._id.toString(),
      },
      SuccessCode.INTAKE_SUBMITTED,
    );
  }

  /**
   * Retrieves all members awaiting review for a given town or leader
   */
  async getPendingReviewMembers(
    townId?: string,
    currentUser?: IAuthUser,
  ): Promise<IUser[]> {
    const filter: Record<string, any> = {
      intakeStatus: IntakeStatus.PENDING_REVIEW,
    };

    if (currentUser?.role === UserRole.AP) {
      if (townId && townId !== 'all') {
        const resolvedId = Types.ObjectId.isValid(townId)
          ? new Types.ObjectId(townId)
          : (await this.townModel.findOne({ code: townId.toUpperCase() }))?._id;
        if (resolvedId) filter.homeTownId = resolvedId;
      }
    } else if (currentUser?.homeTownId) {
      const resolvedId = Types.ObjectId.isValid(currentUser.homeTownId)
        ? new Types.ObjectId(currentUser.homeTownId)
        : (
            await this.townModel.findOne({
              code: currentUser.homeTownId.toUpperCase(),
            })
          )?._id;
      if (resolvedId) filter.homeTownId = resolvedId;
    }

    const members = await this.userModel
      .find(filter)
      .populate('homeTownId')
      .sort({ createdAt: -1 })
      .exec();

    return members.map((doc) => this.mapUser(doc));
  }

  /**
   * Reviews a pending member submission (Approve or Reject)
   */
  async reviewMember(
    memberId: string,
    dto: ReviewMemberDto,
    currentUser: IAuthUser,
  ): Promise<OperationResult<{ success: boolean; member: IUser }>> {
    const member = await this.userModel
      .findById(memberId)
      .populate('homeTownId')
      .exec();
    if (!member) {
      throw new NotFoundAppException(ErrorCode.MEMBER_NOT_FOUND);
    }

    if (member.intakeStatus !== IntakeStatus.PENDING_REVIEW) {
      throw new BadRequestAppException(ErrorCode.INTAKE_INVALID_STATUS);
    }

    // Role check: PC can only review members in their town
    if (currentUser.role !== UserRole.AP) {
      const memberTownIdStr =
        (member.homeTownId as any)?._id?.toString() ||
        member.homeTownId?.toString();
      const rawUserTown =
        (currentUser.homeTownId as any)?._id || currentUser.homeTownId;
      const userTownId =
        Types.ObjectId.isValid(rawUserTown) && String(rawUserTown).length === 24
          ? rawUserTown.toString()
          : (
              await this.townModel
                .findOne({ code: String(rawUserTown).toUpperCase() })
                .exec()
            )?._id?.toString();

      if (memberTownIdStr !== userTownId) {
        throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
      }
    }

    if (dto.action === IntakeReviewAction.APPROVE) {
      member.intakeStatus = IntakeStatus.APPROVED;

      // Update candidate details if modified by leader
      if (dto.fullName?.trim()) {
        member.fullName = dto.fullName.trim();
      }

      if (dto.phoneNumber?.trim()) {
        const sanitizedPhone = PhoneSanitizer.toInternationalDigits(
          dto.phoneNumber,
        );
        if (sanitizedPhone) {
          const existingPhone = await this.userModel
            .findOne({
              phoneNumber: sanitizedPhone,
              _id: { $ne: member._id },
            })
            .exec();
          if (existingPhone) {
            throw new ConflictAppException(ErrorCode.MEMBER_ALREADY_EXISTS);
          }
          member.phoneNumber = sanitizedPhone;
        }
      }

      if (dto.email !== undefined) {
        const normalizedEmail = dto.email?.trim().toLowerCase();
        if (normalizedEmail) {
          const existingEmail = await this.userModel
            .findOne({
              email: normalizedEmail,
              _id: { $ne: member._id },
            })
            .exec();
          if (existingEmail) {
            throw new ConflictAppException(ErrorCode.MEMBER_ALREADY_EXISTS);
          }
          member.email = normalizedEmail;
        } else {
          member.email = undefined;
        }
      }

      if (dto.gender) {
        member.gender = dto.gender;
      }

      if (dto.dateOfBirth) {
        member.dateOfBirth = dto.dateOfBirth;
        member.isJr = isJrAgeEligible(dto.dateOfBirth);
      }

      if (dto.homeTownId) {
        const resolvedTown = Types.ObjectId.isValid(dto.homeTownId)
          ? await this.townModel.findById(dto.homeTownId).exec()
          : await this.townModel
              .findOne({ code: String(dto.homeTownId).toUpperCase() })
              .exec();
        if (resolvedTown) {
          const currentMemberTownId =
            (member.homeTownId as any)?._id?.toString() ||
            member.homeTownId?.toString();
          if (
            currentUser.role !== UserRole.AP &&
            resolvedTown._id.toString() !== currentMemberTownId
          ) {
            throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
          }
          member.homeTownId = resolvedTown._id as Types.ObjectId;
        }
      }

      // Grant app access only if explicitly chosen by leader
      if (dto.grantAppAccess === true) {
        member.account.hasAppAccess = true;
      } else if (dto.grantAppAccess === false) {
        member.account.hasAppAccess = false;
      }

      if (dto.notes) {
        member.intakeNote = member.intakeNote
          ? `${member.intakeNote} | Note: ${dto.notes}`
          : dto.notes;
      }

      await member.save();
      await member.populate('homeTownId');

      const townName = (member.homeTownId as any)?.name || 'Town';
      const townIdStr =
        (member.homeTownId as any)?._id?.toString() ||
        member.homeTownId?.toString() ||
        '';

      this.eventEmitter.emit(AppEvent.INTAKE_APPROVED, {
        intakeId: member._id.toString(),
        memberId: member._id.toString(),
        memberName: member.fullName,
        townId: townIdStr,
        actorId: currentUser.id,
        actorName: currentUser.fullName,
      } satisfies IntakeApprovedEvent);

      return operationResult(
        {
          success: true,
          member: this.mapUser(member),
        },
        SuccessCode.INTAKE_APPROVED,
      );
    } else {
      member.intakeStatus = IntakeStatus.REJECTED;
      if (dto.notes) {
        member.intakeNote = member.intakeNote
          ? `${member.intakeNote} | Rejection Reason: ${dto.notes}`
          : `Rejection Reason: ${dto.notes}`;
      }

      await member.save();

      const townName = (member.homeTownId as any)?.name || 'Town';
      const townIdStr =
        (member.homeTownId as any)?._id?.toString() ||
        member.homeTownId?.toString() ||
        '';

      this.eventEmitter.emit(AppEvent.INTAKE_REJECTED, {
        intakeId: member._id.toString(),
        applicantName: member.fullName,
        applicantPhone: member.phoneNumber ?? undefined,
        townId: townIdStr,
        actorId: currentUser.id,
        actorName: currentUser.fullName,
      } satisfies IntakeRejectedEvent);

      return operationResult(
        {
          success: true,
          member: this.mapUser(member),
        },
        SuccessCode.INTAKE_REJECTED,
      );
    }
  }
}
