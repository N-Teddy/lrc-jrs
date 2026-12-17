import { randomBytes } from 'node:crypto';
import {
  ActivityType,
  ErrorCode,
  type IAuthUser,
  type IReservation,
  type IReservationEligibilitySettings,
  type IReservationPublicInfo,
  UserRole,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import {
  assertTownAccess,
  canAccessTown,
} from '../../../core/access/town-access.policy';
import {
  BadRequestAppException,
  ConflictAppException,
  ForbiddenAppException,
  NotFoundAppException,
} from '../../../core/exceptions/app.exception';
import { normalizeName } from '../../../core/utils/normalize-name.util';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import { refId } from '../../../core/utils/ref-id.util';
import { toTownSummary } from '../../../core/utils/town-summary.util';
import {
  Activity,
  type ActivityDocument,
  ActivityReservationLink,
  type ActivityReservationLinkDocument,
  Reservation,
  type ReservationDocument,
  ReservationSettings,
  type ReservationSettingsDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { NOT_REVOKED_FILTER } from '../../../shared/account-access.util';
import { TownLookup } from '../../../shared/town-lookup.service';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import type {
  CreateReservationLinkDto,
  ReserveDto,
  StaffReserveDto,
  UpdateReservationSettingsDto,
} from '../dto';
import { ActivityHelper } from '../helpers/activity.helper';
import {
  ATTENDANCE_MEMBER_FIELDS,
  ELIGIBLE_ATTENDEE_FILTER,
  toAttendanceMember,
} from '../helpers/attendance-member.util';
import { ActivityLookup } from './activity-lookup.service';

const MAX_RESERVATIONS_PER_ACTIVITY = 500;

@Injectable()
export class ReservationService {
  constructor(
    @InjectModel(Activity.name)
    private readonly activityModel: Model<ActivityDocument>,
    @InjectModel(Reservation.name)
    private readonly reservationModel: Model<ReservationDocument>,
    @InjectModel(ActivityReservationLink.name)
    private readonly linkModel: Model<ActivityReservationLinkDocument>,
    @InjectModel(ReservationSettings.name)
    private readonly settingsModel: Model<ReservationSettingsDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly towns: TownLookup,
    private readonly activities: ActivityLookup,
    private readonly activityHelper: ActivityHelper,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async getSettings(): Promise<IReservationEligibilitySettings> {
    const settings = await this.settingsModel.findOne().exec();
    return {
      activityTypes: settings?.activityTypes ?? [
        ActivityType.CONFERENCE,
        ActivityType.RECREATIONAL,
      ],
    };
  }

  async updateSettings(dto: UpdateReservationSettingsDto) {
    const settings = await this.settingsModel
      .findOneAndUpdate(
        {},
        { $set: { activityTypes: dto.activityTypes } },
        {
          returnDocument: 'after',
          upsert: true,
          setDefaultsOnInsert: true,
        },
      )
      .exec();
    return { activityTypes: settings.activityTypes };
  }

  async createLink(dto: CreateReservationLinkDto, user: IAuthUser) {
    const activity = await this.activities.require(dto.activityId);
    const eligible = await this.getSettings();
    if (
      !eligible.activityTypes.includes(activity.activityType) ||
      activity.isCancelled ||
      activity.endDate <= new Date()
    )
      throw new BadRequestAppException(ErrorCode.RESERVATION_NOT_ALLOWED);
    if (!dto.townId.trim()) {
      throw new BadRequestAppException(ErrorCode.TOWN_INVALID_ID);
    }
    const town = await this.towns.require(dto.townId);
    const townId = town._id;
    const { townIds } = this.activityHelper.eventTowns(activity);
    if (!townIds.includes(townId.toString()))
      throw new BadRequestAppException(ErrorCode.FORBIDDEN);
    const link = await this.linkModel
      .findOneAndUpdate(
        { activityId: activity._id, townId },
        {
          $set: { isActive: true },
          $setOnInsert: {
            token: randomBytes(24).toString('base64url'),
            activityId: activity._id,
            townId,
            createdBy: new Types.ObjectId(user.id),
          },
        },
        {
          returnDocument: 'after',
          upsert: true,
          setDefaultsOnInsert: true,
        },
      )
      .exec();
    return this.mapLink(link, activity, town.name);
  }

  async getTownLinks(activityId: string, user: IAuthUser) {
    const activity = await this.activities.require(activityId);
    const links = await this.linkModel
      .find({ activityId: activity._id })
      .populate('townId', 'name code')
      .exec();
    return links
      .filter((link) => canAccessTown(user, refId(link.townId), 'write'))
      .map((link) =>
        this.mapLink(link, activity, toTownSummary(link.townId)?.name),
      );
  }

  private mapLink(
    link: ActivityReservationLinkDocument,
    activity: ActivityDocument,
    townName: string | undefined,
  ) {
    return {
      id: link._id.toString(),
      token: link.token,
      activityId: activity._id.toString(),
      townId: refId(link.townId),
      townName,
      expiresAt: activity.endDate.toISOString(),
      isActive: link.isActive,
    };
  }

  async deactivateLink(activityId: string, linkId: string, user: IAuthUser) {
    const activity = await this.activities.require(activityId);
    const link = await this.linkModel
      .findOne({ _id: linkId, activityId: activity._id })
      .exec();
    if (!link) {
      throw new NotFoundAppException(ErrorCode.RESERVATION_LINK_NOT_FOUND, {
        id: linkId,
      });
    }
    assertTownAccess(user, link.townId.toString(), 'write');
    link.isActive = false;
    await link.save();
    return { success: true, id: link._id.toString(), isActive: false };
  }

  async getActivityReservations(activityId: string) {
    const activity = await this.activities.require(activityId);
    return this.listForActivity(activity._id);
  }

  async searchActivityMembers(activityId: string, query: string) {
    const activity = await this.activities.require(activityId);
    const term = query.trim();
    if (term.length < 2) return [];
    const { townIds } = this.activityHelper.eventTowns(activity);
    const members = await this.userModel
      .find({
        homeTownId: { $in: townIds },
        isAnonymized: { $ne: true },
        role: UserRole.MEMBER,
        'account.hasAppAccess': true,
        ...NOT_REVOKED_FILTER,
        fullName: {
          $regex: QueryFilterUtil.escapeRegex(term),
          $options: 'i',
        },
      })
      .select('fullName avatarUrl homeTownId')
      .limit(10)
      .populate('homeTownId', 'name')
      .lean()
      .exec();
    return members.map((member) => ({
      id: String(member._id),
      fullName: member.fullName,
      avatarUrl: member.avatarUrl,
      townName: toTownSummary(member.homeTownId)?.name,
    }));
  }

  async getPublicInfo(token: string): Promise<IReservationPublicInfo> {
    const link = await this.linkModel.findOne({ token }).exec();
    if (!link)
      throw new NotFoundAppException(ErrorCode.RESERVATION_LINK_NOT_FOUND);
    const activity = await this.activities.require(link.activityId);
    await activity.populate('townId', 'name');
    const expired =
      !link.isActive ||
      activity.endDate <= new Date() ||
      activity.isCancelled ||
      !this.takesPart(activity, link.townId);
    return {
      token,
      title: activity.title,
      activityId: activity._id.toString(),
      activityTitle: activity.title,
      activityType: activity.activityType,
      startDate: activity.startDate.toISOString(),
      endDate: activity.endDate.toISOString(),
      townName: toTownSummary(activity.townId)?.name ?? '',
      expiresAt: activity.endDate.toISOString(),
      isExpired: expired,
      isActive: link.isActive,
      reservations: [],
    };
  }

  /** Adds a person to the activity through a town's public link. */
  async reserve(token: string, dto: ReserveDto) {
    const link = await this.linkModel.findOne({ token }).exec();
    const { activityId, townId } = await this.requireUsableLink(link);
    return this.addReservation(activityId, {
      fullName: this.requireName(dto.fullName),
      townId,
    });
  }

  /**
   * Adds a person from the desktop app, through the link of `dto.townId`. A
   * member must belong to one of the activity's towns and then counts as that
   * member, not as a guest with the same name.
   */
  async reserveFromApp(activityId: string, dto: StaffReserveDto) {
    const activity = await this.activities.require(activityId);
    const town = await this.towns.require(dto.townId);
    const link = await this.linkModel
      .findOne({ activityId: activity._id, townId: town._id })
      .exec();
    const usable = await this.requireUsableLink(link);
    if (!dto.memberId) {
      return this.addReservation(usable.activityId, {
        fullName: this.requireName(dto.fullName),
        townId: usable.townId,
      });
    }
    const member = await this.userModel
      .findOne({ _id: dto.memberId, ...ELIGIBLE_ATTENDEE_FILTER })
      .select('fullName homeTownId')
      .lean()
      .exec();
    if (!member || !this.takesPart(activity, member.homeTownId)) {
      throw new BadRequestAppException(
        ErrorCode.RESERVATION_MEMBER_NOT_ELIGIBLE,
      );
    }
    return this.addReservation(usable.activityId, {
      fullName: member.fullName,
      townId: member.homeTownId,
      memberId: member._id,
    });
  }

  /** Removes a reservation made by mistake, or by someone with the same name. */
  async removeReservation(
    activityId: string,
    reservationId: string,
    user: IAuthUser,
  ) {
    const activity = await this.activities.require(activityId);
    const reservation = Types.ObjectId.isValid(reservationId)
      ? await this.reservationModel
          .findOne({ _id: reservationId, activityId: activity._id })
          .exec()
      : null;
    if (!reservation) {
      throw new NotFoundAppException(ErrorCode.RESERVATION_NOT_FOUND, {
        id: reservationId,
      });
    }
    const { hostTownId } = this.activityHelper.eventTowns(activity);
    const managedTowns = [hostTownId, refId(reservation.townId)];
    if (!managedTowns.some((town) => canAccessTown(user, town, 'write'))) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }
    await reservation.deleteOne();
    return { success: true, id: reservation._id.toString() };
  }

  private requireName(fullName: string | undefined): string {
    const name = fullName?.trim();
    if (!name || name.length > 100)
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    return name;
  }

  /**
   * Saves one reservation. The same person reserves once: a second time is
   * refused with the existing reservation, so the caller can remove it or use
   * another name.
   */
  private async addReservation(
    activityId: Types.ObjectId,
    person: {
      fullName: string;
      townId?: Types.ObjectId;
      memberId?: Types.ObjectId;
    },
  ) {
    const normalizedName = normalizeName(person.fullName);
    const saved = await this.unitOfWork.run(async () => {
      // Every reservation changes the activity first. Two at the same moment
      // therefore wait for each other, and can't both take the last place.
      await this.activityModel
        .updateOne(
          { _id: activityId },
          { $inc: { reservationVersion: 1 } },
          { timestamps: false },
        )
        .exec();
      const existing = await this.reservationModel
        .findOne({
          activityId,
          $or: [
            { normalizedName },
            ...(person.memberId ? [{ memberId: person.memberId }] : []),
          ],
        })
        .select('_id fullName')
        .lean()
        .exec();
      if (existing) {
        throw new ConflictAppException(ErrorCode.RESERVATION_ALREADY_EXISTS, {
          reservationId: existing._id.toString(),
          fullName: existing.fullName,
        });
      }
      const reserved = await this.reservationModel
        .countDocuments({ activityId })
        .exec();
      if (reserved >= MAX_RESERVATIONS_PER_ACTIVITY)
        throw new BadRequestAppException(ErrorCode.RESERVATION_LIMIT_REACHED);
      return new this.reservationModel({
        ...person,
        activityId,
        normalizedName,
        reservedAt: new Date(),
      }).save();
    });
    return {
      success: true,
      id: saved._id.toString(),
      fullName: person.fullName,
      memberId: person.memberId?.toString(),
      reservations: [],
    };
  }

  /** Everyone who reserved, first come first. */
  async listForActivity(activityId: Types.ObjectId): Promise<IReservation[]> {
    const reservations = await this.reservationModel
      .find({ activityId })
      .sort({ reservedAt: 1, _id: 1 })
      .populate('memberId', ATTENDANCE_MEMBER_FIELDS)
      .populate('townId', 'name')
      .lean()
      .exec();
    return reservations.map((reservation) => {
      const member = toAttendanceMember(reservation.memberId);
      return {
        id: String(reservation._id),
        memberId: member?.id,
        fullName: reservation.fullName,
        avatarUrl: member?.avatarUrl,
        townName: toTownSummary(reservation.townId)?.name,
        reservedAt: reservation.reservedAt.toISOString(),
        member,
      };
    });
  }

  private async requireUsableLink(
    link: ActivityReservationLinkDocument | null,
  ) {
    if (!link?.isActive)
      throw new NotFoundAppException(ErrorCode.RESERVATION_LINK_EXPIRED);
    const activity = await this.activities.require(link.activityId);
    if (activity.endDate <= new Date() || activity.isCancelled)
      throw new BadRequestAppException(ErrorCode.RESERVATION_ACTIVITY_ENDED);
    // The town was taken out of the activity after the link was shared.
    if (!this.takesPart(activity, link.townId))
      throw new NotFoundAppException(ErrorCode.RESERVATION_LINK_EXPIRED);
    return link;
  }

  /** Whether a town is the host, the venue or an included town. */
  private takesPart(activity: ActivityDocument, townId: unknown): boolean {
    return this.activityHelper
      .eventTowns(activity)
      .townIds.includes(refId(townId));
  }

  /** Links of towns no longer in the activity stop working. */
  async deactivateLinksOfRemovedTowns(
    activityId: Types.ObjectId,
    townIds: readonly string[],
  ): Promise<void> {
    if (!townIds.length) return;
    await this.linkModel
      .updateMany(
        {
          activityId,
          townId: { $in: townIds.map((id) => new Types.ObjectId(id)) },
          isActive: true,
        },
        { $set: { isActive: false } },
      )
      .exec();
  }
}
