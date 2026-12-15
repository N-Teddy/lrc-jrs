import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import {
  UserCredential,
  type UserCredentialDocument,
} from '../../database/schemas';

/** The only place that reads or writes passwords. */
@Injectable()
export class CredentialService {
  constructor(
    @InjectModel(UserCredential.name)
    private readonly credentials: Model<UserCredentialDocument>,
  ) {}

  find(
    userId: Types.ObjectId,
  ): Promise<Pick<UserCredential, 'passwordHash' | 'expiresAt'> | null> {
    return this.credentials
      .findOne({ userId }, 'passwordHash expiresAt')
      .lean()
      .exec();
  }

  /** Replaces the password. Pass `expiresAt` only for a temporary one. */
  async save(
    userId: Types.ObjectId,
    passwordHash: string,
    expiresAt?: Date,
  ): Promise<void> {
    await this.credentials
      .updateOne(
        { userId },
        expiresAt
          ? { $set: { passwordHash, expiresAt } }
          : { $set: { passwordHash }, $unset: { expiresAt: 1 } },
        { upsert: true },
      )
      .exec();
  }

  async remove(userId: Types.ObjectId): Promise<void> {
    await this.credentials.deleteOne({ userId }).exec();
  }
}
