import { ErrorCode, type IUser, PaginationUtil } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import type { AuthorizedTownScope } from '../../../core/access/access-policy.types';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import {
  AccountStatus,
  IntakeStatus,
  User,
  type UserDocument,
} from '../../../database/schemas';
import {
  ACTIVE_PC_FILTER,
  NOT_REVOKED_FILTER,
} from '../../../shared/account-access.util';
import { APPROVED_MEMBER_FILTER } from '../../../shared/approved-member-filter';
import { VerificationService } from '../../../shared/verification.service';
import type { MemberQueryDto } from '../dto';
import { UserHelper } from '../helpers/user.helper';

@Injectable()
export class MemberQueryService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly verify: VerificationService,
    private readonly userHelper: UserHelper,
  ) {}

  async findAll(query: MemberQueryDto, scope: AuthorizedTownScope) {
    const { page, limit, skip } = PaginationUtil.normalize(query);

    const filter: Record<string, any> = {
      isAnonymized: { $ne: true },
      ...APPROVED_MEMBER_FILTER,
    };
    const andConditions: any[] = [];

    if (!scope.allTowns) {
      const scopedIds = scope.townIds ?? (scope.townId ? [scope.townId] : []);
      filter.homeTownId = {
        $in: scopedIds.map((id) => new Types.ObjectId(id)),
      };
    }

    // Role filter
    if (query.role) {
      filter.role = query.role;
    }

    // Status filter
    if (query.status) {
      filter['account.status'] = query.status;
    }
    if (query.isAccessRevoked !== undefined) {
      andConditions.push(
        query.isAccessRevoked
          ? { 'account.status': AccountStatus.REVOKED }
          : NOT_REVOKED_FILTER,
      );
    }
    if (query.isTemporaryPassword !== undefined) {
      filter.isTemporaryPassword = query.isTemporaryPassword;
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
  async getStats(scope: AuthorizedTownScope) {
    const filter: Record<string, unknown> = { isAnonymized: { $ne: true } };
    if (!scope.allTowns) {
      const scopedIds = scope.townIds ?? (scope.townId ? [scope.townId] : []);
      filter.homeTownId = {
        $in: scopedIds.map((id) => new Types.ObjectId(id)),
      };
    }
    const memberFilter = { ...filter, ...APPROVED_MEMBER_FILTER };
    const now = new Date();
    const quarterStart = new Date(
      Date.UTC(now.getUTCFullYear(), Math.floor(now.getUTCMonth() / 3) * 3, 1),
    );

    const [
      totalMembers,
      joinedThisQuarter,
      activeJrCount,
      activePcCount,
      appAccessCount,
      pendingActivationCount,
      activeAccountCount,
      pendingSetupCount,
      suspendedAccountCount,
    ] = await Promise.all([
      this.userModel.countDocuments(memberFilter).exec(),
      this.userModel
        .countDocuments({ ...memberFilter, createdAt: { $gte: quarterStart } })
        .exec(),
      this.userModel.countDocuments({ ...memberFilter, isJr: true }).exec(),
      this.userModel
        .countDocuments({
          ...memberFilter,
          ...ACTIVE_PC_FILTER,
        })
        .exec(),
      this.userModel
        .countDocuments({
          ...memberFilter,
          'account.hasAppAccess': true,
        })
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
      this.userModel
        .countDocuments({
          ...memberFilter,
          'account.hasAppAccess': true,
          ...NOT_REVOKED_FILTER,
          isTemporaryPassword: { $ne: true },
        })
        .exec(),
      this.userModel
        .countDocuments({
          ...memberFilter,
          'account.hasAppAccess': true,
          ...NOT_REVOKED_FILTER,
          isTemporaryPassword: true,
        })
        .exec(),
      this.userModel
        .countDocuments({
          ...memberFilter,
          'account.hasAppAccess': true,
          'account.status': AccountStatus.REVOKED,
        })
        .exec(),
    ]);

    return {
      totalMembers,
      joinedThisQuarter,
      activeJrCount,
      activePcCount,
      appAccessCount,
      pendingActivationCount,
      activeAccountCount,
      pendingSetupCount,
      suspendedAccountCount,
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
