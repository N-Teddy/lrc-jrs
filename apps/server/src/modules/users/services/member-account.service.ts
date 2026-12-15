import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import {
  AccountStatus,
  User,
  type UserDocument,
} from '../../../database/schemas';
import {
  isAccountRevoked,
  NOT_REVOKED_FILTER,
} from '../../../shared/account-access.util';

@Injectable()
export class MemberAccountService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  /**
   * Records that the person now has a password of their own. This never
   * restores access that a leader revoked. With `onlyIfTemporary` the answer
   * is null when a password was already chosen, or access was revoked since.
   * Call inside the transaction that stores the password.
   */
  async passwordChosen(
    userId: Types.ObjectId,
    { onlyIfTemporary = false } = {},
  ): Promise<UserDocument | null> {
    const user = await this.userModel
      .findOne({
        _id: userId,
        ...(onlyIfTemporary
          ? { isTemporaryPassword: true, ...NOT_REVOKED_FILTER }
          : {}),
      })
      .exec();
    if (!user) return null;
    user.isTemporaryPassword = false;
    if (!isAccountRevoked(user)) user.account.status = AccountStatus.ACTIVE;
    return user.save();
  }
}
