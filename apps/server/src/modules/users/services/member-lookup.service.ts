import { ErrorCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import {
  BadRequestAppException,
  ConflictAppException,
  NotFoundAppException,
} from '../../../core/exceptions/app.exception';
import { User, type UserDocument } from '../../../database/schemas';

interface ContactToCheck {
  phone?: string;
  email?: string;
  /** The member being edited, who may already hold this contact. */
  exceptId?: Types.ObjectId;
}

@Injectable()
export class MemberLookup {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  /** The member, or an error when the ID is malformed or unknown. */
  async require(id: string | Types.ObjectId): Promise<UserDocument> {
    const params = { id: id.toString() };
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestAppException(ErrorCode.MEMBER_INVALID_ID, params);
    }
    const member = await this.userModel.findById(id).exec();
    if (!member) {
      throw new NotFoundAppException(ErrorCode.MEMBER_NOT_FOUND, params);
    }
    return member;
  }

  /** Refuses a phone number or email that another member already uses. */
  async assertContactFree({
    phone,
    email,
    exceptId,
  }: ContactToCheck): Promise<void> {
    const taken = [
      ...(phone ? [{ phoneNumber: phone }] : []),
      ...(email ? [{ email }] : []),
    ];
    if (!taken.length) return;
    const holder = await this.userModel
      .exists({ $or: taken, ...(exceptId ? { _id: { $ne: exceptId } } : {}) })
      .exec();
    if (holder) {
      throw new ConflictAppException(ErrorCode.MEMBER_ALREADY_EXISTS);
    }
  }
}
