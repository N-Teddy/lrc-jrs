import { ErrorCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import { Activity, type ActivityDocument } from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';

@Injectable()
export class ActivityLookup {
  constructor(
    @InjectModel(Activity.name)
    private readonly activityModel: Model<ActivityDocument>,
    private readonly verify: VerificationService,
  ) {}

  /** The activity, or an error when the ID is malformed, unknown or deleted. */
  require(id: string | Types.ObjectId): Promise<ActivityDocument> {
    return this.verify.requireById(this.activityModel, id, {
      notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
      invalidIdCode: ErrorCode.ACTIVITY_INVALID_ID,
      filter: { isDeleted: false },
    });
  }
}
