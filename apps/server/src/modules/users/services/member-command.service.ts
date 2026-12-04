import {
  AUTH_LIFETIMES,
  calculateAge,
  DateUtil,
  ErrorCode,
  type IAuthUser,
  type IUser,
  isJrAgeEligible,
  type OperationResult,
  operationResult,
  PaginationUtil,
  SuccessCode,
  UserRole,
} from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { type Model, Types } from 'mongoose';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import { PhoneSanitizer } from '../../../core/utils/phone-sanitizer.util';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import { UserMapperUtil } from '../../../core/utils/user-mapper.util';
import {
  AccountStatus,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { MediaService } from '../../../services/media.service';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  UserAccessGrantedEvent,
  UserAccessRevokedEvent,
  UserCredentialsIssuedEvent,
  UserMemberDeletedEvent,
  UserMemberRegisteredEvent,
  UserMemberTransferredEvent,
  UserMemberUpdatedEvent,
  UserPcAppointedEvent,
  UserRoleChangedEvent,
  UserTownScopeUpdatedEvent,
} from '../../notifications/events/user.events';
import { WhatsAppContactVerifierService } from '../../notifications/whatsapp-contact-verifier.service';
import type {
  ChangeTownPcDto,
  CreateMemberDto,
  MemberQueryDto,
  TransferTownDto,
  UpdateAccessDto,
  UpdateMemberDto,
} from '../dto';

@Injectable()
export class MemberCommandService {
  private readonly logger = new Logger(MemberCommandService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly mediaService: MediaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly whatsAppContacts: WhatsAppContactVerifierService,
    private readonly verify: VerificationService,
  ) {
    void InjectModel;
    void Town;
  }

  /**
   * Helper to map a mongoose user document to a clean IUser object
   */
  private mapUser(doc: UserDocument): IUser {
    return UserMapperUtil.mapUser(doc);
  }

  private dispatchCredentials(
    userId: string,
    name: string,
    phone: string,
    email?: string,
    tempPassword?: string,
    language: 'fr' | 'en' = 'fr',
  ): void {
    if (!tempPassword) return;
    this.eventEmitter.emit(AppEvent.USER_CREDENTIALS_ISSUED, {
      userId,
      fullName: name,
      temporaryPassword: tempPassword,
      expiresInHours: AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
      phoneNumber: phone,
      email,
      locale: language,
    } satisfies UserCredentialsIssuedEvent);
  }

