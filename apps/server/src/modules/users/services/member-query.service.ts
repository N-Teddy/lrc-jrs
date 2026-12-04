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
export class MemberQueryService {
  private readonly logger = new Logger(MemberQueryService.name);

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
}
