import {
  ErrorCode,
  type IAuthUser,
  type IRecentTransferItem,
  type ITownTransfer,
  PaginationUtil,
  UserRole,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, type PipelineStage, Types } from 'mongoose';
import type { AuthorizedTownScope } from '../../../core/access/access-policy.types';
import {
  canAccessTown,
  scopeTownIds,
} from '../../../core/access/town-access.policy';
import { ForbiddenAppException } from '../../../core/exceptions/app.exception';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import {
  Town,
  type TownDocument,
  TownTransfer,
  type TownTransferDocument,
  type User,
} from '../../../database/schemas';
import type { TransferQueryDto } from '../dto';

type NewTransfer = Pick<
  TownTransfer,
  'memberId' | 'fromTownId' | 'toTownId' | 'transferredBy' | 'reason'
>;

type StoredTransfer = NewTransfer &
  Pick<TownTransfer, 'transferredAt'> & { _id: Types.ObjectId };

type TransferWithMember = StoredTransfer & {
  member: Pick<
    User,
    'fullName' | 'phoneNumber' | 'avatarUrl' | 'role' | 'isJr' | 'homeTownId'
  >;
};

/** One page of the ledger, with the totals for every transfer in scope. */
interface TransferLedgerPage {
  items: TransferWithMember[];
  count: Array<{ total: number }>;
  metrics: Array<{
    totalRelocations: number;
    inbound: number;
    outbound: number;
    transferredMembersCount: number;
  }>;
}

/** Adds the member to each transfer, and drops those of erased members. */
const WITH_MEMBER: [PipelineStage.Lookup, PipelineStage.Unwind] = [
  {
    $lookup: {
      from: 'users',
      localField: 'memberId',
      foreignField: '_id',
      as: 'member',
      pipeline: [
        { $match: { isAnonymized: { $ne: true } } },
        {
          $project: {
            fullName: 1,
            phoneNumber: 1,
            avatarUrl: 1,
            role: 1,
            isJr: 1,
            homeTownId: 1,
          },
        },
      ],
    },
  },
  { $unwind: '$member' },
];

/** The only place that reads or writes town transfers. */
@Injectable()
export class TransferLedgerService {
  constructor(
    @InjectModel(TownTransfer.name)
    private readonly transfers: Model<TownTransferDocument>,
    @InjectModel(Town.name) private readonly towns: Model<TownDocument>,
  ) {}

  /** Call inside the transaction that moves the member. */
  async record(transfer: NewTransfer): Promise<void> {
    await this.transfers.create(transfer);
  }

  /** Transfers of each member, oldest first. */
  async historyOf(
    memberIds: Types.ObjectId[],
  ): Promise<Map<string, ITownTransfer[]>> {
    const history = new Map<string, ITownTransfer[]>();
    if (!memberIds.length) return history;
    const transfers = await this.transfers
      .find({ memberId: { $in: memberIds } })
      .sort({ transferredAt: 1, _id: 1 })
      .lean<StoredTransfer[]>()
      .exec();
    for (const transfer of transfers) {
      const key = transfer.memberId.toString();
      const entries = history.get(key) ?? [];
      entries.push(this.toTownTransfer(transfer));
      history.set(key, entries);
    }
    return history;
  }