  async createMember(
    dto: CreateMemberDto,
    currentUser: IAuthUser,
    activeTownId?: string,
    file?: Express.Multer.File,
  ): Promise<OperationResult<IUser>> {
    // 1. Resolve target town
    const targetTownIdentifier =
      dto.homeTownId || activeTownId || currentUser.homeTownId;
    const normalizedTown = String(targetTownIdentifier).trim();
    const town = await this.verify.require(
      this.townModel,
      Types.ObjectId.isValid(normalizedTown) && normalizedTown.length === 24
        ? { _id: normalizedTown }
        : { code: normalizedTown.toUpperCase() },
      { notFoundCode: ErrorCode.TOWN_NOT_FOUND },
    );
    const townObjectId = town._id as Types.ObjectId;

    // 2. Sanitize and validate phone
    const sanitizedPhone = this.verify.sanitizePhone(dto.phoneNumber);

    await this.verify.assertUnique(
      this.userModel,
      { phoneNumber: sanitizedPhone },
      ErrorCode.MEMBER_ALREADY_EXISTS,
    );

    // 3. Email uniqueness if provided
    const normalizedEmail = dto.email?.trim().toLowerCase();
    if (normalizedEmail) {
      await this.verify.assertUnique(
        this.userModel,
        { email: normalizedEmail },
        ErrorCode.MEMBER_ALREADY_EXISTS,
      );
    }

    // 4. Validate JR age eligibility
    const isJr = isJrAgeEligible(dto.dateOfBirth);
    const assignedRole = dto.role || UserRole.MEMBER;
    this.verify.assertJrEligible(dto.dateOfBirth, assignedRole);

    // 5. Enforce max 2 PCs quota if assigning PC role
    const isPC = assignedRole === UserRole.PC;
    if (isPC) {
      await this.verify.assertPcQuota(townObjectId);
    }

    // 6. Generate temporary credentials if app access requested
    const hasAppAccess = dto.hasAppAccess !== false;
    let passwordHash: string | undefined;
    let tempPasswordHash: string | undefined;
    let tempPasswordExpiresAt: Date | undefined;
    let isTemporaryPassword = false;
    let generatedTempPassword: string | undefined;

    if (hasAppAccess) {
      generatedTempPassword = PasswordGeneratorUtil.generateTemporaryPassword();
      passwordHash = await bcrypt.hash(generatedTempPassword, 10);
      tempPasswordHash = passwordHash;
      tempPasswordExpiresAt = DateUtil.addHours(
        DateUtil.now(),
        AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
      );
      isTemporaryPassword = true;
    }

    // Check WhatsApp existence
    const isWhatsappVerified =
      await this.whatsAppContacts.isReachable(sanitizedPhone);

    // 6.5 Resolve avatar: uploaded file or generated DiceBear avatar based on gender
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
      passwordHash,
      tempPasswordHash,
      tempPasswordExpiresAt,
      isTemporaryPassword,
      dateOfBirth: dto.dateOfBirth,
      isJr,
      role: assignedRole,
      isActivePC: isPC,
      homeTownId: townObjectId,
      preferredLanguage: dto.preferredLanguage || 'fr',
      gender: dto.gender,
      integrationDate: dto.integrationDate,
      isWhatsappVerified,
      account: {
        status: hasAppAccess
          ? AccountStatus.MUST_CHANGE_PASSWORD
          : AccountStatus.PENDING_ACTIVATION,
        hasAppAccess,
        isAccessRevoked: false,
        allowedReadTownIds: [townObjectId.toString()],
        invitedBy: currentUser.id,
        invitedAt: new Date(),
      },
    });

    const savedUser = await createdUser.save();

    // 7. Update town activePcCount if user is a PC
    if (isPC) {
      const newPcCount = await this.verify.countActivePcs(townObjectId);
      await this.townModel
        .findByIdAndUpdate(townObjectId, { activePcCount: newPcCount })
        .exec();
    }

    // 8. Fire-and-forget delivery of credentials
    if (hasAppAccess && generatedTempPassword) {
      this.dispatchCredentials(
        savedUser._id.toString(),
        savedUser.fullName,
        sanitizedPhone,
        normalizedEmail,
        generatedTempPassword,
        savedUser.preferredLanguage || 'fr',
      );
    }

    const populated = await savedUser.populate('homeTownId');
    const townName = (populated.homeTownId as any)?.name || 'Town';

    this.eventEmitter.emit(AppEvent.USER_MEMBER_REGISTERED, {
      memberId: savedUser._id.toString(),
      memberName: savedUser.fullName,
      townId: townObjectId.toString(),
      townName,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies UserMemberRegisteredEvent);

    return operationResult(this.mapUser(populated), SuccessCode.MEMBER_CREATED);
  }

  /**
   * Updates an existing member's information
   */
  async updateMember(
    id: string,
    dto: UpdateMemberDto,
    currentUser: IAuthUser,
    file?: Express.Multer.File,
  ): Promise<OperationResult<IUser>> {
    const user = await this.verify.requireById(this.userModel, id, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
    });

    // Check phone uniqueness if modified
    if (dto.phoneNumber) {
      const sanitized = PhoneSanitizer.toInternationalDigits(dto.phoneNumber);
      if (sanitized && sanitized !== user.phoneNumber) {
        await this.verify.assertUnique(
          this.userModel,
          { phoneNumber: sanitized, _id: { $ne: user._id } },
          ErrorCode.MEMBER_ALREADY_EXISTS,
        );
        user.phoneNumber = sanitized;
      }
    }

    // Check email uniqueness if modified
    if (dto.email !== undefined) {
      const normEmail = dto.email ? dto.email.trim().toLowerCase() : undefined;
      if (normEmail && normEmail !== user.email) {
        await this.verify.assertUnique(
          this.userModel,
          { email: normEmail, _id: { $ne: user._id } },
          ErrorCode.MEMBER_ALREADY_EXISTS,
        );
      }
      user.email = normEmail || undefined;
    }

    if (dto.fullName) {
      user.fullName = dto.fullName.trim();
    }

    // Re-validate age if dateOfBirth changed
    if (dto.dateOfBirth) {
      const _age = calculateAge(dto.dateOfBirth);
      const isJr = isJrAgeEligible(dto.dateOfBirth);
      const roleToCheck = dto.role || user.role;

      if (roleToCheck === UserRole.MEMBER || roleToCheck === UserRole.PC) {
        this.verify.assertJrEligible(dto.dateOfBirth, roleToCheck);
      }
      user.dateOfBirth = dto.dateOfBirth;
      user.isJr = isJr;
    }

    // Handle role or PC status change
    if (dto.role) {
      user.role = dto.role;
    }

    if (dto.isActivePC !== undefined) {
      if (dto.isActivePC && !user.isActivePC) {
        // Enforce quota
        await this.verify.assertPcQuota(user.homeTownId);
      }
      user.isActivePC = dto.isActivePC;
    }

    if (dto.hasAppAccess !== undefined) {
      user.account.hasAppAccess = dto.hasAppAccess;
    }

    if (dto.gender !== undefined) {
      user.gender = dto.gender;
    }

    if (dto.integrationDate !== undefined) {
      user.integrationDate = dto.integrationDate;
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

    const saved = await user.save();

    // Recalculate town PC count
    if (user.homeTownId) {
      const pcCount = await this.verify.countActivePcs(user.homeTownId);
      await this.townModel
        .findByIdAndUpdate(user.homeTownId, { activePcCount: pcCount })
        .exec();
    }

    const populated = await saved.populate('homeTownId');

    // Notify member (if edited by leader) and notify Town PC
    const isSensitiveChange =
      dto.phoneNumber !== undefined ||
      dto.email !== undefined ||
      dto.role !== undefined ||
      dto.isActivePC !== undefined ||
      dto.hasAppAccess !== undefined;
    const isEditedByLeader = currentUser.id !== user._id.toString();

    if (isSensitiveChange || isEditedByLeader) {
      const townIdStr = user.homeTownId?.toString();
      const changedFields = Object.keys(dto).filter(
        (k) => (dto as Record<string, unknown>)[k] !== undefined,
      );
      this.eventEmitter.emit(AppEvent.USER_MEMBER_UPDATED, {
        memberId: user._id.toString(),
        memberName: user.fullName,
        townId: townIdStr ?? '',
        actorId: currentUser.id,
        actorName: currentUser.fullName,
        changedFields,
      } satisfies UserMemberUpdatedEvent);
    }

    return operationResult(this.mapUser(populated), SuccessCode.MEMBER_UPDATED);
  }

  /**
   * Updates app access, revocation status, or resends temporary credentials
   */
  async deleteMember(
    id: string,
    currentUser: IAuthUser,
  ): Promise<OperationResult<null>> {
    const user = await this.verify.requireById(this.userModel, id, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
    });

    const townId = user.homeTownId;
    const populated = await user.populate('homeTownId');
    const townName = (populated.homeTownId as any)?.name || 'Town';
    const townIdStr = townId?.toString();

    await this.userModel.findByIdAndDelete(id).exec();

    if (townId) {
      const pcCount = await this.verify.countActivePcs(townId);
      await this.townModel
        .findByIdAndUpdate(townId, { activePcCount: pcCount })
        .exec();
    }

    this.eventEmitter.emit(AppEvent.USER_MEMBER_DELETED, {
      memberId: id,
      memberName: user.fullName,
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
    const user = await this.verify.requireById(this.userModel, userId, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
    });
    user.preferredLanguage = language;
    await user.save();
    return operationResult(
      { preferredLanguage: user.preferredLanguage },
      SuccessCode.LANGUAGE_PREFERENCE_UPDATED,
    );
  }
}
