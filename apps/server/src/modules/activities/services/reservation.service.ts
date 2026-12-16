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
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { NOT_REVOKED_FILTER } from '../../../shared/account-access.util';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { VerificationService } from '../../../shared/verification.service';
import type {
  CreateReservationLinkDto,
  ReserveDto,
  UpdateReservationSettingsDto,
} from '../dto';
import { ActivityHelper } from '../helpers/activity.helper';
import {
  ATTENDANCE_MEMBER_FIELDS,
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
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly verify: VerificationService,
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
    const town = await this.verify.require(
      this.townModel,
      QueryFilterUtil.townIdentifier(dto.townId),
      {
        errorFactory: () =>
          new NotFoundAppException(ErrorCode.TOWN_NOT_FOUND, {
            id: dto.townId,
          }),
      },
    );
    const townId = town._id as Types.ObjectId;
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
    const link = await this.verify.requireById(this.linkModel, linkId, {
      notFoundCode: ErrorCode.RESERVATION_LINK_NOT_FOUND,
      filter: { activityId: activity._id },
    });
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
      !link.isActive || activity.endDate <= new Date() || activity.isCancelled;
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

  /** Adds a person to the activity; a person already on the list stays once. */
  async reserve(token: string, dto: ReserveDto) {
    const { activityId, townId } = await this.requireUsableLink(token);
    const fullName = dto.fullName?.trim();
    if (!fullName || fullName.length > 100)
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    const person = { activityId, normalizedName: normalizeName(fullName) };
    await this.unitOfWork.run(async () => {
      // Every reservation changes the activity first. Two at the same moment
      // therefore wait for each other, and can't both take the last place.
      await this.activityModel
        .updateOne(
          { _id: activityId },
          { $inc: { reservationVersion: 1 } },
          { timestamps: false },
        )
        .exec();
      if (await this.reservationModel.exists(person).exec()) return;
      const reserved = await this.reservationModel
        .countDocuments({ activityId })
        .exec();
      if (reserved >= MAX_RESERVATIONS_PER_ACTIVITY)
        throw new BadRequestAppException(ErrorCode.RESERVATION_LIMIT_REACHED);
      await new this.reservationModel({
        ...person,
        fullName,
        townId,
        reservedAt: new Date(),
      }).save();
    });
    return { success: true, fullName, reservations: [] };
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

  private async requireUsableLink(token: string) {
    const link = await this.linkModel.findOne({ token }).exec();
    if (!link?.isActive)
      throw new NotFoundAppException(ErrorCode.RESERVATION_LINK_EXPIRED);
    const activity = await this.activities.require(link.activityId);
    if (activity.endDate <= new Date() || activity.isCancelled)
      throw new BadRequestAppException(ErrorCode.RESERVATION_ACTIVITY_ENDED);
    return link;
  }
}
