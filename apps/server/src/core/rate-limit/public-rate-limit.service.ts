import { createHash } from 'node:crypto';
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

  /**
   * Counts one more request and says whether it is still within `limit` per
   * window (a minute unless told). `subject` (an IP address, an email) is
   * only stored as a hash.
   */
  async consume(
    scope: string,
    subject: string,
    limit: number,
    windowMs = WINDOW_MS,
  ): Promise<boolean> {
    const key = `${scope}:${createHash('sha256').update(subject).digest('hex')}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + windowMs);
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
