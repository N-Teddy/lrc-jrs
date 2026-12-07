import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import { User, type UserDocument } from '../../../database/schemas';

@Injectable()
export class AccountPersistenceService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {}

  async create(data: Partial<User>): Promise<UserDocument> {
    const created = new this.userModel(data);
    return created.save();
  }

  async update(
    id: string | Types.ObjectId,
    data: Partial<User>,
  ): Promise<UserDocument | null> {
    return this.userModel
      .findByIdAndUpdate(id, data, { returnDocument: 'after' })
      .exec();
  }

  async updateLastLogoutAt(
    userId: string | Types.ObjectId,
    lastLogoutAt: Date = new Date(),
  ): Promise<UserDocument | null> {
    return this.userModel
      .findByIdAndUpdate(userId, { lastLogoutAt }, { returnDocument: 'after' })
      .exec();
  }

  async findUsersWithoutAvatars(): Promise<UserDocument[]> {
    return this.userModel
      .find({
        $or: [
          { avatarUrl: { $exists: false } },
          { avatarUrl: null },
          { avatarUrl: '' },
          { avatarUrl: { $regex: '/raw/upload/' } },
        ],
      })
      .exec();
  }

  async deleteAll(): Promise<void> {
    await this.userModel.deleteMany({}).exec();
  }
}
