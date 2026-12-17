import { ErrorCode, type IAuthUser } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import {
  Activity,
  type ActivityDocument,
  RegistrationLink,
  type RegistrationLinkDocument,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../database/schemas';
import {
  BadRequestAppException,
  NotFoundAppException,
} from '../exceptions/app.exception';
import { QueryFilterUtil } from '../utils/query-filter.util';
import type { TownResource } from './access-policy.types';
import { canAccessTown } from './town-access.policy';

@Injectable()
export class ResourceTownResolverService {
  constructor(
    @InjectModel(Town.name) private readonly towns: Model<TownDocument>,
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    @InjectModel(Activity.name)
    private readonly activities: Model<ActivityDocument>,
    @InjectModel(RegistrationLink.name)
    private readonly links: Model<RegistrationLinkDocument>,
  ) {}

  async canonicalizeTown(identifier: unknown): Promise<string> {
    const town = await this.towns
      .findOne(QueryFilterUtil.townIdentifier(identifier))
      .select('_id')
      .lean()
      .exec();
    if (!town) throw new NotFoundAppException(ErrorCode.TOWN_NOT_FOUND);
    return town._id.toString();
  }

  /**
   * The town that decides access to a resource. An activity is managed by its
   * host town, but may be read from any town taking part in it: for a read,
   * pass the reader and the first of those towns they may read is returned.
   */
  async resolve(
    resource: TownResource,
    id: string,
    reader?: IAuthUser,
  ): Promise<string> {
    if (resource === 'member') {
      this.assertObjectId(id, ErrorCode.MEMBER_INVALID_ID);
      const member = await this.users
        .findById(id)
        .select('homeTownId')
        .lean()
        .exec();
      if (!member) throw new NotFoundAppException(ErrorCode.MEMBER_NOT_FOUND);
      return member.homeTownId.toString();
    }
    if (resource === 'activity') {
      this.assertObjectId(id, ErrorCode.ACTIVITY_INVALID_ID);
      const activity = await this.activities
        .findById(id)
        .select('hostTownId townId includedTownIds')
        .lean()
        .exec();
      if (!activity) {
        throw new NotFoundAppException(ErrorCode.ACTIVITY_NOT_FOUND);
      }
      const hostTownId = (activity.hostTownId ?? activity.townId).toString();
      if (!reader) return hostTownId;
      const towns = [
        hostTownId,
        activity.townId?.toString(),
        ...(activity.includedTownIds ?? []).map(String),
      ];
      return (
        towns.find(
          (townId) => townId && canAccessTown(reader, townId, 'read'),
        ) ?? hostTownId
      );
    }
    this.assertObjectId(id, ErrorCode.INTAKE_LINK_INVALID_ID);
    const link = await this.links
      .findById(id)
      .select('homeTownId')
      .lean()
      .exec();
    if (!link) {
      throw new NotFoundAppException(ErrorCode.INTAKE_LINK_NOT_FOUND);
    }
    return link.homeTownId.toString();
  }

  private assertObjectId(id: string, code: ErrorCode): void {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestAppException(code, { id });
    }
  }
}
