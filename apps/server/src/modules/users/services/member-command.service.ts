import {
  ErrorCode,
  type IAuthUser,
  type IUser,
  isJrAgeEligible,
  type OperationResult,
  operationResult,
  SuccessCode,
  UserRole,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import {
  assertCanChangeMemberContact,
  assertCanManageMember,
} from '../../../core/access/member-access.policy';
import { assertTownAccess } from '../../../core/access/town-access.policy';
import {
  BadRequestAppException,
  ConflictAppException,
  ForbiddenAppException,
} from '../../../core/exceptions/app.exception';
import { PhoneSanitizer } from '../../../core/utils/phone-sanitizer.util';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import { refId } from '../../../core/utils/ref-id.util';
import { toTownSummary } from '../../../core/utils/town-summary.util';
import {
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import {
  isAccountRevoked,
  NOT_REVOKED_FILTER,
} from '../../../shared/account-access.util';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { VerificationService } from '../../../shared/verification.service';
import { MediaService } from '../../media/media.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  UserMemberDeletedEvent,
  UserMemberRegisteredEvent,
  UserMemberUpdatedEvent,
} from '../../notifications/events/user.events';
import { WhatsAppContactVerifierService } from '../../notifications/whatsapp-contact-verifier.service';
import type { CreateMemberDto, UpdateMemberDto } from '../dto';
import { anonymizeUserRecord } from '../helpers/anonymize-user.util';
import { UserHelper } from '../helpers/user.helper';
import { MemberLookup } from './member-lookup.service';
import { SecurityAuditService } from './security-audit.service';
import { SessionRevocationService } from './session-revocation.service';
import { TemporaryCredentialService } from './temporary-credential.service';

@Injectable()
export class MemberCommandService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly mediaService: MediaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly whatsAppContacts: WhatsAppContactVerifierService,
    private readonly verify: VerificationService,
    private readonly members: MemberLookup,
    private readonly userHelper: UserHelper,
    private readonly sessionRevocation: SessionRevocationService,
    private readonly temporaryCredentials: TemporaryCredentialService,
    private readonly audit: SecurityAuditService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async createMember(
    dto: CreateMemberDto,
    currentUser: IAuthUser,
    activeTownId?: string,
    file?: Express.Multer.File,
  ): Promise<OperationResult<IUser>> {
    // 1. Resolve target town
    if (dto.homeTownId !== undefined && !String(dto.homeTownId).trim()) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }
    const targetTownIdentifier =
      dto.homeTownId ?? activeTownId ?? currentUser.homeTownId;
    const normalizedTown = String(targetTownIdentifier ?? '').trim();
    if (!normalizedTown) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }
    const town = await this.verify.require(
      this.townModel,
      QueryFilterUtil.townIdentifier(normalizedTown),
      { notFoundCode: ErrorCode.TOWN_NOT_FOUND },
    );
    const townObjectId = town._id as Types.ObjectId;
    assertTownAccess(currentUser, townObjectId.toString(), 'write');

    // 2. Sanitize and validate phone
    const sanitizedPhone = this.verify.sanitizePhone(dto.phoneNumber);
    const normalizedEmail = dto.email?.trim().toLowerCase();
    await this.members.assertContactFree({
      phone: sanitizedPhone,
      email: normalizedEmail,
    });

    // 3. Validate JR age eligibility
    const isJr = isJrAgeEligible(dto.dateOfBirth);
    const assignedRole = UserRole.MEMBER;
    this.verify.assertJrEligible(dto.dateOfBirth, assignedRole);

    // Check WhatsApp existence
    const isWhatsappVerified =
      await this.whatsAppContacts.isReachable(sanitizedPhone);

    // 4. Resolve avatar: uploaded file or generated DiceBear avatar based on gender
    let avatarUrl = dto.avatarUrl;
    if (file) {
      avatarUrl = await this.mediaService.uploadAvatar(file);
    } else if (!avatarUrl) {
      avatarUrl = await this.mediaService.generateAndSaveDefaultAvatar(
        dto.fullName.trim(),
        sanitizedPhone,
        dto.gender,
      );
    }

    const createdUser = new this.userModel({
      fullName: dto.fullName.trim(),
      phoneNumber: sanitizedPhone,
      email: normalizedEmail || undefined,
      avatarUrl,
      dateOfBirth: dto.dateOfBirth,
      isJr,
      role: assignedRole,
      homeTownId: townObjectId,
      preferredLanguage: dto.preferredLanguage || 'fr',
      gender: dto.gender,
      integrationDate: dto.integrationDate,
      isWhatsappVerified,
      account: {
        allowedReadTownIds: [townObjectId.toString()],
        invitedBy: currentUser.id,
        invitedAt: new Date(),
      },
    });

    // New members always get app access; later changes use the access command.
    const temporaryPassword =
      await this.temporaryCredentials.prepare(createdUser);
    const savedUser = await createdUser.save();
    this.temporaryCredentials.send(savedUser, temporaryPassword);

    const populated = await savedUser.populate('homeTownId');
    const townName = toTownSummary(populated.homeTownId)?.name ?? 'Town';

    this.eventEmitter.emit(AppEvent.USER_MEMBER_REGISTERED, {
      memberId: savedUser._id.toString(),
      memberName: savedUser.fullName,
      townId: townObjectId.toString(),
      townName,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies UserMemberRegisteredEvent);

    return operationResult(
      this.userHelper.mapUser(populated),
      SuccessCode.MEMBER_CREATED,
    );
  }

  /**
   * Updates an existing member's information
   */
  async updateMember(
    id: string,
    dto: UpdateMemberDto,
    currentUser: IAuthUser,
    file?: Express.Multer.File,
    ipAddress?: string,
  ): Promise<OperationResult<IUser>> {
    const user = await this.members.require(id);

    assertCanManageMember(currentUser, user);
    const originalContact = {
      phoneNumber: user.phoneNumber,
      email: user.email,
    };

    const sanitizedPhone =
      PhoneSanitizer.toInternationalDigits(dto.phoneNumber ?? '') ||
      user.phoneNumber;
    const normalizedEmail =
      dto.email !== undefined
        ? dto.email.trim().toLowerCase() || undefined
        : user.email;
    const contactChanged =
      sanitizedPhone !== user.phoneNumber || normalizedEmail !== user.email;
    if (contactChanged) {
      assertCanChangeMemberContact(currentUser, user);
      await this.members.assertContactFree({
        phone: sanitizedPhone,
        email: normalizedEmail,
        exceptId: user._id,
      });
      user.phoneNumber = sanitizedPhone;
      user.email = normalizedEmail;
    }

    if (dto.fullName) {
      user.fullName = dto.fullName.trim();
    }

    // Validate age only when the stored birth date actually changes.
    const requestedBirthDate = dto.dateOfBirth
      ? new Date(dto.dateOfBirth).toISOString().slice(0, 10)
      : undefined;
    const storedBirthDate = user.dateOfBirth
      ? new Date(user.dateOfBirth).toISOString().slice(0, 10)
      : undefined;
    if (
      dto.dateOfBirth &&
      requestedBirthDate &&
      requestedBirthDate !== storedBirthDate
    ) {
      const isJr = isJrAgeEligible(dto.dateOfBirth);
      const roleToCheck = user.role;

      if (roleToCheck === UserRole.MEMBER || roleToCheck === UserRole.PC) {
        this.verify.assertJrEligible(dto.dateOfBirth, roleToCheck);
      }
      user.dateOfBirth = dto.dateOfBirth;
      user.isJr = isJr;
    }

    if (dto.gender !== undefined) {
      user.gender = dto.gender;
    }

    if (dto.integrationDate !== undefined) {
      user.integrationDate = dto.integrationDate;
    }

    if (dto.preferredLanguage !== undefined) {
      user.preferredLanguage = dto.preferredLanguage;
    }

    // Handle avatar image update or regeneration if gender changed
    if (file) {
      user.avatarUrl = await this.mediaService.uploadAvatar(file);
    } else if (dto.avatarUrl !== undefined) {
      user.avatarUrl = dto.avatarUrl;
    } else if (dto.gender !== undefined) {
      // If gender was updated and user has an auto-generated SVG avatar (or no avatar), update it to match new gender
      if (!user.avatarUrl || user.avatarUrl.includes('/uploads/avatars/')) {
        const identifier = user.phoneNumber || user._id.toString();
        user.avatarUrl = await this.mediaService.generateAndSaveDefaultAvatar(
          user.fullName,
          identifier,
          dto.gender,
        );
      }
    }

    await this.unitOfWork.run(async () => {
      await user.save();
      if (!contactChanged) return;
      await this.audit.append({
        actor: currentUser,
        targetId: user._id.toString(),
        action: 'MEMBER_CONTACT_CHANGED',
        before: originalContact,
        after: { phoneNumber: user.phoneNumber, email: user.email },
        ipAddress,
      });
      await this.sessionRevocation.revokeStored(user._id.toString());
    });
    if (contactChanged) this.sessionRevocation.closeLive(user._id.toString());

    const populated = await user.populate('homeTownId');

    // Notify member (if edited by leader) and notify Town PC
    const isSensitiveChange =
      dto.phoneNumber !== undefined || dto.email !== undefined;
    const isEditedByLeader = currentUser.id !== user._id.toString();

    if (isSensitiveChange || isEditedByLeader) {
      const changedFields = Object.keys(dto).filter(
        (k) => (dto as Record<string, unknown>)[k] !== undefined,
      );
      this.eventEmitter.emit(AppEvent.USER_MEMBER_UPDATED, {
        memberId: user._id.toString(),
        memberName: user.fullName,
        townId: refId(user.homeTownId),
        actorId: currentUser.id,
        actorName: currentUser.fullName,
        changedFields,
      } satisfies UserMemberUpdatedEvent);
    }

    return operationResult(
      this.userHelper.mapUser(populated),
      SuccessCode.MEMBER_UPDATED,
    );
  }

  /**
   * Updates app access, revocation status, or resends temporary credentials
   */
  async deleteMember(
    id: string,
    currentUser: IAuthUser,
    ipAddress?: string,
  ): Promise<OperationResult<null>> {
    const user = await this.members.require(id);

    if (user._id.toString() === currentUser.id) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }
    if (user.isAnonymized) {
      throw new BadRequestAppException(ErrorCode.MEMBER_NOT_FOUND);
    }
    if (user.role === UserRole.AP) {
      const activeAdmins = await this.userModel
        .countDocuments({
          role: UserRole.AP,
          isAnonymized: { $ne: true },
          'account.hasAppAccess': true,
          ...NOT_REVOKED_FILTER,
        })
        .exec();
      if (activeAdmins <= 1) {
        throw new ConflictAppException(ErrorCode.LAST_ADMIN);
      }
    }

    const townId = user.homeTownId;
    const before = {
      role: user.role,
      homeTownId: user.homeTownId?.toString(),
      hasAppAccess: user.account.hasAppAccess,
      isAccessRevoked: isAccountRevoked(user),
    };
    const populated = await user.populate('homeTownId');
    const townName = toTownSummary(populated.homeTownId)?.name ?? 'Town';
    const townIdStr = townId?.toString();

    const deletedName = user.fullName;
    anonymizeUserRecord(user, 'Deleted member');
    await this.unitOfWork.run(async () => {
      await user.save();
      await this.audit.append({
        actor: currentUser,
        targetId: user._id.toString(),
        action: 'MEMBER_ANONYMIZED',
        before,
        after: {
          role: user.role,
          homeTownId: refId(user.homeTownId),
          hasAppAccess: user.account.hasAppAccess,
          isAccessRevoked: isAccountRevoked(user),
          isAnonymized: user.isAnonymized,
        },
        ipAddress,
      });
      await this.sessionRevocation.revokeStored(user._id.toString());
    });
    this.sessionRevocation.closeLive(user._id.toString());

    this.eventEmitter.emit(AppEvent.USER_MEMBER_DELETED, {
      memberId: id,
      memberName: deletedName,
      townId: townIdStr ?? '',
      townName,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies UserMemberDeletedEvent);

    return operationResult(null, SuccessCode.MEMBER_DELETED);
  }

  async deleteAll(): Promise<void> {
    await this.userModel.deleteMany({}).exec();
  }

  /**
   * Transfer a member to a new town hub with full audit trail
   */
  async updateLanguagePreference(
    userId: string,
    language: 'fr' | 'en',
  ): Promise<OperationResult<{ preferredLanguage: 'fr' | 'en' }>> {
    if (!['fr', 'en'].includes(language)) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST, {
        message: 'Invalid language. Allowed values are "fr" and "en".',
      });
    }
    const user = await this.members.require(userId);
    user.preferredLanguage = language;
    await user.save();
    return operationResult(
      { preferredLanguage: user.preferredLanguage },
      SuccessCode.LANGUAGE_PREFERENCE_UPDATED,
    );
  }
}
