import { randomBytes } from 'node:crypto';
import {
  ActivityStatus,
  ActivityType,
  ErrorCode,
  type IAttendanceMemberSummary,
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
  BadRequestAppException,
  NotFoundAppException,
} from '../../../core/exceptions/app.exception';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import {
  Activity,
  type ActivityDocument,
  ActivityReservation,
  type ActivityReservationDocument,
  ActivityReservationLink,
  type ActivityReservationLinkDocument,
  ReservationSettings,
  type ReservationSettingsDocument,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';
import type {
  CreateReservationLinkDto,
  UpdateReservationSettingsDto,
} from '../dto';

type ReservationMemberRecord = {
  _id: Types.ObjectId;
  fullName: string;
  phoneNumber?: string;
  email?: string;
  role: UserRole;
  avatarUrl?: string;
  homeTownId?: Types.ObjectId | { _id?: Types.ObjectId; name?: string };
};
type PopulatedReservationEntry = {
  _id?: Types.ObjectId;
  memberId?: ReservationMemberRecord | Types.ObjectId;
  townId?: Types.ObjectId | { name?: string };
  fullName: string;
  normalizedName?: string;
  reservedAt?: Date;
};
type ReservationMemberSearchRecord = Pick<User, 'fullName' | 'avatarUrl'> & {
  _id: Types.ObjectId;
  homeTownId?: { name?: string };
};

@Injectable()
export class ReservationService {
  private readonly maxReservationsPerActivity = 500;
  constructor(
    @InjectModel(Activity.name)
    private readonly activityModel: Model<ActivityDocument>,
    @InjectModel(ActivityReservation.name)
    private readonly reservationModel: Model<ActivityReservationDocument>,
    @InjectModel(ActivityReservationLink.name)
    private readonly linkModel: Model<ActivityReservationLinkDocument>,
    @InjectModel(ReservationSettings.name)
    private readonly settingsModel: Model<ReservationSettingsDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly verify: VerificationService,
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
    const activity = await this.verify.requireById(
      this.activityModel,
      dto.activityId,
      {
        notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
        invalidIdCode: ErrorCode.ACTIVITY_INVALID_ID,
        filter: { isDeleted: false },
      },
    );
    const eligible = await this.getSettings();
    if (
      !eligible.activityTypes.includes(activity.activityType) ||
      activity.status === ActivityStatus.CANCELLED ||
      activity.endDate <= new Date()
    )
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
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
    const allowedTownIds = [
      activity.hostTownId,
      activity.townId,
      ...(activity.includedTownIds ?? []),
    ].map(String);
    if (!allowedTownIds.includes(String(townId)))
      throw new BadRequestAppException(ErrorCode.FORBIDDEN);
    const link = await this.linkModel
      .findOneAndUpdate(
        { activityId: activity._id, townId },
        {
          $set: { expiresAt: activity.endDate, isActive: true },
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
    return {
      id: link._id.toString(),
      token: link.token,
      activityId: activity._id.toString(),
      townId: town._id.toString(),
      townName: town.name,
      expiresAt: activity.endDate.toISOString(),
      isActive: link.isActive,
    };
  }

  async getTownLinks(activityId: string, user: IAuthUser) {
    const activity = await this.verify.requireById(
      this.activityModel,
      activityId,
      {
        notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
        invalidIdCode: ErrorCode.ACTIVITY_INVALID_ID,
        filter: { isDeleted: false },
      },
    );
    const links = await this.linkModel
      .find({ activityId: activity._id })
      .populate('townId', 'name code')
      .exec();
    return links
      .filter(
        (link) =>
          user.role === UserRole.AP ||
          String((link.townId as { _id?: Types.ObjectId })?._id) ===
            String(user.homeTownId),
      )
      .map((link) => {
        const town = link.townId as
          | { _id?: Types.ObjectId; name?: string }
          | undefined;
        return {
          id: link._id.toString(),
          token: link.token,
          activityId,
          townId: town?._id?.toString(),
          townName: town?.name,
          expiresAt: activity.endDate.toISOString(),
          isActive: link.isActive,
        };
      });
  }

  async getPublicInfo(token: string): Promise<IReservationPublicInfo> {
    const link = await this.linkModel.findOne({ token }).exec();
    if (!link)
      throw new NotFoundAppException(ErrorCode.RESERVATION_LINK_NOT_FOUND);
    const activity = await this.verify.requireById(
      this.activityModel,
      link.activityId,
      {
        notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
        filter: { isDeleted: false },
      },
    );
    await activity.populate('townId', 'name');
    const expired =
      !link.isActive ||
      link.expiresAt <= new Date() ||
      activity.endDate <= new Date() ||
      activity.status === ActivityStatus.CANCELLED;
    return {
      token,
      title: activity.title,
      activityId: activity._id.toString(),
      activityTitle: activity.title,
      activityType: activity.activityType,
      startDate: activity.startDate.toISOString(),
      endDate: activity.endDate.toISOString(),
      townName: (activity.townId as unknown as { name?: string })?.name ?? '',
      expiresAt: activity.endDate.toISOString(),
      isExpired: expired,
      isActive: link.isActive,
      reservations: expired ? [] : await this.publicRoster(activity._id),
    };
  }

  async searchMembers(token: string, query: string) {
    const { link, activity } = await this.requireUsableLink(token);
    const term = query.trim();
    if (term.length < 2) return [];
    const members = (await this.userModel
      .find({
        homeTownId: { $in: this.participatingTownIds(link, activity) },
        isAnonymized: { $ne: true },
        role: UserRole.MEMBER,
        'account.isAccessRevoked': { $ne: true },
        fullName: {
          $regex: term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
          $options: 'i',
        },
      })
      .select('fullName avatarUrl homeTownId')
      .limit(10)
      .populate('homeTownId', 'name')
      .lean()
      .exec()) as unknown as ReservationMemberSearchRecord[];
    return members.map((member) => ({
      id: String(member._id),
      fullName: member.fullName,
      avatarUrl: member.avatarUrl,
      townName: member.homeTownId?.name,
    }));
  }

  async reserve(
    token: string,
    input: { memberId?: string; fullName?: string },
  ) {
    const { link, activity } = await this.requireUsableLink(token);
    const fullName = input.fullName?.trim();
    if (input.memberId && !Types.ObjectId.isValid(input.memberId))
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    if (!input.memberId && !fullName)
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    let member: UserDocument | null = null;
    if (input.memberId) {
      member = await this.verify.requireById(this.userModel, input.memberId, {
        notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
        invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
        filter: {
          role: UserRole.MEMBER,
          'account.isAccessRevoked': { $ne: true },
        },
      });
      const memberTownId = member.homeTownId?.toString();
      if (
        memberTownId &&
        !this.participatingTownIds(link, activity).some(
          (id) => id.toString() === memberTownId,
        )
      ) {
        throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
      }
    }
    const name = member?.fullName ?? fullName;
    if (!name) throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    const normalized = name
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
    let reservationDoc = await this.reservationModel
      .findOne({ activityId: link.activityId })
      .exec();
    if (!reservationDoc) {
      try {
        reservationDoc = await this.reservationModel.create({
          activityId: link.activityId,
          reservations: [],
        });
      } catch (error) {
        if (
          !(
            error &&
            typeof error === 'object' &&
            'code' in error &&
            error.code === 11000
          )
        )
          throw error;
        reservationDoc = await this.reservationModel
          .findOne({ activityId: link.activityId })
          .exec();
      }
    }
    const existing = reservationDoc?.reservations.find(
      (entry) =>
        entry.normalizedName === normalized ||
        (member && entry.memberId?.toString() === member._id.toString()),
    );
    if (!reservationDoc)
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    if (!existing && reservationDoc) {
      if (reservationDoc.reservations.length >= this.maxReservationsPerActivity)
        throw new BadRequestAppException(ErrorCode.RESERVATION_LIMIT_REACHED);
      const updateResult = await this.reservationModel
        .updateOne(
          {
            activityId: link.activityId,
            'reservations.499': { $exists: false },
            reservations: {
              $not: {
                $elemMatch: member
                  ? {
                      $or: [
                        { memberId: member._id },
                        { normalizedName: normalized },
                      ],
                    }
                  : { normalizedName: normalized },
              },
            },
          },
          {
            $push: {
              reservations: {
                ...(member ? { memberId: member._id } : {}),
                fullName: name,
                normalizedName: normalized,
                townId: member?.homeTownId ?? link.townId,
                reservedAt: new Date(),
              },
            },
          },
        )
        .exec();
      if (updateResult.matchedCount === 0) {
        const latest = await this.reservationModel
          .findOne({ activityId: link.activityId })
          .select('reservations')
          .lean()
          .exec();
        const isDuplicate = latest?.reservations.some(
          (entry) =>
            entry.normalizedName === normalized ||
            (member && entry.memberId?.toString() === member._id.toString()),
        );
        if (
          !isDuplicate &&
          (latest?.reservations.length ?? 0) >= this.maxReservationsPerActivity
        )
          throw new BadRequestAppException(ErrorCode.RESERVATION_LIMIT_REACHED);
      }
    }
    return {
      success: true,
      fullName: name,
      reservations: await this.publicRoster(link.activityId),
    };
  }

  async getAttendanceReservations(
    activityId: string,
  ): Promise<Array<IReservation & { member?: IAttendanceMemberSummary }>> {
    if (!Types.ObjectId.isValid(activityId)) return [];
    const doc = (await this.reservationModel
      .findOne({ activityId: new Types.ObjectId(activityId) })
      .populate({
        path: 'reservations.memberId',
        select: 'fullName phoneNumber email role homeTownId avatarUrl',
        populate: { path: 'homeTownId', select: 'name' },
      })
      .populate({ path: 'reservations.townId', select: 'name' })
      .lean()
      .exec()) as unknown as {
      reservations?: PopulatedReservationEntry[];
    } | null;
    return (doc?.reservations ?? []).map((entry, index) => {
      const member =
        entry.memberId && !(entry.memberId instanceof Types.ObjectId)
          ? entry.memberId
          : undefined;
      const town =
        entry.townId && !(entry.townId instanceof Types.ObjectId)
          ? entry.townId
          : undefined;
      const memberTown =
        member?.homeTownId && !(member.homeTownId instanceof Types.ObjectId)
          ? member.homeTownId
          : undefined;
      return {
        id: String(entry._id ?? index),
        memberId: member?._id?.toString(),
        fullName: String(entry.fullName ?? ''),
        avatarUrl: member?.avatarUrl,
        townName: memberTown?.name ?? town?.name,
        reservedAt:
          entry.reservedAt instanceof Date
            ? entry.reservedAt.toISOString()
            : '',
        member: member?._id
          ? {
              id: member._id.toString(),
              fullName: member.fullName,
              phoneNumber: member.phoneNumber ?? '',
              email: member.email,
              role: member.role,
              homeTownId:
                memberTown?._id?.toString() ??
                (member.homeTownId instanceof Types.ObjectId
                  ? member.homeTownId.toString()
                  : '') ??
                '',
              avatarUrl: member.avatarUrl,
            }
          : undefined,
      };
    });
  }

  private async publicRoster(
    activityId: Types.ObjectId,
  ): Promise<IReservation[]> {
    const doc = (await this.reservationModel
      .findOne({ activityId })
      .populate({
        path: 'reservations.memberId',
        select: 'avatarUrl homeTownId',
        populate: { path: 'homeTownId', select: 'name' },
      })
      .populate({ path: 'reservations.townId', select: 'name' })
      .lean()
      .exec()) as unknown as {
      reservations?: PopulatedReservationEntry[];
    } | null;
    return (doc?.reservations ?? []).map((entry, index) => {
      const member =
        entry.memberId && !(entry.memberId instanceof Types.ObjectId)
          ? entry.memberId
          : undefined;
      const town =
        entry.townId && !(entry.townId instanceof Types.ObjectId)
          ? entry.townId
          : undefined;
      const memberTown =
        member?.homeTownId && !(member.homeTownId instanceof Types.ObjectId)
          ? member.homeTownId
          : undefined;
      return {
        id: entry._id?.toString() ?? String(index),
        memberId: member?._id?.toString(),
        fullName: entry.fullName,
        avatarUrl: member?.avatarUrl,
        townName: memberTown?.name ?? town?.name,
        reservedAt: entry.reservedAt?.toISOString?.() ?? '',
      };
    });
  }

  private participatingTownIds(
    link: ActivityReservationLinkDocument,
    activity: ActivityDocument,
  ): Types.ObjectId[] {
    const ids = new Map<string, Types.ObjectId>();
    for (const id of [
      link.townId,
      activity.hostTownId,
      activity.townId,
      ...(activity.includedTownIds ?? []),
    ]) {
      if (id) ids.set(id.toString(), id as Types.ObjectId);
    }
    return [...ids.values()];
  }

  private async requireUsableLink(token: string) {
    const link = await this.linkModel.findOne({ token }).exec();
    if (!link?.isActive || link.expiresAt <= new Date())
      throw new NotFoundAppException(ErrorCode.RESERVATION_LINK_EXPIRED);
    const activity = await this.verify.requireById(
      this.activityModel,
      link.activityId,
      {
        notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
        filter: { isDeleted: false },
      },
    );
    if (
      activity.endDate <= new Date() ||
      activity.status === ActivityStatus.CANCELLED
    )
      throw new BadRequestAppException(ErrorCode.RESERVATION_ACTIVITY_ENDED);
    return { link, activity };
  }
}
