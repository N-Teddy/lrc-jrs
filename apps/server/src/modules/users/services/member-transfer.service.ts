import {
  ErrorCode,
  type IAuthUser,
  type IUser,
  type OperationResult,
  operationResult,
  PaginationUtil,
  SuccessCode,
  UserRole,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, type PipelineStage, Types } from 'mongoose';
import type { AuthorizedTownScope } from '../../../core/access/access-policy.types';
import { assertCanTransferMember } from '../../../core/access/member-access.policy';
import { scopeTownIds } from '../../../core/access/town-access.policy';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import { refId } from '../../../core/utils/ref-id.util';
import {
  Town,
  type TownDocument,
  type TownTransferRecord,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type { UserMemberTransferredEvent } from '../../notifications/events/user.events';
import type { TransferQueryDto, TransferTownDto } from '../dto';
import { UserHelper } from '../helpers/user.helper';
import { MemberLookup } from './member-lookup.service';
import { SecurityAuditService } from './security-audit.service';
import { SessionRevocationService } from './session-revocation.service';

/** One page of the ledger, with the totals for every matching transfer. */
interface TransferLedgerPage {
  items: Array<
    Pick<
      User,
      'fullName' | 'phoneNumber' | 'avatarUrl' | 'role' | 'isJr' | 'homeTownId'
    > & {
      _id: Types.ObjectId;
      transfer: TownTransferRecord;
      transferIndex: number;
    }
  >;
  count: Array<{ total: number }>;
  metrics: Array<{
    totalRelocations: number;
    inbound: number;
    outbound: number;
    transferredMembersCount: number;
  }>;
}

@Injectable()
export class MemberTransferService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
    private readonly members: MemberLookup,
    private readonly userHelper: UserHelper,
    private readonly sessionRevocation: SessionRevocationService,
    private readonly audit: SecurityAuditService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async getTransferLedger(query: TransferQueryDto, scope: AuthorizedTownScope) {
    const { page, limit, skip } = PaginationUtil.normalize(query);
    const activeTownId = scope.allTowns ? query.activeTownId : scope.townId;
    const baseMatch: Record<string, unknown> = {
      isAnonymized: { $ne: true },
      'transferHistory.0': { $exists: true },
    };
    const townIds = scopeTownIds(scope)?.map(String);
    const baseConditions: Record<string, unknown>[] = [];

    if (townIds) {
      baseConditions.push({
        $or: [
          { 'transferHistory.fromTownId': { $in: townIds } },
          { 'transferHistory.toTownId': { $in: townIds } },
        ],
      });
    }

    if (query.townId) {
      baseConditions.push({
        $or: [
          { 'transferHistory.fromTownId': query.townId },
          { 'transferHistory.toTownId': query.townId },
        ],
      });
    }

    const activeConditions: Record<string, unknown>[] = [];
    if (query.direction === 'INBOUND' && activeTownId) {
      activeConditions.push({ 'transferHistory.toTownId': activeTownId });
    }
    if (query.direction === 'OUTBOUND' && activeTownId) {
      activeConditions.push({ 'transferHistory.fromTownId': activeTownId });
    }

    const itemConditions: Record<string, unknown>[] = [...activeConditions];
    if (query.search?.trim()) {
      const search = new RegExp(
        QueryFilterUtil.escapeRegex(query.search.trim()),
        'i',
      );
      const matchingTownIds = (
        await this.townModel
          .find({ $or: [{ name: search }, { code: search }] })
          .distinct('_id')
          .exec()
      ).map((id) => id.toString());
      itemConditions.push({
        $or: [
          { fullName: search },
          { phoneNumber: search },
          { 'transferHistory.transferredBy': search },
          { 'transferHistory.reason': search },
          { 'transferHistory.fromTownId': { $in: matchingTownIds } },
          { 'transferHistory.toTownId': { $in: matchingTownIds } },
        ],
      });
    }

    const itemPipeline: PipelineStage.FacetPipelineStage[] = [];
    if (itemConditions.length)
      itemPipeline.push({
        $match: { $and: itemConditions },
      } as PipelineStage.Match);
    itemPipeline.push(
      { $sort: { 'transferHistory.transferredAt': -1, _id: 1 } },
      { $skip: skip },
      { $limit: limit },
      {
        $project: {
          _id: 1,
          fullName: 1,
          phoneNumber: 1,
          avatarUrl: 1,
          role: 1,
          isJr: 1,
          homeTownId: 1,
          transfer: '$transferHistory',
          transferIndex: 1,
        },
      },
    );

    const metricsPipeline: PipelineStage.FacetPipelineStage[] = [
      {
        $group: {
          _id: null,
          totalRelocations: { $sum: 1 },
          inbound: activeTownId
            ? {
                $sum: {
                  $cond: [
                    { $eq: ['$transferHistory.toTownId', activeTownId] },
                    1,
                    0,
                  ],
                },
              }
            : { $sum: 0 },
          outbound: activeTownId
            ? {
                $sum: {
                  $cond: [
                    { $eq: ['$transferHistory.fromTownId', activeTownId] },
                    1,
                    0,
                  ],
                },
              }
            : { $sum: 0 },
          memberIds: { $addToSet: '$_id' },
        },
      },
      {
        $project: {
          _id: 0,
          totalRelocations: 1,
          inbound: 1,
          outbound: 1,
          transferredMembersCount: { $size: '$memberIds' },
        },
      },
    ];

    const [result] = await this.userModel
      .aggregate<TransferLedgerPage>([
        { $match: baseMatch },
        {
          $unwind: {
            path: '$transferHistory',
            includeArrayIndex: 'transferIndex',
          },
        },
        ...(baseConditions.length
          ? [{ $match: { $and: baseConditions } }]
          : []),
        {
          $facet: {
            items: itemPipeline,
            count: [
              ...(itemConditions.length
                ? [
                    {
                      $match: { $and: itemConditions },
                    } as PipelineStage.Match,
                  ]
                : []),
              { $count: 'total' },
            ],
            metrics: metricsPipeline,
          },
        },
      ])
      .exec();

    const items = (result?.items ?? []).map((item) => ({
      ...item.transfer,
      id: `${item._id}_${item.transfer.transferredAt}_${item.transferIndex}`,
      memberId: item._id.toString(),
      memberName: item.fullName,
      memberAvatar: item.avatarUrl,
      memberPhone: item.phoneNumber ?? '',
      memberRole: item.role,
      memberIsJr: item.isJr,
      memberCurrentTownId: item.homeTownId?.toString() ?? '',
    }));
    const total = result?.count?.[0]?.total ?? 0;
    const metrics = result?.metrics?.[0] ?? {
      totalRelocations: 0,
      inbound: 0,
      outbound: 0,
      transferredMembersCount: 0,
    };

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      metrics,
    };
  }

  async transferMember(
    userId: string,
    dto: TransferTownDto,
    currentUser: IAuthUser,
    ipAddress?: string,
  ): Promise<OperationResult<IUser>> {
    const user = await this.members.require(userId);

    assertCanTransferMember(currentUser, user);

    const currentTownIdStr = refId(user.homeTownId);
    const before = {
      homeTownId: currentTownIdStr,
      role: user.role,
      allowedReadTownIds: [...(user.account.allowedReadTownIds ?? [])],
    };
    const destTownIdStr = dto.toTownId.toString();

    if (currentTownIdStr === destTownIdStr) {
      throw new BadRequestAppException(ErrorCode.TRANSFER_SAME_TOWN);
    }

    const destTown = await this.verify.requireById(
      this.townModel,
      dto.toTownId,
      {
        notFoundCode: ErrorCode.TOWN_NOT_FOUND,
        invalidIdCode: ErrorCode.TOWN_INVALID_ID,
      },
    );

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
    user.transferHistory.push(transferRecord);

    // Update member's home town
    user.homeTownId = new Types.ObjectId(destTownIdStr);

    // PC authority is town-bound: a transfer always removes the role.
    if (user.role === UserRole.PC) {
      user.role = UserRole.MEMBER;
    }
    if (user.account) user.account.allowedReadTownIds = [];

    await this.unitOfWork.run(async () => {
      await user.save();
      await this.audit.append({
        actor: currentUser,
        targetId: user._id.toString(),
        action: 'MEMBER_TRANSFERRED',
        before,
        after: {
          homeTownId: destTownIdStr,
          role: user.role,
          allowedReadTownIds: [...(user.account.allowedReadTownIds ?? [])],
        },
        ipAddress,
      });
      await this.sessionRevocation.revokeStored(user._id.toString());
    });
    this.sessionRevocation.closeLive(user._id.toString());

    const fromTown = currentTownIdStr
      ? await this.verify.require(
          this.townModel,
          { _id: currentTownIdStr },
          { required: false },
        )
      : null;
    const fromTownName = fromTown?.name || 'Former Town';
    const toTownName = destTown.name;

    this.eventEmitter.emit(AppEvent.USER_MEMBER_TRANSFERRED, {
      memberId: user._id.toString(),
      memberName: user.fullName,
      fromTownId: currentTownIdStr,
      fromTownName,
      toTownId: destTownIdStr,
      toTownName,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies UserMemberTransferredEvent);

    await user.populate('homeTownId');
    return operationResult(
      this.userHelper.mapUser(user),
      SuccessCode.TOWN_TRANSFERRED,
    );
  }
}
