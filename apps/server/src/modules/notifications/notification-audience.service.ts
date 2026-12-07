import { type NotificationTarget, UserRole } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, type QueryFilter, Types } from 'mongoose';
import {
  AccountStatus,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../database/schemas';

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
      'account.isAccessRevoked': { $ne: true },
      'account.status': { $ne: AccountStatus.REVOKED },
    };
  }

  toObjectIds(ids: string[]): Types.ObjectId[] {
    return ids
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));
  }

  /**
   * Builds the Mongo filter for role/town targeting on top of the base
   * access filter. APs are always included when filtering by town since
   * they oversee all hubs.
   */
  async buildTargetFilter(
    target: NotificationTarget,
  ): Promise<QueryFilter<UserDocument>> {
    const query = this.baseAccessFilter();

    if (target.roles?.length) {
      query.role = { $in: target.roles };
    }

    const townObjectIds = await this.resolveTownObjectIds(target);
    if (townObjectIds.length > 0) {
      if (target.roles?.includes(UserRole.AP)) {
        query.$or = [
          { homeTownId: { $in: townObjectIds } },
          { role: UserRole.AP },
        ];
      } else {
        query.homeTownId = { $in: townObjectIds };
      }
    }

    return query;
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
        const found = await this.townModel.findOne({
          code: new RegExp(`^${tid}$`, 'i'),
        });
        if (found) result.push(found._id as Types.ObjectId);
      }
    }
    return result;
  }
}
