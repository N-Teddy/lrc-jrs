import { ErrorCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import {
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { ACTIVE_PC_FILTER } from '../../../shared/account-access.util';

const MAX_ACTIVE_PCS = 2;

@Injectable()
export class PcQuotaService {
  constructor(
    @InjectModel(Town.name) private readonly towns: Model<TownDocument>,
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
  ) {}

  /**
   * Refuses one more active PC when the town is full. Call it inside a
   * UnitOfWork, before saving the new PC: writing to the town makes two
   * appointments at the same time collide, so the second one counts again.
   */
  async reservePlace(townId: Types.ObjectId): Promise<void> {
    await this.towns
      .updateOne({ _id: townId }, { $inc: { pcAppointments: 1 } })
      .exec();
    const activePcs = await this.users
      .countDocuments({ homeTownId: townId, ...ACTIVE_PC_FILTER })
      .exec();
    if (activePcs >= MAX_ACTIVE_PCS) {
      throw new BadRequestAppException(ErrorCode.PC_QUOTA_REACHED);
    }
  }
}
