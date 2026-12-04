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
import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { type Model, Types } from 'mongoose';
import { BadRequestAppException } from '../../core/exceptions/app.exception';
import { PasswordGeneratorUtil } from '../../core/utils/password-generator.util';
import { PhoneSanitizer } from '../../core/utils/phone-sanitizer.util';
import { QueryFilterUtil } from '../../core/utils/query-filter.util';
import { UserMapperUtil } from '../../core/utils/user-mapper.util';
import {
  AccountStatus,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../database/schemas';
import { MediaService } from '../../services/media.service';
import { VerificationService } from '../../shared/verification.service';
import type { IEmailChannel } from '../notifications/channels/email/email.channel.interface';
import { EMAIL_CHANNEL } from '../notifications/channels/email/email.channel.interface';
import { InAppGateway } from '../notifications/channels/in-app/in-app.gateway';
import type { IWhatsAppChannel } from '../notifications/channels/whatsapp/whatsapp.channel.interface';
import { WHATSAPP_CHANNEL } from '../notifications/channels/whatsapp/whatsapp.channel.interface';
import { AppEvent } from '../notifications/events/app.events';
import type {
  UserAccessGrantedEvent,
  UserAccessRevokedEvent,
  UserMemberDeletedEvent,
  UserMemberRegisteredEvent,
  UserMemberTransferredEvent,
  UserMemberUpdatedEvent,
  UserPcAppointedEvent,
  UserRoleChangedEvent,
  UserTownScopeUpdatedEvent,
} from '../notifications/events/user.events';
import type {
  ChangeTownPcDto,
  CreateMemberDto,
  MemberQueryDto,
  TransferTownDto,
  UpdateAccessDto,
  UpdateMemberDto,
} from './dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly mediaService: MediaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly gateway: InAppGateway,
    @Inject(WHATSAPP_CHANNEL) private readonly whatsApp: IWhatsAppChannel,
    @Inject(EMAIL_CHANNEL) private readonly email: IEmailChannel,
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

  async create(data: Partial<User>): Promise<UserDocument> {
    const created = new this.userModel(data);
    return created.save();
  }

  async update(
    id: string | Types.ObjectId,
    data: Partial<User>,
  ): Promise<UserDocument | null> {
    return this.userModel.findByIdAndUpdate(id, data, { new: true }).exec();
  }

  async findUsersWithoutAvatars(): Promise<UserDocument[]> {
    return this.userModel
      .find({
        $or: [
          { avatarUrl: { $exists: false } },
          { avatarUrl: null },
          { avatarUrl: '' },
          { avatarUrl: { $regex: '/raw/upload/' } },
        ],
      })
      .exec();
  }

  /**
   * Lists members with pagination, filtering, search, and town scoping
   */
  async findAll(
    query: MemberQueryDto,
    scopedTownId?: string,
    currentUser?: IAuthUser,
  ) {
    const { page, limit, skip } = PaginationUtil.normalize(query);

    const filter: Record<string, any> = {};
    const andConditions: any[] = [];

    // Town resolution:
    // Support multi-town filtering for inter-town rosters or single town scoping
    if (query.townIds) {
      const idList = query.townIds
        .split(',')
        .map((s) => s.trim())
        .filter(
          (id) =>
            Boolean(id) && !['all', 'national'].includes(id.toLowerCase()),
        );
      const towns = await Promise.all(
        idList.map((id) =>
          this.verify.require(
            this.townModel,
            Types.ObjectId.isValid(id) && id.length === 24
              ? { _id: id }
              : { code: id.toUpperCase() },
            { required: false },
          ),
        ),
      );
      const objectIds = towns
        .filter((town): town is TownDocument => town !== null)
        .map((town) => town._id as Types.ObjectId);
      if (objectIds.length > 0) {
        filter.homeTownId = { $in: objectIds };
      }
    } else {
      // AP can query any town or leave open; PC is scoped to target town
      const requestedTown = query.townId || scopedTownId;
      if (
        requestedTown &&
        !['all', 'national'].includes(requestedTown.toLowerCase())
      ) {
        const town = await this.verify.require(
          this.townModel,
          Types.ObjectId.isValid(requestedTown) && requestedTown.length === 24
            ? { _id: requestedTown }
            : { code: requestedTown.toUpperCase() },
          { required: false },
        );
        if (town) {
          filter.homeTownId = town._id;
        }
      } else if (currentUser?.role !== UserRole.AP && currentUser?.homeTownId) {
        // Non-AP must always be scoped to their home or active town
        const fallbackTown = scopedTownId || currentUser.homeTownId;
        const town = await this.verify.require(
          this.townModel,
          Types.ObjectId.isValid(fallbackTown) && fallbackTown.length === 24
            ? { _id: fallbackTown }
            : { code: fallbackTown.toUpperCase() },
          { required: false },
        );
        if (town) {
          filter.homeTownId = town._id;
        }
      }
    }

    // Role filter
    if (query.role) {
      filter.role = query.role;
    }

    // Status filter
    if (query.status) {
      filter['account.status'] = query.status;
    }

    // JR age eligibility filter
    if (query.isJr !== undefined) {
      filter.isJr = query.isJr;
    }

    // App access filter
    if (query.hasAppAccess !== undefined) {
      if (query.hasAppAccess) {
        filter['account.hasAppAccess'] = true;
      } else {
        andConditions.push({
          $or: [
            { 'account.hasAppAccess': false },
            { 'account.hasAppAccess': { $exists: false } },
            { account: { $exists: false } },
          ],
        });
      }
    }

    // Search query matching name, phone, or email
    const searchCondition = QueryFilterUtil.search(query.search, [
      'fullName',
      'phoneNumber',
      'email',
    ]);
    if (searchCondition) andConditions.push(searchCondition);

    if (andConditions.length > 0) {
      filter.$and = andConditions;
    }

    const [total, docs] = await Promise.all([
      this.userModel.countDocuments(filter).exec(),
      this.userModel
        .find(filter)
        .populate('homeTownId')
        .sort({ fullName: 1 })
        .skip(skip)
        .limit(limit)
        .exec(),
    ]);

    const items = docs.map((d) => this.mapUser(d));
    return {
      items,
      ...PaginationUtil.metadata(total, { page, limit }),
    };
  }

  /**
   * Retrieves summary metrics for a town hub
   */
  async getStats(scopedTownId?: string, currentUser?: IAuthUser) {
    const filter: Record<string, unknown> = {};
    const targetTown = scopedTownId || currentUser?.homeTownId;

    if (targetTown && !['all', 'national'].includes(targetTown.toLowerCase())) {
      const town = await this.verify.require(
        this.townModel,
        Types.ObjectId.isValid(targetTown) && targetTown.length === 24
          ? { _id: targetTown }
          : { code: targetTown.toUpperCase() },
        { required: false },
      );
      if (town) {
        filter.homeTownId = town._id;
      }
    }

    const [
      totalMembers,
      activeJrCount,
      activePcCount,
      appAccessCount,
      pendingActivationCount,
    ] = await Promise.all([
      this.userModel.countDocuments(filter).exec(),
      this.userModel.countDocuments({ ...filter, isJr: true }).exec(),
      this.userModel
        .countDocuments({
          ...filter,
          role: UserRole.PC,
          isActivePC: true,
          'account.isAccessRevoked': { $ne: true },
        })
        .exec(),
      this.userModel
        .countDocuments({ ...filter, 'account.hasAppAccess': true })
        .exec(),
      this.userModel
        .countDocuments({
          ...filter,
          'account.status': AccountStatus.PENDING_ACTIVATION,
        })
        .exec(),
    ]);

    return {
      totalMembers,
      activeJrCount,
      activePcCount,
      appAccessCount,
      pendingActivationCount,
    };
  }

  /**
   * Fetches full profile for a single member
   */
  async findMemberDetail(id: string): Promise<IUser> {
    const user = await this.verify.requireById(this.userModel, id, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
    });
    await user.populate('homeTownId');
    return this.mapUser(user);
  }

  /**
   * Registers a new member in the community hub
   */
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
    const isWhatsappVerified = await this.whatsApp.checkContact(sanitizedPhone);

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
  async updateAccess(
    id: string,
    dto: UpdateAccessDto,
    _currentUser: IAuthUser,
  ): Promise<OperationResult<IUser>> {
    const user = await this.verify.requireById(this.userModel, id, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
    });

    let accessGranted = false;
    let accessRevoked = false;

    if (dto.preferredLanguage) {
      user.preferredLanguage = dto.preferredLanguage;
    }

    if (dto.hasAppAccess !== undefined) {
      const wasAppAccess = user.account.hasAppAccess;
      user.account.hasAppAccess = dto.hasAppAccess;

      if (dto.hasAppAccess && !wasAppAccess) {
        accessGranted = true;
        // Invite to app
        const tempPassword = PasswordGeneratorUtil.generateTemporaryPassword();
        const hash = await bcrypt.hash(tempPassword, 10);
        user.passwordHash = hash;
        user.tempPasswordHash = hash;
        user.tempPasswordExpiresAt = DateUtil.addHours(
          DateUtil.now(),
          AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
        );
        user.isTemporaryPassword = true;
        user.account.isAccessRevoked = false;
        user.account.status = AccountStatus.MUST_CHANGE_PASSWORD;

        this.dispatchCredentials(
          user.fullName,
          user.phoneNumber,
          user.email,
          tempPassword,
          user.preferredLanguage || dto.preferredLanguage || 'fr',
        );
      }
    }

    if (dto.isAccessRevoked !== undefined) {
      user.account.isAccessRevoked = dto.isAccessRevoked;
      if (dto.isAccessRevoked) {
        accessRevoked = true;
        user.account.status = AccountStatus.REVOKED;
      } else if (user.account.status === AccountStatus.REVOKED) {
        user.account.status = AccountStatus.ACTIVE;
      }
    }

    // Resend invite / generate fresh temporary password
    if (dto.resendInvite) {
      if (!user.isTemporaryPassword) {
        throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
      }
      const tempPassword = PasswordGeneratorUtil.generateTemporaryPassword();
      const hash = await bcrypt.hash(tempPassword, 10);
      user.passwordHash = hash;
      user.tempPasswordHash = hash;
      user.tempPasswordExpiresAt = DateUtil.addHours(
        DateUtil.now(),
        AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
      );
      user.isTemporaryPassword = true;
      user.account.hasAppAccess = true;
      user.account.isAccessRevoked = false;
      user.account.status = AccountStatus.MUST_CHANGE_PASSWORD;

      this.dispatchCredentials(
        user.fullName,
        user.phoneNumber,
        user.email,
        tempPassword,
        user.preferredLanguage || dto.preferredLanguage || 'fr',
      );
    }

    if (dto.allowedReadTownIds !== undefined) {
      user.account.allowedReadTownIds = dto.allowedReadTownIds;
    }

    const saved = await user.save();
    const populated = await saved.populate('homeTownId');

    if (accessGranted) {
      this.eventEmitter.emit(AppEvent.USER_ACCESS_GRANTED, {
        userId: user._id.toString(),
        memberName: user.fullName,
        townId: user.homeTownId?.toString() ?? '',
        actorId: _currentUser.id,
        actorName: _currentUser.fullName,
      } satisfies UserAccessGrantedEvent);
    } else if (accessRevoked) {
      this.eventEmitter.emit(AppEvent.USER_ACCESS_REVOKED, {
        userId: user._id.toString(),
        memberName: user.fullName,
        townId: user.homeTownId?.toString() ?? '',
        actorId: _currentUser.id,
        actorName: _currentUser.fullName,
      } satisfies UserAccessRevokedEvent);
    } else if (dto.allowedReadTownIds !== undefined) {
      this.eventEmitter.emit(AppEvent.USER_TOWN_SCOPE_UPDATED, {
        userId: user._id.toString(),
        memberName: user.fullName,
        townId: user.homeTownId?.toString() ?? '',
        actorId: _currentUser.id,
      } satisfies UserTownScopeUpdatedEvent);
    }

    const successCode = dto.resendInvite
      ? SuccessCode.ACCESS_CREDENTIALS_RESENT
      : dto.isAccessRevoked === true
        ? SuccessCode.ACCESS_REVOKED
        : SuccessCode.ACCESS_UPDATED;

    return operationResult(this.mapUser(populated), successCode);
  }

  /**
   * Deactivates or removes a member (AP only)
   */
  async deleteMember(
    id: string,
    currentUser: IAuthUser,
  ): Promise<OperationResult<null>> {
    this.verify.authorize(currentUser, { roles: [UserRole.AP] });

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
  async transferMember(
    userId: string,
    dto: TransferTownDto,
    currentUser: IAuthUser,
  ): Promise<OperationResult<IUser>> {
    const user = await this.verify.requireById(this.userModel, userId, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
      invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
    });

    const currentTownIdStr = user.homeTownId?.toString();
    const destTownIdStr = dto.toTownId.toString();

    if (currentTownIdStr === destTownIdStr) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }

    const destTown = await this.verify.requireById(
      this.townModel,
      dto.toTownId,
      {
        notFoundCode: ErrorCode.TOWN_NOT_FOUND,
        invalidIdCode: ErrorCode.TOWN_INVALID_ID,
      },
    );

    // Role check: AP can transfer anyone; PC can only transfer members out of their assigned hub
    this.verify.authorize(currentUser, {
      roles: [UserRole.AP, UserRole.PC],
      townId: currentTownIdStr,
      write: true,
    });

    // Build transfer record
    const transferRecord = {
      fromTownId: currentTownIdStr,
      toTownId: destTownIdStr,
      transferredAt: new Date().toISOString(),
      transferredBy: currentUser.fullName || currentUser.id,
      reason: dto.reason?.trim() || undefined,
    };

    if (!user.transferHistory) {
      user.transferHistory = [];
    }
    user.transferHistory.push(transferRecord as any);

    // Update member's home town
    user.homeTownId = new Types.ObjectId(destTownIdStr) as any;

    // If member was PC in old town, reset PC status in new town to avoid exceeding quota
    if (user.isActivePC) {
      user.isActivePC = false;
      if (user.role === UserRole.PC) {
        user.role = UserRole.MEMBER;
      }
    }

    await user.save();

    const fromTown = currentTownIdStr
      ? await this.townModel.findById(currentTownIdStr).exec()
      : null;
    const fromTownName = fromTown?.name || 'Former Town';
    const toTownName = destTown.name;

    this.eventEmitter.emit(AppEvent.USER_MEMBER_TRANSFERRED, {
      memberId: user._id.toString(),
      memberName: user.fullName,
      fromTownId: currentTownIdStr ?? '',
      fromTownName,
      toTownId: destTownIdStr,
      toTownName,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies UserMemberTransferredEvent);

    user.homeTownId = destTown as any;
    return operationResult(this.mapUser(user), SuccessCode.TOWN_TRANSFERRED);
  }

  private dispatchCredentials(
    name: string,
    phone: string,
    email?: string,
    tempPassword?: string,
    language: 'fr' | 'en' = 'fr',
  ): void {
    if (!tempPassword) return;

    this.whatsApp
      .sendTemporaryPassword(
        phone,
        {
          fullName: name,
          tempPassword,
          expiresInHours: AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
        },
        language,
      )
      .catch((err) =>
        this.logger.warn(`Failed sending WhatsApp invite: ${err.message}`),
      );

    if (email) {
      this.email
        .sendTemporaryPassword(
          email,
          {
            fullName: name,
            tempPassword,
            expiresInHours: AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
          },
          language,
        )
        .catch((err) =>
          this.logger.warn(`Failed sending Email invite: ${err.message}`),
        );
    }
  }

  /**
   * Transitions PC (Program Coordinator) leadership in a town.
   * Can replace an outgoing PC by either:
   * 1. Demoting them to a regular member (keeping member app access)
   * 2. Revoking their account access completely
   */
  async changeTownPc(
    dto: ChangeTownPcDto,
    currentUser: IAuthUser,
  ): Promise<
    OperationResult<{
      newPc: IUser;
      outgoingPc?: IUser;
    }>
  > {
    // 1. Authorization: Only AP or the active PC of that town can transition leadership
    this.verify.authorize(currentUser, {
      roles: [UserRole.AP, UserRole.PC],
      townId: dto.townId,
      write: true,
    });

    const townObjectId = new Types.ObjectId(dto.townId);

    // 2. Fetch new PC candidate
    const newPc = await this.verify.requireById(
      this.userModel,
      dto.newPcUserId,
      { notFoundCode: ErrorCode.MEMBER_NOT_FOUND },
    );

    // Validate age eligibility for PC (18-30)
    this.verify.assertJrEligible(newPc.dateOfBirth, UserRole.PC);

    let outgoingPc: UserDocument | null = null;

    // 3. Handle outgoing PC if specified
    if (dto.outgoingPcUserId) {
      if (dto.outgoingPcUserId === dto.newPcUserId) {
        throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
      }

      outgoingPc = await this.verify.requireById(
        this.userModel,
        dto.outgoingPcUserId,
        { notFoundCode: ErrorCode.MEMBER_NOT_FOUND },
      );

      // Step down from PC role
      outgoingPc.role = UserRole.MEMBER;
      outgoingPc.isActivePC = false;

      if (dto.outgoingPcDisposition === 'revoke_access') {
        outgoingPc.account.isAccessRevoked = true;
        outgoingPc.account.hasAppAccess = false;
        outgoingPc.lastLogoutAt = new Date();
      } else {
        // Demote to regular member with app access intact
        outgoingPc.account.isAccessRevoked = false;
        outgoingPc.account.hasAppAccess = true;
      }

      await outgoingPc.save();
    }

    // 4. Verify PC quota for this town (max 2 active PCs)
    await this.verify.assertPcQuota(townObjectId);

    // 5. Promote new PC
    newPc.role = UserRole.PC;
    newPc.isActivePC = true;
    newPc.homeTownId = townObjectId;

    // Ensure new PC has app access enabled
    let generatedPassword: string | undefined;
    if (!newPc.account?.hasAppAccess || newPc.account?.isAccessRevoked) {
      newPc.account.hasAppAccess = true;
      newPc.account.isAccessRevoked = false;
      generatedPassword = PasswordGeneratorUtil.generateTemporaryPassword();
      newPc.passwordHash = await bcrypt.hash(generatedPassword, 10);
      newPc.tempPasswordHash = newPc.passwordHash;
      newPc.tempPasswordExpiresAt = DateUtil.addHours(
        DateUtil.now(),
        AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
      );
      newPc.isTemporaryPassword = true;
    }

    await newPc.save();

    if (generatedPassword) {
      this.dispatchCredentials(
        newPc.fullName,
        newPc.phoneNumber,
        newPc.email,
        generatedPassword,
      );
    }

    // Emit a single event — the listener handles new PC, outgoing PC, and town broadcast
    const town = await this.townModel.findById(townObjectId).exec();
    const townName = town?.name || 'Town';
    this.eventEmitter.emit(AppEvent.USER_PC_APPOINTED, {
      newPcId: newPc._id.toString(),
      newPcName: newPc.fullName,
      outgoingPcId: outgoingPc?._id.toString(),
      outgoingPcName: outgoingPc?.fullName,
      outgoingPcRevoked: dto.outgoingPcDisposition === 'revoke_access',
      townId: dto.townId,
      townName,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies UserPcAppointedEvent);

    return operationResult(
      {
        newPc: this.mapUser(newPc),
        outgoingPc: outgoingPc ? this.mapUser(outgoingPc) : undefined,
      },
      outgoingPc
        ? SuccessCode.PC_LEADERSHIP_TRANSFERRED
        : SuccessCode.PC_APPOINTED,
    );
  }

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
