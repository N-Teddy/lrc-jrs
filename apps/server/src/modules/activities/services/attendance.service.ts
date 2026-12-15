import { randomUUID } from 'node:crypto';
import {
  ActivityStatus,
  AttendanceStatus,
  AttendeeType,
  ErrorCode,
  type IActivity,
  type IAttendance,
  type IAttendanceItem,
  type IAuthUser,
  type OperationResult,
  operationResult,
  SuccessCode,
  UserRole,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import {
  BadRequestAppException,
  ConflictAppException,
} from '../../../core/exceptions/app.exception';
import { refId } from '../../../core/utils/ref-id.util';
import {
  Activity,
  type ActivityDocument,
  Attendance,
  type AttendanceDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  AttendanceLockedEvent,
  AttendanceRecordedEvent,
  AttendanceUnlockedEvent,
} from '../../notifications/events/attendance.events';
import type { RecordAttendanceDto } from '../dto';
import { ActivityHelper } from '../helpers/activity.helper';
import { ActivityQueryService } from './activity-query.service';
import { ReservationService } from './reservation.service';

const normalizeAttendeeName = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

const ATTENDANCE_MUTATION_LEASE_MS = 2 * 60 * 1000;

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
    private readonly verify: VerificationService,
    private readonly activityHelper: ActivityHelper,
    private readonly activityQuery: ActivityQueryService,
    private readonly reservationService: ReservationService,
  ) {}

  async recordAttendance(
    activityId: string,
    dto: RecordAttendanceDto,
    currentUser: IAuthUser,
  ): Promise<OperationResult<IAttendance>> {
    const activity = await this.requireActivity(activityId);

    // STRICT LOCK & STATUS GUARD: Attendance cannot be modified if finalized and locked or if activity is cancelled
    if (activity.isAttendanceLocked) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_ALREADY_COMPLETED);
    }
    if (activity.status === ActivityStatus.CANCELLED) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }

    // STRICT TIMING GUARD: Attendance is forbidden before activity start date
    const now = new Date();
    if (now < activity.startDate) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }

    // Validate duplicate members in payload
    const memberIdsSet = new Set<string>();
    for (const item of dto.attendees) {
      if (item.attendeeType === AttendeeType.MEMBER && item.memberId) {
        if (memberIdsSet.has(item.memberId)) {
          throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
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

    const participatingTownIds = [
      activity.hostTownId ?? activity.townId,
      ...(activity.includedTownIds ?? []),
    ].map((townId) => townId.toString());
    // Members already on the saved roster stay valid, even if they have since
    // transferred to another town.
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
          homeTownId: { $in: participatingTownIds },
        })
        .exec();
      if (matchingMembers !== newMemberIds.length) {
        throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
      }
    }

    const mutationId = randomUUID();
    const leaseExpiredAt = new Date(Date.now() - ATTENDANCE_MUTATION_LEASE_MS);
    const versionMatches = [
      { attendanceVersion: dto.expectedVersion },
      ...(dto.expectedVersion === 0
        ? [{ attendanceVersion: { $exists: false } }]
        : []),
    ];
    const lease = await this.activityModel
      .findOneAndUpdate(
        {
          _id: activity._id,
          isAttendanceLocked: { $ne: true },
          status: { $ne: ActivityStatus.CANCELLED },
          $and: [
            { $or: versionMatches },
            {
              $or: [
                { attendanceMutationId: { $exists: false } },
                { attendanceMutationAt: { $lt: leaseExpiredAt } },
              ],
            },
          ],
        },
        {
          $set: {
            attendanceMutationId: mutationId,
            attendanceMutationAt: new Date(),
          },
          $inc: { attendanceVersion: 1 },
        },
        { new: true },
      )
      .exec();
    if (!lease) {
      const currentVersion = await this.activityModel
        .findById(activity._id)
        .select('attendanceVersion')
        .lean()
        .exec();
      if ((currentVersion?.attendanceVersion ?? 0) !== dto.expectedVersion) {
        throw new ConflictAppException(ErrorCode.ATTENDANCE_VERSION_CONFLICT);
      }
      throw new BadRequestAppException(ErrorCode.ACTIVITY_ALREADY_COMPLETED);
    }
    activity.attendanceVersion = dto.expectedVersion + 1;

    try {
      let attendanceDoc = await this.attendanceModel
        .findOne({ activityId: activity._id })
        .exec();

      if (!attendanceDoc) {
        attendanceDoc = new this.attendanceModel({
          activityId: activity._id,
          recordedBy: new Types.ObjectId(currentUser.id),
          recordedAt: new Date(),
          attendees: processedAttendees,
        });
      } else {
        attendanceDoc.recordedBy = new Types.ObjectId(currentUser.id);
        attendanceDoc.recordedAt = new Date();
        attendanceDoc.attendees =
          processedAttendees as unknown as typeof attendanceDoc.attendees;
      }

      await attendanceDoc.save();

      if (activity.status === ActivityStatus.SCHEDULED) {
        await this.activityModel.updateOne(
          { _id: activity._id, attendanceMutationId: mutationId },
          { $set: { status: ActivityStatus.IN_PROGRESS } },
        );
        activity.status = ActivityStatus.IN_PROGRESS;
      }

      this.eventEmitter.emit(AppEvent.ATTENDANCE_RECORDED, {
        activityId,
        activityTitle: activity.title,
        ...this.activityHelper.eventTowns(activity),
        actorId: currentUser.id,
        actorName: currentUser.fullName,
        attendeeCount: processedAttendees.length,
      } satisfies AttendanceRecordedEvent);

      const attendance = await this.getAttendance(
        activityId,
        activity,
        attendanceDoc,
      );
      return operationResult(attendance, SuccessCode.ATTENDANCE_RECORDED);
    } finally {
      await this.activityModel.updateOne(
        { _id: activity._id, attendanceMutationId: mutationId },
        { $unset: { attendanceMutationId: 1, attendanceMutationAt: 1 } },
      );
    }
  }

  /**
   * Retrieve attendance record for an activity with populated member details
   */
  async getAttendance(
    activityId: string,
    existingActivity?: ActivityDocument,
    existingAttendance?: AttendanceDocument,
  ): Promise<IAttendance> {
    const activity =
      existingActivity ?? (await this.requireActivity(activityId));
    await activity.populate([
      { path: 'townId', select: 'name code' },
      { path: 'hostTownId', select: 'name code' },
    ]);

    const attendanceDoc = existingAttendance
      ? await existingAttendance.populate({
          path: 'attendees.memberId',
          select: 'fullName phoneNumber email role homeTownId avatarUrl',
        })
      : await this.attendanceModel
          .findOne({ activityId: activity._id })
          .populate({
            path: 'attendees.memberId',
            select: 'fullName phoneNumber email role homeTownId avatarUrl',
          })
          .exec();

    const mappedActivity = this.activityHelper.mapActivity(
      activity,
      this.activityHelper.countPresentByType(attendanceDoc?.attendees),
    );
    const lockState = {
      isLocked: Boolean(activity.isAttendanceLocked),
      lockedAt: activity.attendanceLockedAt?.toISOString(),
      lockedBy: activity.attendanceLockedBy?.toString(),
      lockReason: activity.attendanceLockReason,
    };

    if (!attendanceDoc) {
      const reservations =
        await this.reservationService.getAttendanceReservations(
          activity._id.toString(),
        );
      return {
        id: '',
        activityId: activity._id.toString(),
        activity: mappedActivity,
        version: activity.attendanceVersion ?? 0,
        recordedBy: '',
        recordedAt: '',
        ...lockState,
        attendees: reservations.map((reservation) =>
          reservation.memberId
            ? {
                attendeeType: AttendeeType.MEMBER,
                memberId: reservation.memberId,
                member: reservation.member,
                checkInTime: reservation.reservedAt,
                status: AttendanceStatus.ABSENT,
              }
            : {
                attendeeType: AttendeeType.GUEST,
                guestInfo: { fullName: reservation.fullName },
                checkInTime: reservation.reservedAt,
                status: AttendanceStatus.ABSENT,
              },
        ),
        summary: {
          totalPresent: 0,
          membersPresent: 0,
          guestsPresent: 0,
        },
      };
    }

    const attendees: IAttendanceItem[] = (attendanceDoc.attendees || []).map(
      (item) => {
        const rawMember = item.memberId as unknown as
          | {
              _id?: Types.ObjectId;
              fullName?: string;
              phoneNumber?: string;
              email?: string;
              role?: UserRole;
              homeTownId?: Types.ObjectId;
              avatarUrl?: string;
            }
          | undefined;
        const member =
          rawMember && typeof rawMember === 'object' && rawMember.fullName
            ? {
                id: rawMember._id?.toString() || '',
                fullName: rawMember.fullName,
                phoneNumber: rawMember.phoneNumber ?? '',
                email: rawMember.email,
                role: rawMember.role ?? UserRole.MEMBER,
                homeTownId: rawMember.homeTownId?.toString() || '',
                avatarUrl: rawMember.avatarUrl,
              }
            : undefined;

        return {
          id: (item as unknown as { _id?: Types.ObjectId })._id?.toString(),
          attendeeType: item.attendeeType,
          memberId: member ? member.id : item.memberId?.toString(),
          member,
          guestInfo: item.guestInfo
            ? {
                fullName: item.guestInfo.fullName,
                phoneNumber: item.guestInfo.phoneNumber,
                notes: item.guestInfo.notes,
              }
            : undefined,
          checkInTime: item.checkInTime
            ? item.checkInTime.toISOString()
            : new Date().toISOString(),
          status: item.status,
        };
      },
    );

    const reservations =
      await this.reservationService.getAttendanceReservations(
        activity._id.toString(),
      );
    const recordedMemberIds = new Set(
      attendees.filter((item) => item.memberId).map((item) => item.memberId),
    );
    const recordedNames = new Set(
      attendees.map((item) =>
        normalizeAttendeeName(
          item.member?.fullName ?? item.guestInfo?.fullName ?? '',
        ),
      ),
    );
    for (const reservation of reservations) {
      if (recordedNames.has(normalizeAttendeeName(reservation.fullName)))
        continue;
      if (reservation.memberId) {
        if (recordedMemberIds.has(reservation.memberId)) continue;
        attendees.push({
          attendeeType: AttendeeType.MEMBER,
          memberId: reservation.memberId,
          member: reservation.member,
          checkInTime: reservation.reservedAt,
          status: AttendanceStatus.ABSENT,
        });
      } else if (
        !recordedNames.has(reservation.fullName.trim().toLowerCase())
      ) {
        attendees.push({
          attendeeType: AttendeeType.GUEST,
          guestInfo: { fullName: reservation.fullName },
          checkInTime: reservation.reservedAt,
          status: AttendanceStatus.ABSENT,
        });
      }
      recordedNames.add(normalizeAttendeeName(reservation.fullName));
    }

    const { members: membersPresent, guests: guestsPresent } =
      this.activityHelper.countPresentByType(attendanceDoc.attendees);

    return {
      id: attendanceDoc._id.toString(),
      activityId: activity._id.toString(),
      activity: mappedActivity,
      version: activity.attendanceVersion ?? 0,
      recordedBy: attendanceDoc.recordedBy?.toString() || '',
      recordedAt: attendanceDoc.recordedAt
        ? attendanceDoc.recordedAt.toISOString()
        : '',
      ...lockState,
      attendees,
      summary: {
        totalPresent: membersPresent + guestsPresent,
        membersPresent,
        guestsPresent,
      },
    };
  }

  /**
   * Finalize and lock attendance for an activity
   */
  async lockAttendance(
    activityId: string,
    currentUser: IAuthUser,
    reason?: string,
  ): Promise<OperationResult<IActivity>> {
    const activity = await this.requireActivity(activityId);

    if (activity.isAttendanceLocked) {
      throw new BadRequestAppException(ErrorCode.ATTENDANCE_ALREADY_LOCKED);
    }

    const effectiveStatus = this.activityHelper.effectiveStatus(activity);
    if (
      effectiveStatus === ActivityStatus.CANCELLED ||
      effectiveStatus === ActivityStatus.SCHEDULED
    ) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }

    // One atomic update: it only applies if the activity has started, is still
    // open, and nobody is saving the roster at this moment.
    const now = new Date();
    const lockedActivity = await this.activityModel
      .findOneAndUpdate(
        {
          _id: activity._id,
          isDeleted: false,
          isAttendanceLocked: { $ne: true },
          status: { $ne: ActivityStatus.CANCELLED },
          startDate: { $lte: now },
          $or: [
            { attendanceMutationId: { $exists: false } },
            {
              attendanceMutationAt: {
                $lt: new Date(now.getTime() - ATTENDANCE_MUTATION_LEASE_MS),
              },
            },
          ],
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
      const latest = await this.requireActivity(activityId);
      throw latest.isAttendanceLocked
        ? new BadRequestAppException(ErrorCode.ATTENDANCE_ALREADY_LOCKED)
        : new ConflictAppException(ErrorCode.ATTENDANCE_VERSION_CONFLICT);
    }

    this.eventEmitter.emit(AppEvent.ATTENDANCE_LOCKED, {
      activityId,
      activityTitle: activity.title,
      ...this.activityHelper.eventTowns(activity),
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies AttendanceLockedEvent);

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
    const activity = await this.requireActivity(activityId);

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

    this.eventEmitter.emit(AppEvent.ATTENDANCE_UNLOCKED, {
      activityId,
      activityTitle: activity.title,
      ...this.activityHelper.eventTowns(activity),
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies AttendanceUnlockedEvent);

    return operationResult(
      await this.activityQuery.findById(activityId),
      SuccessCode.ATTENDANCE_UNLOCKED,
    );
  }

  private requireActivity(activityId: string) {
    return this.verify.requireById(this.activityModel, activityId, {
      notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
      invalidIdCode: ErrorCode.ACTIVITY_INVALID_ID,
      filter: { isDeleted: false },
    });
  }
}
