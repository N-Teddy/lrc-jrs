import { ErrorCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import { User, type UserDocument } from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';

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
    private readonly verify: VerificationService,
  ) {}

  /** The member, or an error when the ID is malformed or unknown. */
  require(id: string | Types.ObjectId): Promise<UserDocument> {
    return this.verify.requireById(this.userModel, id, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
      invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
    });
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
    await this.verify.assertUnique(
      this.userModel,
      { $or: taken, ...(exceptId ? { _id: { $ne: exceptId } } : {}) },
      ErrorCode.MEMBER_ALREADY_EXISTS,
    );
  }
}
