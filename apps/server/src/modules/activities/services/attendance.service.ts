import {
  AttendanceStatus,
  AttendeeType,
  ErrorCode,
  type IActivity,
  type IAttendance,
  type IAttendanceItem,
  type IAttendancePerson,
  type IAuthUser,
  type OperationResult,
  operationResult,
  SuccessCode,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { canAccessTown } from '../../../core/access/town-access.policy';
import {
  BadRequestAppException,
  ConflictAppException,
} from '../../../core/exceptions/app.exception';
import { normalizeName } from '../../../core/utils/normalize-name.util';
import { refId } from '../../../core/utils/ref-id.util';
import { toTownSummary } from '../../../core/utils/town-summary.util';
import {
  Activity,
  type ActivityDocument,
  Attendance,
  type AttendanceDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import type { AttendanceRecordedEvent } from '../../notifications/events/activity.events';
import { AppEvent } from '../../notifications/events/app.events';
import type { RecordAttendanceDto } from '../dto';
import { ActivityHelper } from '../helpers/activity.helper';
import { countPresentByType } from '../helpers/attendance-count.util';
import {
  ATTENDANCE_MEMBER_FIELDS,
  ELIGIBLE_ATTENDEE_FILTER,
  toAttendanceMember,
  withoutContacts,
} from '../helpers/attendance-member.util';
import { ActivityLookup } from './activity-lookup.service';
import { ActivityQueryService } from './activity-query.service';
import { ReservationService } from './reservation.service';

@Injectable()
export class AttendanceService {
  constructor(
    @InjectModel(Activity.name)
    private readonly activityModel: Model<ActivityDocument>,
    @InjectModel(Attendance.name)
    private readonly attendanceModel: Model<AttendanceDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly eventEmitter: EventEmitter2,
    private readonly activities: ActivityLookup,
    private readonly activityHelper: ActivityHelper,
    private readonly activityQuery: ActivityQueryService,
    private readonly reservationService: ReservationService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async recordAttendance(
    activityId: string,
    dto: RecordAttendanceDto,
    currentUser: IAuthUser,
  ): Promise<OperationResult<IAttendance>> {
    const activity = await this.activities.require(activityId);

    // STRICT LOCK & STATUS GUARD: Attendance cannot be modified if finalized and locked or if activity is cancelled
    if (activity.isAttendanceLocked) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_ALREADY_COMPLETED);
    }
    if (activity.isCancelled) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_CANCELLED);
    }

    // STRICT TIMING GUARD: Attendance is forbidden before activity start date
    const now = new Date();
    if (now < activity.startDate) {
      throw new BadRequestAppException(ErrorCode.ATTENDANCE_NOT_STARTED);
    }

    // Validate duplicate members in payload
    const memberIdsSet = new Set<string>();
    for (const item of dto.attendees) {
      if (item.attendeeType === AttendeeType.MEMBER && item.memberId) {
        if (memberIdsSet.has(item.memberId)) {
          throw new BadRequestAppException(
            ErrorCode.ATTENDANCE_DUPLICATE_MEMBER,
          );
        }
        memberIdsSet.add(item.memberId);
      }
    }

    // Process items
    const processedAttendees: Array<{
      attendeeType: AttendeeType;
      memberId?: Types.ObjectId;
      guestInfo?: { fullName: string; phoneNumber?: string; notes?: string };
      checkInTime: Date;
      status: AttendanceStatus;
    }> = [];

    for (const item of dto.attendees) {
      const checkInTime = item.checkInTime
        ? new Date(item.checkInTime)
        : new Date();
      if (item.attendeeType === AttendeeType.MEMBER) {
        if (!item.memberId || !Types.ObjectId.isValid(item.memberId)) {
          throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
        }

        processedAttendees.push({
          attendeeType: AttendeeType.MEMBER,
          memberId: new Types.ObjectId(item.memberId),
          checkInTime,
          status: item.status,
        });
      } else if (item.attendeeType === AttendeeType.GUEST) {
        if (!item.guestInfo?.fullName?.trim()) {
          throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
        }

        processedAttendees.push({
          attendeeType: AttendeeType.GUEST,
          guestInfo: {
            fullName: item.guestInfo.fullName.trim(),
            phoneNumber: item.guestInfo.phoneNumber?.trim(),
            notes: item.guestInfo.notes?.trim(),
          },
          checkInTime,
          status: item.status,
        });
      }
    }

    // Anyone may attend, whatever their town, but a new name must be a real
    // member. Names already on the saved roster are not checked again.
    const savedRoster = memberIdsSet.size
      ? await this.attendanceModel
          .findOne({ activityId: activity._id })
          .select('attendees.memberId')
          .lean()
          .exec()
      : null;
    const alreadyListed = new Set(
      (savedRoster?.attendees ?? []).map((item) => refId(item.memberId)),
    );
    const newMemberIds = [...memberIdsSet].filter(
      (id) => !alreadyListed.has(id),
    );
    if (newMemberIds.length) {
      const matchingMembers = await this.userModel
        .countDocuments({
          _id: { $in: newMemberIds },
          ...ELIGIBLE_ATTENDEE_FILTER,
        })
        .exec();
      if (matchingMembers !== newMemberIds.length) {
        throw new BadRequestAppException(
          ErrorCode.ATTENDANCE_MEMBER_NOT_ELIGIBLE,
        );
      }
    }

    const attendanceDoc = await this.saveRoster(
      activity._id,
      processedAttendees,
      dto.expectedVersion,
      currentUser,
    );
    activity.attendanceVersion = dto.expectedVersion + 1;

    this.eventEmitter.emit(AppEvent.ATTENDANCE_RECORDED, {
      ...this.activityHelper.event(activity, currentUser),
      attendeeCount: processedAttendees.length,
    } satisfies AttendanceRecordedEvent);

    return operationResult(
      await this.getAttendance(activityId, activity, attendanceDoc),
      SuccessCode.ATTENDANCE_RECORDED,
    );
  }

  /**
   * Replaces the roster and raises its version, together. Refuses when someone
   * else saved or locked it since the user opened it.
   */
  private saveRoster(
    activityId: Types.ObjectId,
    attendees: AttendanceDocument['attendees'],
    expectedVersion: number,
    currentUser: IAuthUser,
  ): Promise<AttendanceDocument> {
    const versionMatches = [
      { attendanceVersion: expectedVersion },
      ...(expectedVersion === 0
        ? [{ attendanceVersion: { $exists: false } }]
        : []),
    ];
    return this.unitOfWork.run(async () => {
      const claimed = await this.activityModel
        .updateOne(
          {
            _id: activityId,
            isAttendanceLocked: { $ne: true },
            isCancelled: false,
            $or: versionMatches,
          },
          { $inc: { attendanceVersion: 1 } },
        )
        .exec();
      if (!claimed.modifiedCount) {
        const current = await this.activityModel
          .findById(activityId)
          .select('attendanceVersion')
          .lean()
          .exec();
        throw (current?.attendanceVersion ?? 0) === expectedVersion
          ? new BadRequestAppException(ErrorCode.ACTIVITY_ALREADY_COMPLETED)
          : new ConflictAppException(ErrorCode.ATTENDANCE_VERSION_CONFLICT);
      }

      const roster =
        (await this.attendanceModel.findOne({ activityId }).exec()) ??
        new this.attendanceModel({ activityId });
      roster.recordedBy = new Types.ObjectId(currentUser.id);
      roster.recordedAt = new Date();
      roster.attendees = attendees;
      return roster.save();
    });
  }

  /**
   * Retrieve attendance record for an activity with populated member details
   */
  async getAttendance(
    activityId: string,
    existingActivity?: ActivityDocument,
    existingAttendance?: AttendanceDocument,
    viewer?: IAuthUser,
  ): Promise<IAttendance> {
    const activity =
      existingActivity ?? (await this.activities.require(activityId));
    await activity.populate([
      { path: 'townId', select: 'name code' },
      { path: 'hostTownId', select: 'name code' },
    ]);

    const members = {
      path: 'attendees.memberId',
      select: ATTENDANCE_MEMBER_FIELDS,
    };
    const roster = existingAttendance
      ? await existingAttendance.populate(members)
      : await this.attendanceModel
          .findOne({ activityId: activity._id })
          .populate(members)
          .exec();

    const attendees = (roster?.attendees ?? []).map((item): IAttendanceItem => {
      const member = toAttendanceMember(item.memberId);
      return {
        id: item._id?.toString(),
        attendeeType: item.attendeeType,
        memberId: member?.id ?? item.memberId?.toString(),
        member,
        guestInfo: item.guestInfo
          ? {
              fullName: item.guestInfo.fullName,
              phoneNumber: item.guestInfo.phoneNumber,
              notes: item.guestInfo.notes,
            }
          : undefined,
        checkInTime: (item.checkInTime ?? new Date()).toISOString(),
        status: item.status,
      };
    });
    const present = countPresentByType(attendees);
    const allListed = [
      ...attendees,
      ...(await this.reservedButNotListed(activity._id, attendees)),
    ];
    // Someone who only reads the activity can't list members, and sees no
    // phone number, e-mail or role of anyone.
    const isReader =
      viewer !== undefined &&
      !canAccessTown(
        viewer,
        this.activityHelper.eventTowns(activity).hostTownId,
        'write',
      );

    return {
      id: roster?._id.toString() ?? '',
      activityId: activity._id.toString(),
      activity: this.activityHelper.mapActivity(activity, present),
      version: activity.attendanceVersion ?? 0,
      recordedBy: roster?.recordedBy?.toString() ?? '',
      recordedAt: roster?.recordedAt?.toISOString() ?? '',
      isLocked: Boolean(activity.isAttendanceLocked),
      lockedAt: activity.attendanceLockedAt?.toISOString(),
      lockedBy: activity.attendanceLockedBy?.toString(),
      lockReason: activity.attendanceLockReason,
      attendees: isReader ? allListed.map(withoutContacts) : allListed,
      people: isReader ? await this.possibleAttendees(activity) : undefined,
      summary: {
        totalPresent: present.total,
        membersPresent: present.members,
        guestsPresent: present.guests,
      },
    };
  }

  /** Members of the venue and the included towns, by name, photo and town only. */
  private async possibleAttendees(
    activity: ActivityDocument,
  ): Promise<IAttendancePerson[]> {
    const townIds = [activity.townId, ...(activity.includedTownIds ?? [])].map(
      (town) => new Types.ObjectId(refId(town)),
    );
    const members = await this.userModel
      .find({
        ...ELIGIBLE_ATTENDEE_FILTER,
        homeTownId: { $in: townIds },
      })
      .select('fullName homeTownId avatarUrl')
      .populate('homeTownId', 'name code')
      .sort({ fullName: 1 })
      .lean()
      .exec();
    return members.map((member) => ({
      id: member._id.toString(),
      fullName: member.fullName,
      homeTownId: refId(member.homeTownId),
      homeTown: toTownSummary(member.homeTownId),
      avatarUrl: member.avatarUrl,
    }));
  }

  /** People who reserved and aren't on the roster yet, shown as absent. */
  private async reservedButNotListed(
    activityId: Types.ObjectId,
    attendees: readonly IAttendanceItem[],
  ): Promise<IAttendanceItem[]> {
    const listed = new Set(
      attendees.flatMap(({ memberId, member, guestInfo }) => [
        memberId,
        normalizeName(member?.fullName ?? guestInfo?.fullName ?? ''),
      ]),
    );
    const reservations =
      await this.reservationService.listForActivity(activityId);
    return reservations
      .filter(
        ({ memberId, fullName }) =>
          !(memberId && listed.has(memberId)) &&
          !listed.has(normalizeName(fullName)),
      )
      .map(({ memberId, member, fullName, reservedAt }) => ({
        ...(memberId
          ? { attendeeType: AttendeeType.MEMBER, memberId, member }
          : { attendeeType: AttendeeType.GUEST, guestInfo: { fullName } }),
        checkInTime: reservedAt,
        status: AttendanceStatus.ABSENT,
      }));
  }

  /**
   * Finalize and lock attendance for an activity
   */
  async lockAttendance(
    activityId: string,
    currentUser: IAuthUser,
    reason?: string,
  ): Promise<OperationResult<IActivity>> {
    const activity = await this.activities.require(activityId);

    if (activity.isAttendanceLocked) {
      throw new BadRequestAppException(ErrorCode.ATTENDANCE_ALREADY_LOCKED);
    }

    if (activity.isCancelled) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_CANCELLED);
    }
    if (activity.startDate > new Date()) {
      throw new BadRequestAppException(ErrorCode.ATTENDANCE_NOT_STARTED);
    }
    // Locking a list nobody saved would close the activity with nobody on it.
    if (!(await this.attendanceModel.exists({ activityId: activity._id }))) {
      throw new BadRequestAppException(ErrorCode.ATTENDANCE_EMPTY);
    }

    // One atomic update: it only applies if the activity has started and is
    // still open. A roster being saved right now is finished first.
    const now = new Date();
    const lockedActivity = await this.activityModel
      .findOneAndUpdate(
        {
          _id: activity._id,
          isDeleted: false,
          isAttendanceLocked: { $ne: true },
          isCancelled: false,
          startDate: { $lte: now },
        },
        {
          $set: {
            isAttendanceLocked: true,
            attendanceLockedAt: now,
            attendanceLockedBy: new Types.ObjectId(currentUser.id),
            attendanceLockedByName: currentUser.fullName,
            attendanceLockReason: reason?.trim() || undefined,
          },
        },
        { returnDocument: 'after' },
      )
      .exec();
    if (!lockedActivity) {
      const latest = await this.activities.require(activityId);
      throw latest.isAttendanceLocked
        ? new BadRequestAppException(ErrorCode.ATTENDANCE_ALREADY_LOCKED)
        : new ConflictAppException(ErrorCode.ATTENDANCE_VERSION_CONFLICT);
    }

    this.eventEmitter.emit(
      AppEvent.ATTENDANCE_LOCKED,
      this.activityHelper.event(activity, currentUser),
    );

    return operationResult(
      await this.activityQuery.findById(activityId),
      SuccessCode.ATTENDANCE_LOCKED,
    );
  }

  /**
   * Unlock attendance for an activity (AP only administrative override)
   */
  async unlockAttendance(
    activityId: string,
    currentUser: IAuthUser,
    reason?: string,
  ): Promise<OperationResult<IActivity>> {
    const activity = await this.activities.require(activityId);

    if (!activity.isAttendanceLocked) {
      throw new BadRequestAppException(ErrorCode.ATTENDANCE_NOT_LOCKED);
    }

    activity.isAttendanceLocked = false;
    activity.attendanceLockedAt = undefined;
    activity.attendanceLockedBy = undefined;
    activity.attendanceLockedByName = undefined;
    activity.attendanceLockReason = undefined;

    activity.changeHistory.push({
      changeType: 'ATTENDANCE_LOCK_OVERRIDE',
      changedBy: new Types.ObjectId(currentUser.id),
      changedByName: currentUser.fullName,
      changedAt: new Date(),
      previousValues: { isAttendanceLocked: true },
      newValues: { isAttendanceLocked: false },
      reason: reason || 'Attendance unlocked by AP override',
    });

    await activity.save();

    this.eventEmitter.emit(
      AppEvent.ATTENDANCE_UNLOCKED,
      this.activityHelper.event(activity, currentUser),
    );

    return operationResult(
      await this.activityQuery.findById(activityId),
      SuccessCode.ATTENDANCE_UNLOCKED,
    );
  }
}
