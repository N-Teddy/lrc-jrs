import {
  AUTH_LIFETIMES,
  DateUtil,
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
import * as bcrypt from 'bcrypt';
import { type Model, Types } from 'mongoose';
import { assertTownAccess } from '../../../core/access/town-access.policy';
import {
  BadRequestAppException,
  ConflictAppException,
  ForbiddenAppException,
} from '../../../core/exceptions/app.exception';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import { PhoneSanitizer } from '../../../core/utils/phone-sanitizer.util';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import {
  AccountStatus,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { TokenService } from '../../../shared/token/token.service';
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
import {
  assertCanChangeMemberContact,
  assertCanManageMember,
} from '../helpers/member-authorization.helper';
import { UserHelper } from '../helpers/user.helper';
import { SecurityAuditService } from './security-audit.service';
import { SessionRevocationService } from './session-revocation.service';

@Injectable()
export class MemberCommandService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly mediaService: MediaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly whatsAppContacts: WhatsAppContactVerifierService,
    private readonly verify: VerificationService,
    private readonly userHelper: UserHelper,
    private readonly tokenService: TokenService,
    private readonly sessionRevocation: SessionRevocationService,
    private readonly audit: SecurityAuditService,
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
    const assignedRole = UserRole.MEMBER;
    this.verify.assertJrEligible(dto.dateOfBirth, assignedRole);

    const isPC = false;

    // New members always receive standard member access; access changes use the access command.
    const hasAppAccess = true;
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
      this.userHelper.dispatchCredentialsIssued(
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
    const user = await this.verify.requireById(this.userModel, id, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
      invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
    });

    assertCanManageMember(currentUser, user);
    const originalContact = {
      phoneNumber: user.phoneNumber,
      email: user.email,
    };

    const sanitizedPhone =
      dto.phoneNumber !== undefined
        ? PhoneSanitizer.toInternationalDigits(dto.phoneNumber)
        : user.phoneNumber;
    const normalizedEmail =
      dto.email !== undefined
        ? dto.email.trim().toLowerCase() || undefined
        : user.email;
    const contactChanged =
      sanitizedPhone !== user.phoneNumber || normalizedEmail !== user.email;
    if (contactChanged) {
      assertCanChangeMemberContact(currentUser, user._id.toString());
    }

    // Check phone uniqueness if modified
    if (dto.phoneNumber !== undefined) {
      if (sanitizedPhone && sanitizedPhone !== user.phoneNumber) {
        await this.verify.assertUnique(
          this.userModel,
          { phoneNumber: sanitizedPhone, _id: { $ne: user._id } },
          ErrorCode.MEMBER_ALREADY_EXISTS,
        );
        user.phoneNumber = sanitizedPhone;
      }
    }

    // Check email uniqueness if modified
    if (dto.email !== undefined) {
      if (normalizedEmail && normalizedEmail !== user.email) {
        await this.verify.assertUnique(
          this.userModel,
          { email: normalizedEmail, _id: { $ne: user._id } },
          ErrorCode.MEMBER_ALREADY_EXISTS,
        );
      }
      user.email = normalizedEmail;
    }

    if (dto.fullName) {
      user.fullName = dto.fullName.trim();
    }

    // Re-validate age if dateOfBirth changed
    if (dto.dateOfBirth) {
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

    if (contactChanged) user.lastLogoutAt = new Date();
    const saved = await user.save();
    if (contactChanged) {
      await this.tokenService.revokeAllForUser(user._id);
      await this.audit.append({
        actor: currentUser,
        targetId: user._id.toString(),
        action: 'MEMBER_CONTACT_CHANGED',
        before: originalContact,
        after: { phoneNumber: user.phoneNumber, email: user.email },
        ipAddress,
      });
    }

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
      dto.phoneNumber !== undefined || dto.email !== undefined;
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
    const user = await this.verify.requireById(this.userModel, id, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
      invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
    });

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
          'account.isAccessRevoked': { $ne: true },
          'account.status': { $ne: AccountStatus.REVOKED },
        })
        .exec();
      if (activeAdmins <= 1) {
        throw new ConflictAppException(ErrorCode.BAD_REQUEST);
      }
    }

    const townId = user.homeTownId;
    const before = {
      role: user.role,
      homeTownId: user.homeTownId?.toString(),
      isActivePC: user.isActivePC,
      hasAppAccess: user.account.hasAppAccess,
      isAccessRevoked: user.account.isAccessRevoked,
    };
    const populated = await user.populate('homeTownId');
    const townName = (populated.homeTownId as any)?.name || 'Town';
    const townIdStr = townId?.toString();

    anonymizeUserRecord(user, 'Deleted member');
    await user.save();
    await this.audit.append({
      actor: currentUser,
      targetId: user._id.toString(),
      action: 'MEMBER_ANONYMIZED',
      before,
      after: {
        role: user.role,
        homeTownId: user.homeTownId?.toString(),
        isActivePC: user.isActivePC,
        hasAppAccess: user.account.hasAppAccess,
        isAccessRevoked: user.account.isAccessRevoked,
        isAnonymized: user.isAnonymized,
      },
      ipAddress,
    });
    await this.sessionRevocation.revokeUserSessions(user._id.toString());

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
      invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
    });
    user.preferredLanguage = language;
    await user.save();
    return operationResult(
      { preferredLanguage: user.preferredLanguage },
      SuccessCode.LANGUAGE_PREFERENCE_UPDATED,
    );
  }
}
