import * as crypto from 'node:crypto';
import {
  DateUtil,
  ErrorCode,
  type IAuthUser,
  type IRegistrationLink,
  type IUser,
  isJrAgeEligible,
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
import {
  BadRequestAppException,
  ForbiddenAppException,
} from '../../../core/exceptions/app.exception';
import { PhoneSanitizer } from '../../../core/utils/phone-sanitizer.util';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import { UserMapperUtil } from '../../../core/utils/user-mapper.util';
import {
  IntakeStatus,
  type RegistrationLinkDocument,
  type TownDocument,
  type UserDocument,
} from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  IntakeApprovedEvent,
  IntakeRejectedEvent,
  RegistrationLinkDeactivatedEvent,
} from '../../notifications/events/intake.events';
import {
  type CreateRegistrationLinkDto,
  IntakeReviewAction,
  type ReviewMemberDto,
} from '../dto';

@Injectable()
export class RegistrationLinksService {
  constructor(
    @InjectModel('RegistrationLink')
    private readonly linkModel: Model<RegistrationLinkDocument>,
    @InjectModel('User')
    private readonly userModel: Model<UserDocument>,
    @InjectModel('Town')
    private readonly townModel: Model<TownDocument>,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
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

    const targetTown = await this.verify.require(
      this.townModel,
      QueryFilterUtil.townIdentifier(targetTownId),
      {
        notFoundCode: ErrorCode.TOWN_NOT_FOUND,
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
      if (townId && !['all', 'national'].includes(townId.toLowerCase())) {
        const town = await this.verify.require(
          this.townModel,
          QueryFilterUtil.townIdentifier(townId),
          { required: false },
        );
        if (town) filter.homeTownId = town._id;
      }
    } else if (currentUser?.homeTownId) {
      const town = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(currentUser.homeTownId),
        { required: false },
      );
      if (town) filter.homeTownId = town._id;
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
    const link = await this.verify.requireById(this.linkModel, linkId, {
      notFoundCode: ErrorCode.INTAKE_LINK_NOT_FOUND,
    });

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
  /**
   * Public submission of member registration through the link
   */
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
      if (townId && !['all', 'national'].includes(townId.toLowerCase())) {
        const town = await this.verify.require(
          this.townModel,
          QueryFilterUtil.townIdentifier(townId),
          { required: false },
        );
        if (town) filter.homeTownId = town._id;
      }
    } else if (currentUser?.homeTownId) {
      const town = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(currentUser.homeTownId),
        { required: false },
      );
      if (town) filter.homeTownId = town._id;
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
    const member = await this.verify.requireById(this.userModel, memberId, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
    });
    await member.populate('homeTownId');

    this.verify.assertIntakePending(member);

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
          await this.verify.assertUnique(
            this.userModel,
            { phoneNumber: sanitizedPhone, _id: { $ne: member._id } },
            ErrorCode.MEMBER_ALREADY_EXISTS,
          );
          member.phoneNumber = sanitizedPhone;
        }
      }

      if (dto.email !== undefined) {
        const normalizedEmail = dto.email?.trim().toLowerCase();
        if (normalizedEmail) {
          await this.verify.assertUnique(
            this.userModel,
            { email: normalizedEmail, _id: { $ne: member._id } },
            ErrorCode.MEMBER_ALREADY_EXISTS,
          );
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
        const town = await this.verify.require(
          this.townModel,
          QueryFilterUtil.townIdentifier(dto.homeTownId),
          { required: false },
        );
        const resolvedTown = town?._id as Types.ObjectId | undefined;
        if (resolvedTown) {
          const currentMemberTownId =
            (member.homeTownId as any)?._id?.toString() ||
            member.homeTownId?.toString();
          if (
            currentUser.role !== UserRole.AP &&
            resolvedTown.toString() !== currentMemberTownId
          ) {
            throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
          }
          member.homeTownId = resolvedTown;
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
