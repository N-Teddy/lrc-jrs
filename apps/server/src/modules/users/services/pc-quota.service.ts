import { randomUUID } from 'node:crypto';
import { ErrorCode, UserRole } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import {
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';

const LOCK_LEASE_MS = 2 * 60 * 1000;

@Injectable()
export class PcQuotaService {
  constructor(
    @InjectModel(Town.name) private readonly towns: Model<TownDocument>,
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
  ) {}

  async withTownLock<T>(
    townId: string | Types.ObjectId,
    action: () => Promise<T>,
  ): Promise<T> {
    const objectId =
      typeof townId === 'string' ? new Types.ObjectId(townId) : townId;
    const lockId = randomUUID();
    const staleAt = new Date(Date.now() - LOCK_LEASE_MS);
    const lock = await this.towns.findOneAndUpdate(
      {
        _id: objectId,
        $or: [
          { pcAppointmentLockId: { $exists: false } },
          { pcAppointmentLockAt: { $lt: staleAt } },
        ],
      },
      {
        $set: { pcAppointmentLockId: lockId, pcAppointmentLockAt: new Date() },
      },
      { new: true },
    );
    if (!lock) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }

    try {
      return await action();
    } finally {
      await this.towns.updateOne(
        { _id: objectId, pcAppointmentLockId: lockId },
        { $unset: { pcAppointmentLockId: 1, pcAppointmentLockAt: 1 } },
      );
    }
  }

  async assertAvailable(townId: string | Types.ObjectId): Promise<void> {
    const objectId =
      typeof townId === 'string' ? new Types.ObjectId(townId) : townId;
    const activePcs = await this.users
      .countDocuments({
        homeTownId: objectId,
        isActivePC: true,
        role: UserRole.PC,
        'account.isAccessRevoked': { $ne: true },
      })
      .exec();
    if (activePcs >= 2) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }
  }
}
