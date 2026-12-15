import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import {
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../database/schemas';
import { ACTIVE_PC_FILTER } from '../../shared/account-access.util';

@Injectable()
export class TownsService {
  constructor(
    @InjectModel(Town.name)
    private readonly townModel: Model<TownDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {}

  async findAll() {
    const [towns, pcCounts] = await Promise.all([
      this.townModel.find().sort({ name: 1 }).exec(),
      this.userModel
        .aggregate<{ _id: Types.ObjectId; count: number }>([
          { $match: ACTIVE_PC_FILTER },
          { $group: { _id: '$homeTownId', count: { $sum: 1 } } },
        ])
        .exec(),
    ]);
    const pcCountByTown = new Map(
      pcCounts.map(({ _id, count }) => [String(_id), count]),
    );
    return towns.map((t) => ({
      id: t._id.toString(),
      name: t.name,
      code: t.code,
      activePcCount: pcCountByTown.get(t._id.toString()) ?? 0,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    }));
  }
}
