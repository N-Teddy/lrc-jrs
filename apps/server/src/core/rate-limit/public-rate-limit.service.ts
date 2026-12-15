import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, UpdateWithAggregationPipeline } from 'mongoose';
import { PublicRateLimitRecord } from '../../database/schemas/public-rate-limit.schema';

const WINDOW_MS = 60_000;

@Injectable()
export class PublicRateLimitService implements OnModuleInit {
  constructor(
    @InjectModel(PublicRateLimitRecord.name)
    private readonly bucketModel: Model<PublicRateLimitRecord>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.bucketModel.createIndexes();
  }

  async consume(key: string, limit: number): Promise<boolean> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + WINDOW_MS);
    const expired = {
      $or: [
        { $eq: [{ $type: '$expiresAt' }, 'missing'] },
        { $lte: ['$expiresAt', now] },
      ],
    };
    const update: UpdateWithAggregationPipeline = [
      {
        $set: {
          count: {
            $cond: [expired, 1, { $add: ['$count', 1] }],
          },
          expiresAt: {
            $cond: [expired, expiresAt, '$expiresAt'],
          },
        },
      },
    ];

    const bucket = await this.bucketModel
      .findOneAndUpdate({ _id: key }, update, {
        upsert: true,
        new: true,
        lean: true,
        // Mongoose 9 rejects pipeline updates unless this is set.
        updatePipeline: true,
      })
      .exec();

    return Boolean(bucket && bucket.count <= limit);
  }
}
