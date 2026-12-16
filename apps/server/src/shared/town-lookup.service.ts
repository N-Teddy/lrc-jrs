import { ErrorCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { NotFoundAppException } from '../core/exceptions/app.exception';
import { QueryFilterUtil } from '../core/utils/query-filter.util';
import { Town, type TownDocument } from '../database/schemas';

@Injectable()
export class TownLookup {
  constructor(
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
  ) {}

  /** The town with this ID or code ("DLA"), or null. */
  find(identifier: unknown): Promise<TownDocument | null> {
    return this.townModel
      .findOne(QueryFilterUtil.townIdentifier(identifier))
      .exec();
  }

  /** The same, or an error when there is no such town. */
  async require(
    identifier: unknown,
    error: () => Error = () =>
      new NotFoundAppException(ErrorCode.TOWN_NOT_FOUND, {
        id: String(identifier),
      }),
  ): Promise<TownDocument> {
    const town = await this.find(identifier);
    if (!town) throw error();
    return town;
  }
}
