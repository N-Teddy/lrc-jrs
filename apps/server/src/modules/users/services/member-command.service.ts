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
import { refId } from '../../../core/utils/ref-id.util';
import { toTownSummary } from '../../../core/utils/town-summary.util';
import { User, type UserDocument } from '../../../database/schemas';
import { NOT_REVOKED_FILTER } from '../../../shared/account-access.util';
import { CredentialService, TokenService } from '../../../shared/token';
import { TownLookup } from '../../../shared/town-lookup.service';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { MediaService } from '../../media/media.service';
import { JifiHubWhatsAppChannel } from '../../notifications/channels/whatsapp/jifihub.whatsapp.channel';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  UserMemberDeletedEvent,
  UserMemberRegisteredEvent,
  UserMemberUpdatedEvent,
  UserPcContactChangedEvent,
} from '../../notifications/events/user.events';
import type { CreateMemberDto, UpdateMemberDto } from '../dto';
import { assertAgeEligible } from '../helpers/assert-age-eligible.util';
import { auditSnapshot } from '../helpers/audit-snapshot.util';
import { UserHelper } from '../helpers/user.helper';
import { MemberErasureService } from './member-erasure.service';
import { MemberLookup } from './member-lookup.service';
import { SecurityAuditService } from './security-audit.service';
import { SessionRevocationService } from './session-revocation.service';
import { TemporaryCredentialService } from './temporary-credential.service';

@Injectable()
export class MemberCommandService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly mediaService: MediaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly whatsApp: JifiHubWhatsAppChannel,
    private readonly towns: TownLookup,
    private readonly members: MemberLookup,
    private readonly erasure: MemberErasureService,
    private readonly userHelper: UserHelper,
    private readonly sessionRevocation: SessionRevocationService,
    private readonly temporaryCredentials: TemporaryCredentialService,
    private readonly audit: SecurityAuditService,
    private readonly unitOfWork: UnitOfWork,
    private readonly tokens: TokenService,
    private readonly credentials: CredentialService,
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
    const { _id: townObjectId } = await this.towns.require(normalizedTown);
    assertTownAccess(currentUser, townObjectId.toString(), 'write');

    // 2. Sanitize and validate phone
    const sanitizedPhone = PhoneSanitizer.require(dto.phoneNumber);
    const normalizedEmail = dto.email?.trim().toLowerCase();
    await this.members.assertContactFree({
      phone: sanitizedPhone,
      email: normalizedEmail,
    });

    // 3. Validate JR age eligibility
    const isJr = isJrAgeEligible(dto.dateOfBirth);
    assertAgeEligible(dto.dateOfBirth, UserRole.MEMBER);

    // Check WhatsApp existence
    const isWhatsappVerified = await this.whatsApp.checkContact(sanitizedPhone);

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
      role: UserRole.MEMBER,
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
    await this.unitOfWork.run(async () => {
      await createdUser.save();
      await this.temporaryCredentials.issue(createdUser, temporaryPassword);
    });

    const populated = await createdUser.populate('homeTownId');
    const townName = toTownSummary(populated.homeTownId)?.name ?? 'Town';

    this.eventEmitter.emit(AppEvent.USER_MEMBER_REGISTERED, {
      memberId: createdUser._id.toString(),
      memberName: createdUser.fullName,
      townId: townObjectId.toString(),
      townName,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies UserMemberRegisteredEvent);

    return operationResult(
      await this.userHelper.present(populated),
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
    const { currentPassword, ...changes } = dto;

    const sanitizedPhone = dto.phoneNumber
      ? PhoneSanitizer.require(dto.phoneNumber)
      : user.phoneNumber;
    const normalizedEmail =
      dto.email !== undefined
        ? dto.email.trim().toLowerCase() || undefined
        : user.email;
    const contactChanged =
      sanitizedPhone !== user.phoneNumber || normalizedEmail !== user.email;
    // A PC changing another PC's contact could take over that account.
    const isPeerPcContactChange =
      contactChanged &&
      currentUser.role === UserRole.PC &&
      user.role === UserRole.PC &&
      currentUser.id !== user._id.toString();
    if (contactChanged) {
      assertCanChangeMemberContact(currentUser, user);
      if (isPeerPcContactChange) {
        await this.assertOwnPassword(currentUser.id, currentPassword);
      }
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
      if (user.role !== UserRole.AP) {
        assertAgeEligible(dto.dateOfBirth, user.role);
      }
      user.dateOfBirth = dto.dateOfBirth;
      user.isJr = isJrAgeEligible(dto.dateOfBirth);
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
      await this.sessionRevocation.revokeAll(user._id, 'ACCOUNT_CHANGED');
    });

    const populated = await user.populate('homeTownId');

    // Notify member (if edited by leader) and notify Town PC
    const isSensitiveChange =
      dto.phoneNumber !== undefined || dto.email !== undefined;
    const isEditedByLeader = currentUser.id !== user._id.toString();

    if (isSensitiveChange || isEditedByLeader) {
      const changedFields = Object.keys(changes).filter(
        (k) => (changes as Record<string, unknown>)[k] !== undefined,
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

    if (isPeerPcContactChange) {
      this.eventEmitter.emit(AppEvent.USER_PC_CONTACT_CHANGED, {
        memberId: user._id.toString(),
        memberName: user.fullName,
        townId: refId(user.homeTownId),
        actorId: currentUser.id,
        actorName: currentUser.fullName,
        ...originalContact,
        locale: user.preferredLanguage ?? 'fr',
      } satisfies UserPcContactChangedEvent);
    }

    return operationResult(
      await this.userHelper.present(populated),
      SuccessCode.MEMBER_UPDATED,
    );
  }

  /** The actor confirms who they are with their own password. */
  private async assertOwnPassword(
    actorId: string,
    password: string | undefined,
  ): Promise<void> {
    if (!password) {
      throw new BadRequestAppException(
        ErrorCode.AUTH_CURRENT_PASSWORD_REQUIRED,
      );
    }
    const credential = await this.credentials.find(new Types.ObjectId(actorId));
    await this.tokens.assertSecretMatches(
      password,
      credential?.passwordHash,
      () =>
        new BadRequestAppException(ErrorCode.AUTH_CURRENT_PASSWORD_INCORRECT),
    );
  }

  /**
   * Removes a member by erasing their personal data; their history stays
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
    const before = auditSnapshot(user);
    const populated = await user.populate('homeTownId');
    const townName = toTownSummary(populated.homeTownId)?.name ?? 'Town';
    const townIdStr = townId?.toString();

    const deletedName = user.fullName;
    await this.erasure.erase(user, 'Deleted member', () =>
      this.audit.append({
        actor: currentUser,
        targetId: user._id.toString(),
        action: 'MEMBER_ANONYMIZED',
        before,
        after: { ...auditSnapshot(user), isAnonymized: user.isAnonymized },
        ipAddress,
      }),
    );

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

  /**
   * Changes the language used for the app and for messages to this user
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
