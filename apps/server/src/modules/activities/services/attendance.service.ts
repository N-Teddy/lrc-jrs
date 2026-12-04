import {
  ACTIVITY_RULES,
  ActivityStatus,
  ActivityType,
  AttendanceStatus,
  AttendeeType,
  DateUtil,
  ErrorCode,
  type IActivity,
  type IActivityChangeLog,
  type IActivityReport,
  type IActivityStats,
  type IAttendance,
  type IAttendanceItem,
  type IAuthUser,
  type IMemberAttendanceHistoryItem,
  type IMemberAttendanceHistoryResponse,
  type IPaginatedActivitiesResponse,
  type MemberEngagementLevel,
  type OperationResult,
  operationResult,
  PaginationUtil,
  SuccessCode,
  UserRole,
} from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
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
  Attendance,
  type AttendanceDocument,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';
import type {
  ActivityCancelledEvent,
  ActivityCompletedEvent,
  ActivityCreatedEvent,
  ActivityDeletedEvent,
  ActivityReopenedEvent,
  ActivityUpdatedEvent,
} from '../../notifications/events/activity.events';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  AttendanceLockedEvent,
  AttendanceRecordedEvent,
  AttendanceUnlockedEvent,
} from '../../notifications/events/attendance.events';
import type {
  DriveFileDeletedEvent,
  DriveFileUploadedEvent,
  ReportDeletedEvent,
  ReportUploadedEvent,
} from '../../notifications/events/report.events';
import type {
  ActivityQueryDto,
  CreateActivityDto,
  RecordAttendanceDto,
  UpdateActivityDto,
} from '../dto';

@Injectable()
export class AttendanceService {
  private readonly logger = new Logger(AttendanceService.name);

  constructor(
    @InjectModel(Activity.name)
    private readonly activityModel: Model<ActivityDocument>,
    @InjectModel(Attendance.name)
    private readonly attendanceModel: Model<AttendanceDocument>,
    @InjectModel(Town.name)
    private readonly townModel: Model<TownDocument>,
    @InjectModel(User.name) readonly _userModel: Model<UserDocument>,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
  ) {
    void InjectModel;
    void Activity;
    void Attendance;
    void User;
  }

  /**
   * Auto-determine activity status based on date/time schedule
   */
  public determineStatus(startDate: Date, endDate: Date): ActivityStatus {
    const now = new Date();
    if (now < startDate) {
      return ActivityStatus.SCHEDULED;
    }
    if (now >= startDate && now <= endDate) {
      return ActivityStatus.IN_PROGRESS;
    }
    return ActivityStatus.COMPLETED;
  }

