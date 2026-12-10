import {
  ErrorCode,
  type IAuthUser,
  type IUser,
  PaginationUtil,
  UserRole,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import {
  AccountStatus,
  IntakeStatus,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';
import type { MemberQueryDto } from '../dto';
import { UserHelper } from '../helpers/user.helper';

@Injectable()
export class MemberQueryService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly verify: VerificationService,
    private readonly userHelper: UserHelper,
  ) {}

  private resolveTown(id: string) {
    return this.verify.require(
      this.townModel,
      QueryFilterUtil.townIdentifier(id),
      { required: false },
    );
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
      const towns = await Promise.all(idList.map((id) => this.resolveTown(id)));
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
        const town = await this.resolveTown(requestedTown);
        if (town) {
          filter.homeTownId = town._id;
        }
      } else if (currentUser?.role !== UserRole.AP && currentUser?.homeTownId) {
        // Non-AP must always be scoped to their home or active town
        const fallbackTown = scopedTownId || currentUser.homeTownId;
        const town = await this.resolveTown(fallbackTown);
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

    const items = docs.map((d) => this.userHelper.mapUser(d));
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
      const town = await this.resolveTown(targetTown);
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
          $or: [
            // Intake reviews need approval even though app access is not granted yet.
            { intakeStatus: IntakeStatus.PENDING_REVIEW },
            {
              // Directory-only members are not awaiting account activation.
              // Invitations use MUST_CHANGE_PASSWORD until first-time setup.
              'account.hasAppAccess': true,
              'account.isAccessRevoked': { $ne: true },
              'account.status': {
                $in: [
                  AccountStatus.PENDING_ACTIVATION,
                  AccountStatus.MUST_CHANGE_PASSWORD,
                ],
              },
              intakeStatus: {
                $nin: [IntakeStatus.PENDING_REVIEW, IntakeStatus.REJECTED],
              },
            },
          ],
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
      invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
    });
    await user.populate('homeTownId');
    return this.userHelper.mapUser(user);
  }
}
