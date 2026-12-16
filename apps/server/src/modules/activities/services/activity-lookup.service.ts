import { ErrorCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import {
  BadRequestAppException,
  NotFoundAppException,
} from '../../../core/exceptions/app.exception';
import { Activity, type ActivityDocument } from '../../../database/schemas';

@Injectable()
export class ActivityLookup {
  constructor(
    @InjectModel(Activity.name)
    private readonly activityModel: Model<ActivityDocument>,
  ) {}

  /** The activity, or an error when the ID is malformed, unknown or deleted. */
  async require(id: string | Types.ObjectId): Promise<ActivityDocument> {
    const params = { id: id.toString() };
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_INVALID_ID, params);
    }
    const activity = await this.activityModel
      .findOne({ _id: id, isDeleted: false })
      .exec();
    if (!activity) {
      throw new NotFoundAppException(ErrorCode.ACTIVITY_NOT_FOUND, params);
    }
    return activity;
  }
}
