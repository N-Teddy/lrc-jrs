import {
  canSeeApplicants,
  ErrorCode,
  type IAuthUser,
  type IUser,
  PaginationUtil,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { AuthorizedTownScope } from '../../../core/access/access-policy.types';
import { scopeTownIds } from '../../../core/access/town-access.policy';
import { ForbiddenAppException } from '../../../core/exceptions/app.exception';
import {
  type QueryCondition,
  QueryFilterUtil,
} from '../../../core/utils/query-filter.util';
import { refId } from '../../../core/utils/ref-id.util';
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
import type { MemberQueryDto } from '../dto';
import { UserHelper } from '../helpers/user.helper';
import { MemberLookup } from './member-lookup.service';

@Injectable()
export class MemberQueryService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly members: MemberLookup,
    private readonly userHelper: UserHelper,
  ) {}

  async findAll(query: MemberQueryDto, scope: AuthorizedTownScope) {
    const { page, limit, skip } = PaginationUtil.normalize(query);

    const filter: QueryCondition = {
      isAnonymized: { $ne: true },
      ...APPROVED_MEMBER_FILTER,
    };
    const andConditions: QueryCondition[] = [];

    const townIds = scopeTownIds(scope);
    if (townIds) filter.homeTownId = { $in: townIds };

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

    const items = await this.userHelper.presentMany(docs);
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
    const townIds = scopeTownIds(scope);
    if (townIds) filter.homeTownId = { $in: townIds };
    const now = new Date();
    const quarterStart = new Date(
      Date.UTC(now.getUTCFullYear(), Math.floor(now.getUTCMonth() / 3) * 3, 1),
    );

    const withAccess = {
      ...APPROVED_MEMBER_FILTER,
      'account.hasAppAccess': true,
    };
    const counts = {
      totalMembers: APPROVED_MEMBER_FILTER,
      joinedThisQuarter: {
        ...APPROVED_MEMBER_FILTER,
        createdAt: { $gte: quarterStart },
      },
      activeJrCount: { ...APPROVED_MEMBER_FILTER, isJr: true },
      activePcCount: { ...APPROVED_MEMBER_FILTER, ...ACTIVE_PC_FILTER },
      appAccessCount: withAccess,
      pendingActivationCount: {
        $or: [
          // Intake reviews need approval even though app access is not granted yet.
          { intakeStatus: IntakeStatus.PENDING_REVIEW },
          {
            // Directory-only members are not awaiting account activation.
            // Invitations use MUST_CHANGE_PASSWORD until first-time setup.
            ...withAccess,
            'account.status': {
              $in: [
                AccountStatus.PENDING_ACTIVATION,
                AccountStatus.MUST_CHANGE_PASSWORD,
              ],
            },
          },
        ],
      },
      activeAccountCount: {
        ...withAccess,
        ...NOT_REVOKED_FILTER,
        isTemporaryPassword: { $ne: true },
      },
      pendingSetupCount: {
        ...withAccess,
        ...NOT_REVOKED_FILTER,
        isTemporaryPassword: true,
      },
      suspendedAccountCount: {
        ...withAccess,
        'account.status': AccountStatus.REVOKED,
      },
    } satisfies Record<string, QueryCondition>;

    const [found] = await this.userModel
      .aggregate<Record<string, Array<{ count: number }>>>([
        { $match: filter },
        {
          $facet: Object.fromEntries(
            Object.entries(counts).map(([name, match]) => [
              name,
              [{ $match: match }, { $count: 'count' }],
            ]),
          ),
        },
      ])
      .exec();
    return Object.fromEntries(
      Object.keys(counts).map((name) => [name, found[name][0]?.count ?? 0]),
    ) as Record<keyof typeof counts, number>;
  }

  /**
   * Fetches the full profile of a member. Someone who was not accepted yet, or
   * was refused, is only shown to those who may see the town's applicants.
   */
  async findMemberDetail(id: string, currentUser: IAuthUser): Promise<IUser> {
    const user = await this.members.require(id);
    const isMember =
      user.intakeStatus === IntakeStatus.APPROVED || user.isAnonymized;
    if (!isMember && !canSeeApplicants(currentUser, refId(user.homeTownId))) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }
    await user.populate('homeTownId');
    return this.userHelper.present(user);
  }
}
