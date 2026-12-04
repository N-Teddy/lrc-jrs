import { ErrorCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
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
import { NotFoundAppException } from '../exceptions/app.exception';
import { QueryFilterUtil } from '../utils/query-filter.util';
import type { TownResource } from './access-policy.types';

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

  async resolve(resource: TownResource, id: string): Promise<string> {
    if (resource === 'member') {
      const member = await this.users
        .findById(id)
        .select('homeTownId')
        .lean()
        .exec();
      if (!member) throw new NotFoundAppException(ErrorCode.MEMBER_NOT_FOUND);
      return member.homeTownId.toString();
    }
    if (resource === 'activity') {
      const activity = await this.activities
        .findById(id)
        .select('hostTownId townId')
        .lean()
        .exec();
      if (!activity) {
        throw new NotFoundAppException(ErrorCode.ACTIVITY_NOT_FOUND);
      }
      return (activity.hostTownId ?? activity.townId).toString();
    }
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
}