  /**
   * Directions are seen from the active town. A chosen town is the other
   * side: the page then lists the moves between the two towns.
   */
  async page(
    query: TransferQueryDto,
    scope: AuthorizedTownScope,
    user: IAuthUser,
  ) {
    const { page, limit, skip } = PaginationUtil.normalize(query);
    const activeTownId = this.referenceTown(query.activeTownId, user);
    const otherTownId =
      query.townId && scope.townId && activeTownId?.toString() !== scope.townId
        ? new Types.ObjectId(scope.townId)
        : undefined;
    const inScope =
      otherTownId && activeTownId
        ? {
            $or: [
              { fromTownId: activeTownId, toTownId: otherTownId },
              { fromTownId: otherTownId, toTownId: activeTownId },
            ],
          }
        : this.townFilter(scopeTownIds(scope));

    const itemConditions: Record<string, unknown>[] = [];
    if (query.direction === 'INBOUND' && activeTownId) {
      itemConditions.push({ toTownId: activeTownId });
    }
    if (query.direction === 'OUTBOUND' && activeTownId) {
      itemConditions.push({ fromTownId: activeTownId });
    }
    const search = query.search?.trim();
    if (search) {
      itemConditions.push(
        await this.textFilter(
          new RegExp(QueryFilterUtil.escapeRegex(search), 'i'),
        ),
      );
    }
    const matchItems: PipelineStage.Match[] = itemConditions.length
      ? [{ $match: { $and: itemConditions } }]
      : [];
    const countWhere = (field: '$fromTownId' | '$toTownId') =>
      activeTownId
        ? { $sum: { $cond: [{ $eq: [field, activeTownId] }, 1, 0] } }
        : { $sum: 0 };

    const [result] = await this.transfers
      .aggregate<TransferLedgerPage>([
        { $match: inScope },
        ...WITH_MEMBER,
        {
          $facet: {
            items: [
              ...matchItems,
              { $sort: { transferredAt: -1, _id: 1 } },
              { $skip: skip },
              { $limit: limit },
            ],
            count: [...matchItems, { $count: 'total' }],
            metrics: [
              {
                $group: {
                  _id: null,
                  totalRelocations: { $sum: 1 },
                  inbound: countWhere('$toTownId'),
                  outbound: countWhere('$fromTownId'),
                  memberIds: { $addToSet: '$memberId' },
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
            ],
          },
        },
      ])
      .exec();

    const total = result?.count[0]?.total ?? 0;
    return {
      items: (result?.items ?? []).map(({ member, ...transfer }) => ({
        ...this.toTownTransfer(transfer),
        id: transfer._id.toString(),
        memberId: transfer.memberId.toString(),
        memberName: member.fullName,
        memberAvatar: member.avatarUrl,
        memberPhone: member.phoneNumber ?? '',
        memberRole: member.role,
        memberIsJr: member.isJr,
        memberCurrentTownId: member.homeTownId?.toString() ?? '',
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      metrics: result?.metrics[0] ?? {
        totalRelocations: 0,
        inbound: 0,
        outbound: 0,
        transferredMembersCount: 0,
      },
    };
  }

  /** Latest transfers from or to these towns; all towns when undefined. */
  async recent(
    townIds: Types.ObjectId[] | undefined,
    limit: number,
  ): Promise<IRecentTransferItem[]> {
    const transfers = await this.transfers
      .aggregate<TransferWithMember>([
        { $match: this.townFilter(townIds) },
        { $sort: { transferredAt: -1, _id: 1 } },
        ...WITH_MEMBER,
        { $limit: limit },
      ])
      .exec();
    const towns = await this.towns
      .find(
        {
          _id: {
            $in: transfers.flatMap((item) => [item.fromTownId, item.toTownId]),
          },
        },
        'name',
      )
      .lean()
      .exec();
    const names = new Map(towns.map((town) => [String(town._id), town.name]));
    const nameOf = (id: Types.ObjectId) => names.get(String(id)) ?? String(id);

    return transfers.map((transfer) => ({
      id: transfer._id.toString(),
      memberId: transfer.memberId.toString(),
      memberName: transfer.member.fullName,
      fromTownName: nameOf(transfer.fromTownId),
      toTownName: nameOf(transfer.toTownId),
      transferredAt: transfer.transferredAt.toISOString(),
      reason: transfer.reason,
    }));
  }

  /** Members with a transfer from or to this town that matches the text. */
  async searchMembers(
    townId: Types.ObjectId,
    text: RegExp,
    limit: number,
  ): Promise<Array<{ id: string; fullName: string; phoneNumber: string }>> {
    const members = await this.transfers
      .aggregate<{
        _id: Types.ObjectId;
        fullName: string;
        phoneNumber: string;
      }>([
        { $match: this.townFilter([townId]) },
        ...WITH_MEMBER,
        { $match: await this.textFilter(text) },
        {
          $group: {
            _id: '$memberId',
            fullName: { $first: '$member.fullName' },
            phoneNumber: { $first: '$member.phoneNumber' },
            latest: { $max: '$transferredAt' },
          },
        },
        { $sort: { latest: -1, _id: 1 } },
        { $limit: limit },
      ])
      .exec();
    return members.map(({ _id, fullName, phoneNumber }) => ({
      id: _id.toString(),
      fullName,
      phoneNumber,
    }));
  }

  private townFilter(
    townIds: Types.ObjectId[] | undefined,
  ): Record<string, unknown> {
    if (!townIds) return {};
    return {
      $or: [{ fromTownId: { $in: townIds } }, { toTownId: { $in: townIds } }],
    };
  }

  /** For use after `WITH_MEMBER`. */
  private async textFilter(text: RegExp): Promise<Record<string, unknown>> {
    const towns = await this.towns
      .find({ $or: [{ name: text }, { code: text }] }, '_id')
      .lean()
      .exec();
    const townIds = towns.map(({ _id }) => _id);
    return {
      $or: [
        { 'member.fullName': text },
        { 'member.phoneNumber': text },
        { transferredBy: text },
        { reason: text },
        { fromTownId: { $in: townIds } },
        { toTownId: { $in: townIds } },
      ],
    };
  }

  /** Aggregations don't convert text IDs, and any text can be asked for. */
  /** The active town once the person may read it; else their own town. */
  private referenceTown(
    requested: string | undefined,
    user: IAuthUser,
  ): Types.ObjectId | undefined {
    if (requested) {
      const townId = this.toObjectId(requested);
      if (!townId || !canAccessTown(user, townId.toString(), 'read')) {
        throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
      }
      return townId;
    }
    return user.role === UserRole.AP
      ? undefined
      : this.toObjectId(String(user.homeTownId ?? ''));
  }

  private toObjectId(id: string | undefined): Types.ObjectId | undefined {
    return id && Types.ObjectId.isValid(id)
      ? new Types.ObjectId(id)
      : undefined;
  }

  private toTownTransfer(transfer: StoredTransfer): ITownTransfer {
    return {
      fromTownId: transfer.fromTownId.toString(),
      toTownId: transfer.toTownId.toString(),
      transferredAt: transfer.transferredAt.toISOString(),
      transferredBy: transfer.transferredBy,
      reason: transfer.reason,
    };
  }
}
