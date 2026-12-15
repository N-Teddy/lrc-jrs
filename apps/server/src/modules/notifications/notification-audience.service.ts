import { type NotificationTarget, UserRole } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, type QueryFilter, Types } from 'mongoose';
import { QueryFilterUtil } from '../../core/utils/query-filter.util';
import {
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../database/schemas';
import { NOT_REVOKED_FILTER } from '../../shared/account-access.util';

@Injectable()
export class NotificationAudienceResolver {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
  ) {}

  /** Recipients must have active, non-revoked app access. */
  baseAccessFilter(): QueryFilter<UserDocument> {
    return {
      'account.hasAppAccess': true,
      ...NOT_REVOKED_FILTER,
    };
  }

  toObjectIds(ids: string[]): Types.ObjectId[] {
    return ids
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));
  }

  /**
   * Builds the Mongo filter for a target on top of the base access filter:
   * the people named in `userIds`, plus everyone matching the roles and towns,
   * minus `excludeUserIds`. APs are always included when filtering by town
   * since they oversee all hubs.
   */
  async buildTargetFilter(
    target: NotificationTarget,
  ): Promise<QueryFilter<UserDocument>> {
    const conditions: QueryFilter<UserDocument>[] = [this.baseAccessFilter()];
    const groupFilter = await this.buildGroupFilter(target);

    if (target.userIds?.length) {
      const named = { _id: { $in: this.toObjectIds(target.userIds) } };
      conditions.push(groupFilter ? { $or: [named, groupFilter] } : named);
    } else if (groupFilter) {
      conditions.push(groupFilter);
    }
    if (target.excludeUserIds?.length) {
      conditions.push({
        _id: { $nin: this.toObjectIds(target.excludeUserIds) },
      });
    }

    return { $and: conditions };
  }

  /** Role and town part of a target, or null when it names neither. */
  private async buildGroupFilter(
    target: NotificationTarget,
  ): Promise<QueryFilter<UserDocument> | null> {
    const query: QueryFilter<UserDocument> = {};

    if (target.roles?.length) {
      query.role = { $in: target.roles };
    }

    // An unknown town matches nobody. It must never widen to every town.
    if (target.townId !== undefined || target.townIds !== undefined) {
      const townObjectIds = await this.resolveTownObjectIds(target);
      if (target.roles?.includes(UserRole.AP)) {
        query.$or = [
          { homeTownId: { $in: townObjectIds } },
          { role: UserRole.AP },
        ];
      } else {
        query.homeTownId = { $in: townObjectIds };
      }
    }

    return Object.keys(query).length ? query : null;
  }

  async findByTarget(target: NotificationTarget): Promise<UserDocument[]> {
    const query = await this.buildTargetFilter(target);
    return this.userModel.find(query).exec();
  }

  private async resolveTownObjectIds(
    target: NotificationTarget,
  ): Promise<Types.ObjectId[]> {
    const rawIds = [
      ...(target.townId ? [target.townId] : []),
      ...(target.townIds ?? []),
    ];

    const result: Types.ObjectId[] = [];
    for (const raw of rawIds) {
      const tid = String(raw).trim();
      if (Types.ObjectId.isValid(tid) && tid.length === 24) {
        result.push(new Types.ObjectId(tid));
      } else {
        // Resolve by town code (e.g. "DLA")
        const found = await this.townModel.findOne(
          QueryFilterUtil.townIdentifier(tid),
        );
        if (found) result.push(found._id as Types.ObjectId);
      }
    }
    return result;
  }
}
