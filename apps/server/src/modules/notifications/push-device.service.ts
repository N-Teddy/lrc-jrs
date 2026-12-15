import {
  ErrorCode,
  type OperationResult,
  operationResult,
  type RegisterPushTokenDto,
  SuccessCode,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { BadRequestAppException } from '../../core/exceptions/app.exception';
import { PushDevice, type PushDeviceDocument } from '../../database/schemas';
import { isExpoPushToken } from './channels/push/expo-push-token.util';

/** The only place that reads or writes push devices. */
@Injectable()
export class PushDeviceService {
  constructor(
    @InjectModel(PushDevice.name)
    private readonly devices: Model<PushDeviceDocument>,
  ) {}

  /** A device belongs to whoever signed in on it last. */
  async register(
    userId: string,
    dto: RegisterPushTokenDto,
  ): Promise<OperationResult<{ success: boolean }>> {
    if (!isExpoPushToken(dto.token)) {
      throw new BadRequestAppException(ErrorCode.PUSH_TOKEN_INVALID, {
        token: dto.token,
      });
    }
    await this.devices
      .updateOne(
        { token: dto.token },
        {
          $set: {
            userId: new Types.ObjectId(userId),
            platform: dto.platform,
            deviceName: dto.deviceName,
          },
        },
        { upsert: true },
      )
      .exec();
    return operationResult(
      { success: true },
      SuccessCode.PUSH_TOKEN_REGISTERED,
    );
  }

  /** Stops notifications on one device, for example on sign-out. */
  async remove(
    userId: string,
    token: string,
  ): Promise<OperationResult<{ success: boolean }>> {
    await this.devices
      .deleteOne({ userId: new Types.ObjectId(userId), token })
      .exec();
    return operationResult({ success: true }, SuccessCode.PUSH_TOKEN_REMOVED);
  }

  async removeAll(userId: Types.ObjectId): Promise<void> {
    await this.devices.deleteMany({ userId }).exec();
  }

  /** Forgets devices that Expo reports as no longer registered. */
  async prune(tokens: string[]): Promise<void> {
    await this.devices.deleteMany({ token: { $in: tokens } }).exec();
  }

  async tokensByUser(
    userIds: Types.ObjectId[],
  ): Promise<Map<string, string[]>> {
    const devices = await this.devices
      .find({ userId: { $in: userIds } }, 'userId token')
      .lean()
      .exec();
    const tokens = new Map<string, string[]>();
    for (const { userId, token } of devices) {
      const key = userId.toString();
      tokens.set(key, [...(tokens.get(key) ?? []), token]);
    }
    return tokens;
  }
}