  /**
   * Helper to validate activityId and fetch active activity or throw appropriate error
   */
  private async findValidActivityById(
    activityId: string,
  ): Promise<ActivityDocument> {
    if (!Types.ObjectId.isValid(activityId)) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_INVALID_ID);
    }

    return this.verify.require(
      this.activityModel,
      { _id: activityId, isDeleted: false },
      {
        notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
        params: { id: activityId },
      },
    );
  }

  /**
   * Maps an Activity document to IActivity interface
   */
  private mapActivity(
    doc: ActivityDocument,
    attendanceCounts?: { members: number; guests: number; total: number },
  ): IActivity {
    const rawTown = doc.townId as unknown;
    const hasTownPopulated =
      rawTown &&
      typeof rawTown === 'object' &&
      'name' in (rawTown as Record<string, unknown>);

    const townObj = hasTownPopulated
      ? (rawTown as { _id: Types.ObjectId; name: string; code: string })
      : undefined;

    const rawHostTown = doc.hostTownId as unknown;
    const hasHostTownPopulated =
      rawHostTown &&
      typeof rawHostTown === 'object' &&
      'name' in (rawHostTown as Record<string, unknown>);

    const hostTownObj = hasHostTownPopulated
      ? (rawHostTown as { _id: Types.ObjectId; name: string; code: string })
      : undefined;

    const rawIncludedTowns = ((doc as any).includedTownIds || []) as unknown[];
    const includedTownIds: string[] = [];
    const includedTowns: any[] = [];

    for (const item of rawIncludedTowns) {
      if (
        item &&
        typeof item === 'object' &&
        'name' in (item as Record<string, unknown>)
      ) {
        const t = item as { _id: Types.ObjectId; name: string; code: string };
        includedTownIds.push(t._id.toString());
        includedTowns.push({
          id: t._id.toString(),
          name: t.name,
          code: t.code,
          activePcCount: 0,
        });
      } else if (item) {
        includedTownIds.push(item.toString());
      }
    }

    const changeHistory: IActivityChangeLog[] = (doc.changeHistory || []).map(
      (log, index) => ({
        id: `log-${index}`,
        changeType: log.changeType as
          | 'RESCHEDULED'
          | 'LOCATION_CHANGED'
          | 'STATUS_CHANGED',
        changedBy: log.changedBy?.toString() || '',
        changedByName: log.changedByName || 'System',
        changedAt: log.changedAt
          ? log.changedAt.toISOString()
          : new Date().toISOString(),
        previousValues: log.previousValues || {},
        newValues: log.newValues || {},
        reason: log.reason,
      }),
    );

    const rawReports = (doc as any).reports || [];
    let reports: IActivityReport[] = rawReports.map((r: any) => ({
      fileId: r.fileId,
      filename: r.filename,
      webViewLink: r.webViewLink,
      uploadedBy: r.uploadedBy?.toString() || '',
      uploadedByName: r.uploadedByName,
      uploadedAt: r.uploadedAt
        ? r.uploadedAt instanceof Date
          ? r.uploadedAt.toISOString()
          : new Date(r.uploadedAt).toISOString()
        : new Date().toISOString(),
      summary: r.summary,
      folderId: r.folderId,
      fileSize: r.fileSize,
    }));

    if (reports.length === 0 && doc.report?.fileId) {
      reports = [
        {
          fileId: doc.report.fileId,
          filename: doc.report.filename,
          webViewLink: doc.report.webViewLink,
          uploadedBy: doc.report.uploadedBy?.toString() || '',
          uploadedByName: doc.report.uploadedByName,
          uploadedAt: doc.report.uploadedAt
            ? doc.report.uploadedAt.toISOString()
            : new Date().toISOString(),
          summary: doc.report.summary,
          folderId: (doc.report as any).folderId,
          fileSize: (doc.report as any).fileSize,
        },
      ];
    }

    const latestReport =
      reports.length > 0 ? reports[reports.length - 1] : undefined;

    return {
      id: doc._id.toString(),
      title: doc.title,
      activityType: doc.activityType,
      startDate: doc.startDate.toISOString(),
      endDate: doc.endDate.toISOString(),
      townId: townObj ? townObj._id.toString() : doc.townId?.toString() || '',
      town: townObj
        ? {
            id: townObj._id.toString(),
            name: townObj.name,
            code: townObj.code,
            activePcCount: 0,
          }
        : undefined,
      locationVenue: doc.locationVenue,
      notes: doc.notes,
      hostTownId: hostTownObj
        ? hostTownObj._id.toString()
        : doc.hostTownId?.toString() || '',
      hostTown: hostTownObj
        ? {
            id: hostTownObj._id.toString(),
            name: hostTownObj.name,
            code: hostTownObj.code,
            activePcCount: 0,
          }
        : undefined,
      includedTownIds,
      includedTowns: includedTowns.length > 0 ? includedTowns : undefined,
      status:
        doc.status === ActivityStatus.CANCELLED
          ? ActivityStatus.CANCELLED
          : this.determineStatus(doc.startDate, doc.endDate),
      changeHistory,
      attendanceCount: attendanceCounts || { members: 0, guests: 0, total: 0 },
      isAttendanceLocked: Boolean(doc.isAttendanceLocked),
      attendanceLockedAt: doc.attendanceLockedAt?.toISOString(),
      attendanceLockedBy: doc.attendanceLockedBy?.toString(),
      attendanceLockedByName: doc.attendanceLockedByName,
      report: latestReport,
      reports,
      remindersSent: doc.remindersSent || [],
      createdBy: doc.createdBy?.toString() || '',
      createdAt: (doc as any).createdAt
        ? (doc as any).createdAt.toISOString()
        : new Date().toISOString(),
      updatedAt: (doc as any).updatedAt
        ? (doc as any).updatedAt.toISOString()
        : new Date().toISOString(),
    };
  }
  async recordAttendance(
    activityId: string,
    dto: RecordAttendanceDto,
    currentUser: IAuthUser,
  ): Promise<OperationResult<IAttendance>> {
    const activity = await this.findValidActivityById(activityId);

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
    const processedAttendees: any[] = [];
    let _membersPresent = 0;
    let _guestsPresent = 0;

    for (const item of dto.attendees) {
      if (item.attendeeType === AttendeeType.MEMBER) {
        if (!item.memberId || !Types.ObjectId.isValid(item.memberId)) {
          throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
        }
        if (item.status === AttendanceStatus.PRESENT) _membersPresent++;

        processedAttendees.push({
          attendeeType: AttendeeType.MEMBER,
          memberId: new Types.ObjectId(item.memberId),
          checkInTime: item.checkInTime
            ? new Date(item.checkInTime)
            : new Date(),
          status: item.status,
        });
      } else if (item.attendeeType === AttendeeType.GUEST) {
        if (!item.guestInfo?.fullName?.trim()) {
          throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
        }
        if (item.status === AttendanceStatus.PRESENT) _guestsPresent++;

        processedAttendees.push({
          attendeeType: AttendeeType.GUEST,
          guestInfo: {
            fullName: item.guestInfo.fullName.trim(),
            phoneNumber: item.guestInfo.phoneNumber?.trim(),
            notes: item.guestInfo.notes?.trim(),
          },
          checkInTime: item.checkInTime
            ? new Date(item.checkInTime)
            : new Date(),
          status: item.status,
        });
      }
    }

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
      attendanceDoc.attendees = processedAttendees as any;
    }

    await attendanceDoc.save();

    // Auto-update activity status if SCHEDULED
    if (activity.status === ActivityStatus.SCHEDULED) {
      activity.status = ActivityStatus.IN_PROGRESS;
      await activity.save();
    }

    const townIdStr =
      activity.townId?._id?.toString() || activity.townId?.toString() || '';
    this.eventEmitter.emit(AppEvent.ATTENDANCE_RECORDED, {
      activityId,
      activityTitle: activity.title,
      townId: townIdStr,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
      attendeeCount: processedAttendees.length,
    } satisfies AttendanceRecordedEvent);

    const attendance = await this.getAttendance(activityId);
    return operationResult(attendance, SuccessCode.ATTENDANCE_RECORDED);
  }

  /**
   * Retrieve attendance record for an activity with populated member details
   */
  async getAttendance(activityId: string): Promise<IAttendance> {
    if (!Types.ObjectId.isValid(activityId)) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_INVALID_ID);
    }

    const activity = await this.activityModel
      .findOne({ _id: new Types.ObjectId(activityId), isDeleted: false })
      .populate('townId', 'name code')
      .populate('hostTownId', 'name code')
      .exec();

    if (!activity) {
      throw new NotFoundAppException(ErrorCode.ACTIVITY_NOT_FOUND, {
        id: activityId,
      });
    }

    const attendanceDoc = await this.attendanceModel
      .findOne({ activityId: activity._id })
      .populate({
        path: 'attendees.memberId',
        select: 'fullName phoneNumber email role homeTownId avatarUrl',
      })
      .exec();

    const mappedActivity = this.mapActivity(activity);

    if (!attendanceDoc) {
      return {
        id: '',
        activityId: activity._id.toString(),
        activity: mappedActivity,
        recordedBy: '',
        recordedAt: '',
        attendees: [],
        summary: {
          totalPresent: 0,
          membersPresent: 0,
          guestsPresent: 0,
        },
      };
    }

    let membersPresent = 0;
    let guestsPresent = 0;

    const attendees: IAttendanceItem[] = (attendanceDoc.attendees || []).map(
      (item) => {
        const rawMember = item.memberId as any;
        const member =
          rawMember && typeof rawMember === 'object' && rawMember.fullName
            ? {
                id: rawMember._id?.toString() || '',
                fullName: rawMember.fullName,
                phoneNumber: rawMember.phoneNumber,
                email: rawMember.email,
                role: rawMember.role,
                homeTownId: rawMember.homeTownId?.toString() || '',
                avatarUrl: rawMember.avatarUrl,
              }
            : undefined;

        if (item.status === AttendanceStatus.PRESENT) {
          if (item.attendeeType === AttendeeType.MEMBER) membersPresent++;
          else if (item.attendeeType === AttendeeType.GUEST) guestsPresent++;
        }

        return {
          id: (item as any)._id?.toString(),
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

    return {
      id: attendanceDoc._id.toString(),
      activityId: activity._id.toString(),
      activity: mappedActivity,
      recordedBy: attendanceDoc.recordedBy?.toString() || '',
      recordedAt: attendanceDoc.recordedAt
        ? attendanceDoc.recordedAt.toISOString()
        : '',
      isLocked: Boolean(activity.isAttendanceLocked || attendanceDoc.isLocked),
      lockedAt: (
        activity.attendanceLockedAt || attendanceDoc.lockedAt
      )?.toISOString(),
      lockedBy: (
        activity.attendanceLockedBy || attendanceDoc.lockedBy
      )?.toString(),
      lockReason: attendanceDoc.lockReason,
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
    const activity = await this.findValidActivityById(activityId);

    if (
      activity.status === ActivityStatus.CANCELLED ||
      activity.status === ActivityStatus.SCHEDULED
    ) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }

    const now = new Date();
    activity.isAttendanceLocked = true;
    activity.attendanceLockedAt = now;
    activity.attendanceLockedBy = new Types.ObjectId(currentUser.id);
    activity.attendanceLockedByName = currentUser.fullName;
    await activity.save();

    await this.attendanceModel.updateOne(
      { activityId: activity._id },
      {
        $set: {
          isLocked: true,
          lockedAt: now,
          lockedBy: new Types.ObjectId(currentUser.id),
          lockReason: reason || 'Attendance finalized and locked',
        },
      },
    );

    const lockTownIdStr =
      activity.townId?._id?.toString() || activity.townId?.toString() || '';
    this.eventEmitter.emit(AppEvent.ATTENDANCE_LOCKED, {
      activityId,
      activityTitle: activity.title,
      townId: lockTownIdStr,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies AttendanceLockedEvent);

    return operationResult(
      this.mapActivity(activity),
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
    const activity = await this.findValidActivityById(activityId);

    activity.isAttendanceLocked = false;
    activity.attendanceLockedAt = undefined;
    activity.attendanceLockedBy = undefined;
    activity.attendanceLockedByName = undefined;

    activity.changeHistory.push({
      changeType: 'STATUS_CHANGED',
      changedBy: new Types.ObjectId(currentUser.id),
      changedByName: currentUser.fullName,
      changedAt: new Date(),
      previousValues: { isAttendanceLocked: true },
      newValues: { isAttendanceLocked: false },
      reason: reason || 'Attendance unlocked by AP override',
    } as any);

    await activity.save();

    await this.attendanceModel.updateOne(
      { activityId: activity._id },
      {
        $set: {
          isLocked: false,
          lockedAt: null,
          lockedBy: null,
          lockReason: reason || 'Unlocked by AP',
        },
      },
    );

    const unlockTownIdStr =
      activity.townId?._id?.toString() || activity.townId?.toString() || '';
    this.eventEmitter.emit(AppEvent.ATTENDANCE_UNLOCKED, {
      activityId,
      activityTitle: activity.title,
      townId: unlockTownIdStr,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies AttendanceUnlockedEvent);

    return operationResult(
      this.mapActivity(activity),
      SuccessCode.ATTENDANCE_UNLOCKED,
    );
  }

  /**
   * List files from Google Drive and cross-reference with activity records
   */
}
