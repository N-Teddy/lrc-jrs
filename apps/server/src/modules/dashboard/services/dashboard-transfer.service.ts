import type { IRecentTransferItem } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import {
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';

@Injectable()
export class DashboardTransferService {
  constructor(
    @InjectModel(User.name)
    private readonly users: Model<UserDocument>,
    @InjectModel(Town.name)
    private readonly towns: Model<TownDocument>,
  ) {}

  async getRecentTransfers(
    townId: Types.ObjectId | null,
  ): Promise<IRecentTransferItem[]> {
    const transferQuery: Record<string, unknown> = {
      'transferHistory.0': { $exists: true },
    };
    if (townId) {
      const townIdString = townId.toString();
      transferQuery.$or = [
        { 'transferHistory.fromTownId': townIdString },
        { 'transferHistory.toTownId': townIdString },
      ];
    }

    const [usersWithTransfers, towns] = await Promise.all([
      this.users
        .find(transferQuery, 'fullName transferHistory')
        .sort({ 'transferHistory.transferredAt': -1 })
        .limit(4)
        .exec(),
      this.towns.find({}, 'name code').exec(),
    ]);
    const townNames = new Map<string, string>();
    for (const town of towns) {
      townNames.set(town._id.toString(), town.name);
      if (town.code) townNames.set(town.code, town.name);
    }

    return usersWithTransfers.flatMap((user) => {
      const transfer = user.transferHistory?.at(-1);
      if (!transfer) return [];
      return [
        {
          id: `${user._id}_${transfer.transferredAt}`,
          memberId: user._id.toString(),
          memberName: user.fullName,
          fromTownName:
            townNames.get(transfer.fromTownId) || transfer.fromTownId,
          toTownName: townNames.get(transfer.toTownId) || transfer.toTownId,
          transferredAt: transfer.transferredAt,
          reason: transfer.reason,
        },
      ];
    });
  }
}
