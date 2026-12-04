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
export class ActivityCommandService {
  private readonly logger = new Logger(ActivityCommandService.name);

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
  /**
   * Validate that activity startDate complies with date boundaries:
   * - Cannot be for a month that has passed.
   * - If it is a new month, it cannot be for more than two weeks back into the previous month.
   */
  public validateActivityDate(startDate: Date): void {
    const now = new Date();
    if (startDate.getUTCFullYear() < 2026) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_MIN_YEAR, {
        minYear: 2026,
      });
    }

    const currentMonthStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
      0,
      0,
      0,
      0,
    );

    if (startDate < currentMonthStart) {
      const twoWeeksAgo = DateUtil.subtractDays(
        now,
        ACTIVITY_RULES.ATTENDANCE_LOOKBACK_DAYS,
      );
      const monthsDiff =
        (now.getFullYear() - startDate.getFullYear()) * 12 +
        (now.getMonth() - startDate.getMonth());

      if (monthsDiff !== 1 || startDate < twoWeeksAgo) {
        throw new BadRequestAppException(ErrorCode.ACTIVITY_INVALID_DATE, {
          message:
            'Activities cannot be scheduled for past months, except within the 14-day grace window into the previous month.',
        });
      }
    }
  }
  /**
   * Create a new community activity
   */
  async create(
    dto: CreateActivityDto,
    currentUser: IAuthUser,
  ): Promise<OperationResult<IActivity>> {
    const startDate = new Date(dto.startDate);
    this.validateActivityDate(startDate);

    const endDate = dto.endDate
      ? new Date(dto.endDate)
      : DateUtil.addHours(startDate, ACTIVITY_RULES.DEFAULT_DURATION_HOURS);

    if (endDate < startDate) {
      throw new BadRequestAppException(
        ErrorCode.ACTIVITY_END_DATE_BEFORE_START,
      );
    }

    const town = await this.verify.require(
      this.townModel,
      QueryFilterUtil.townIdentifier(dto.townId),
      {
        notFoundCode: ErrorCode.ACTIVITY_LOCATION_REQUIRED,
        errorFactory: () =>
          new BadRequestAppException(ErrorCode.ACTIVITY_LOCATION_REQUIRED),
      },
    );
    const townId = town._id as Types.ObjectId;

    let hostTownId: Types.ObjectId | null = null;
    if (dto.hostTownId) {
      const hostTown = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(dto.hostTownId),
        { required: false },
      );
      hostTownId = (hostTown?._id as Types.ObjectId | undefined) ?? null;
    } else if (currentUser.homeTownId) {
      const hostTown = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(currentUser.homeTownId),
        { required: false },
      );
      hostTownId = (hostTown?._id as Types.ObjectId | undefined) ?? null;
    } else {
      hostTownId = townId;
    }

    const status = this.determineStatus(startDate, endDate);

    const includedTownIds: Types.ObjectId[] = [];
    if (dto.includedTownIds && Array.isArray(dto.includedTownIds)) {
      for (const rawId of dto.includedTownIds) {
        const includedTown = await this.verify.require(
          this.townModel,
          QueryFilterUtil.townIdentifier(rawId),
          { required: false },
        );
        const resolved = includedTown?._id as Types.ObjectId | undefined;
        if (
          resolved &&
          !resolved.equals(hostTownId) &&
          !includedTownIds.some((id) => id.equals(resolved))
        ) {
          includedTownIds.push(resolved);
        }
      }
    }

    const newActivity = new this.activityModel({
      title: dto.title.trim(),
      activityType: dto.activityType,
      startDate,
      endDate,
      townId,
      notes: dto.notes?.trim(),
      hostTownId,
      includedTownIds,
      status,
      changeHistory: [],
      createdBy: new Types.ObjectId(currentUser.id),
      isDeleted: false,
    });

    const saved = await newActivity.save();
    const result = await this.findById(saved._id.toString());

    const townIdStr = townId.toString();
    const allTownIds = [
      townIdStr,
      ...(includedTownIds || []).map((id) => id.toString()),
    ].filter(Boolean);

    this.eventEmitter.emit(AppEvent.ACTIVITY_CREATED, {
      activityId: saved._id.toString(),
      activityTitle: saved.title,
      hostTownId: (hostTownId ?? townId).toString(),
      includedTownIds: includedTownIds.map((id) => id.toString()),
      scheduledDate: new Date(saved.startDate).toLocaleDateString(),
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies ActivityCreatedEvent);

    return operationResult(result, SuccessCode.ACTIVITY_CREATED);
  }

  /**
   * Update an activity with audit trail for reschedules, relocations, or status changes
   */
  async update(
    id: string,
    dto: UpdateActivityDto,
    currentUser: IAuthUser,
  ): Promise<OperationResult<IActivity>> {
    const activity = await this.findValidActivityById(id);

    const effectiveStatus =
      activity.status === ActivityStatus.CANCELLED
        ? ActivityStatus.CANCELLED
        : this.determineStatus(activity.startDate, activity.endDate);

    if (effectiveStatus === ActivityStatus.COMPLETED) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_ALREADY_COMPLETED);
    }

    // Detect critical changes for audit history
    let dateChanged = false;
    let locationChanged = false;
    let statusChanged = false;
    let typeChanged = false;
    let participantsChanged = false;
    let detailsChanged = false;

    const previousValues: Record<string, any> = {};
    const newValues: Record<string, any> = {};

    if (dto.startDate) {
      const newStart = new Date(dto.startDate);
      if (activity.startDate.toISOString() !== newStart.toISOString()) {
        this.validateActivityDate(newStart);
        dateChanged = true;
        previousValues.startDate = activity.startDate.toISOString();
        newValues.startDate = newStart.toISOString();
        activity.startDate = newStart;
      }
    }

    if (dto.endDate) {
      const newEnd = new Date(dto.endDate);
      if (activity.endDate.toISOString() !== newEnd.toISOString()) {
        dateChanged = true;
        previousValues.endDate = activity.endDate.toISOString();
        newValues.endDate = newEnd.toISOString();
        activity.endDate = newEnd;
      }
    }

    if (activity.endDate < activity.startDate) {
      throw new BadRequestAppException(
        ErrorCode.ACTIVITY_END_DATE_BEFORE_START,
      );
    }

    if (dto.townId) {
      const newTown = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(dto.townId),
        {
          notFoundCode: ErrorCode.ACTIVITY_LOCATION_REQUIRED,
          errorFactory: () =>
            new BadRequestAppException(ErrorCode.ACTIVITY_LOCATION_REQUIRED),
        },
      );
      const newTownId = newTown._id as Types.ObjectId;
      if (activity.townId.toString() !== newTownId.toString()) {
        locationChanged = true;
        previousValues.townId = activity.townId.toString();
        newValues.townId = newTownId.toString();
        activity.townId = newTownId;
      }
    }

    // Handle activity cancellation and reopening
    if (dto.status === ActivityStatus.CANCELLED) {
      if (activity.status !== ActivityStatus.CANCELLED) {
        statusChanged = true;
        previousValues.status = activity.status;
        newValues.status = ActivityStatus.CANCELLED;
        activity.status = ActivityStatus.CANCELLED;
      }
    } else if (activity.status === ActivityStatus.CANCELLED && dto.status) {
      // Reopen cancelled activity
      const restoredStatus = this.determineStatus(
        activity.startDate,
        activity.endDate,
      );
      statusChanged = true;
      previousValues.status = ActivityStatus.CANCELLED;
      newValues.status = restoredStatus;
      activity.status = restoredStatus;
    } else if (activity.status !== ActivityStatus.CANCELLED) {
      const computedStatus = this.determineStatus(
        activity.startDate,
        activity.endDate,
      );
      if (computedStatus !== activity.status) {
        statusChanged = true;
        previousValues.status = activity.status;
        newValues.status = computedStatus;
        activity.status = computedStatus;
      }
    }

    if (dto.title !== undefined) {
      const trimmedTitle = dto.title.trim();
      if (trimmedTitle !== activity.title) {
        detailsChanged = true;
        previousValues.title = activity.title;
        newValues.title = trimmedTitle;
        activity.title = trimmedTitle;
      }
    }

    if (dto.activityType !== undefined) {
      if (dto.activityType !== activity.activityType) {
        typeChanged = true;
        previousValues.activityType = activity.activityType;
        newValues.activityType = dto.activityType;
        activity.activityType = dto.activityType;
      }
    }

    if (dto.notes !== undefined) {
      const trimmedNotes = dto.notes?.trim() || '';
      const existingNotes = activity.notes?.trim() || '';
      if (trimmedNotes !== existingNotes) {
        detailsChanged = true;
        previousValues.notes = activity.notes || '';
        newValues.notes = trimmedNotes;
        activity.notes = trimmedNotes;
      }
    }

    if (dto.includedTownIds !== undefined) {
      const updatedIncludedTownIds: Types.ObjectId[] = [];
      if (Array.isArray(dto.includedTownIds)) {
        for (const rawId of dto.includedTownIds) {
          const includedTown = await this.verify.require(
            this.townModel,
            QueryFilterUtil.townIdentifier(rawId),
            { required: false },
          );
          const resolved = includedTown?._id as Types.ObjectId | undefined;
          if (
            resolved &&
            !resolved.equals(activity.hostTownId) &&
            !updatedIncludedTownIds.some((id) => id.equals(resolved))
          ) {
            updatedIncludedTownIds.push(resolved);
          }
        }
      }

      const prevIds = (activity.includedTownIds || [])
        .map((id) => id.toString())
        .sort();
      const nextIds = updatedIncludedTownIds.map((id) => id.toString()).sort();

      const areParticipantsEqual =
        prevIds.length === nextIds.length &&
        prevIds.every((id, idx) => id === nextIds[idx]);

      if (!areParticipantsEqual) {
        participantsChanged = true;
        previousValues.includedTownIds = prevIds;
        newValues.includedTownIds = nextIds;
        activity.includedTownIds = updatedIncludedTownIds;
      }
    }

    // Push to change history if any audited field changed
    const hasAnyChange =
      dateChanged ||
      locationChanged ||
      statusChanged ||
      typeChanged ||
      participantsChanged ||
      detailsChanged;

    if (hasAnyChange) {
      let changeType = 'UPDATED';
      if (activity.status === ActivityStatus.CANCELLED && statusChanged) {
        changeType = 'CANCELLED';
      } else if (
        previousValues.status === ActivityStatus.CANCELLED &&
        statusChanged
      ) {
        changeType = 'REOPENED';
      } else if (
        dateChanged &&
        !typeChanged &&
        !participantsChanged &&
        !detailsChanged
      ) {
        changeType = 'RESCHEDULED';
      } else if (
        locationChanged &&
        !dateChanged &&
        !typeChanged &&
        !participantsChanged &&
        !detailsChanged
      ) {
        changeType = 'LOCATION_CHANGED';
      } else if (
        typeChanged &&
        !dateChanged &&
        !locationChanged &&
        !participantsChanged &&
        !detailsChanged
      ) {
        changeType = 'TYPE_CHANGED';
      } else if (
        participantsChanged &&
        !dateChanged &&
        !locationChanged &&
        !typeChanged &&
        !detailsChanged
      ) {
        changeType = 'PARTICIPANTS_CHANGED';
      } else if (
        detailsChanged &&
        !dateChanged &&
        !locationChanged &&
        !typeChanged &&
        !participantsChanged
      ) {
        changeType = 'DETAILS_CHANGED';
      } else if (statusChanged) {
        changeType = 'STATUS_CHANGED';
      }

      activity.changeHistory.push({
        changeType,
        changedBy: new Types.ObjectId(currentUser.id),
        changedByName: currentUser.fullName,
        changedAt: new Date(),
        previousValues,
        newValues,
        reason:
          dto.changeReason ||
          `Updated ${changeType.toLowerCase().replace(/_/g, ' ')}`,
      });
    }

    await activity.save();

    const townIdStr =
      activity.townId?._id?.toString() || activity.townId?.toString() || '';
    const allTownIds = [
      townIdStr,
      ...(activity.includedTownIds || []).map((t: any) => t?.toString()),
    ].filter(Boolean);

    // Determine which specific event to emit
    const changedFields: string[] = [];
    if (dateChanged) changedFields.push('date');
    if (locationChanged) changedFields.push('location');
    if (statusChanged) changedFields.push('status');

    if (activity.status === ActivityStatus.CANCELLED) {
      this.eventEmitter.emit(AppEvent.ACTIVITY_CANCELLED, {
        activityId: id,
        activityTitle: activity.title,
        hostTownId: townIdStr,
        includedTownIds: allTownIds.slice(1),
        actorId: currentUser.id,
        actorName: currentUser.fullName,
      } satisfies ActivityCancelledEvent);
    } else if (previousValues.status === ActivityStatus.CANCELLED) {
      this.eventEmitter.emit(AppEvent.ACTIVITY_REOPENED, {
        activityId: id,
        activityTitle: activity.title,
        hostTownId: townIdStr,
        includedTownIds: allTownIds.slice(1),
        actorId: currentUser.id,
        actorName: currentUser.fullName,
      } satisfies ActivityReopenedEvent);
    } else if (activity.status === ActivityStatus.COMPLETED) {
      this.eventEmitter.emit(AppEvent.ACTIVITY_COMPLETED, {
        activityId: id,
        activityTitle: activity.title,
        hostTownId: townIdStr,
        includedTownIds: allTownIds.slice(1),
        actorId: currentUser.id,
        actorName: currentUser.fullName,
      } satisfies ActivityCompletedEvent);
    } else {
      this.eventEmitter.emit(AppEvent.ACTIVITY_UPDATED, {
        activityId: id,
        activityTitle: activity.title,
        hostTownId: townIdStr,
        includedTownIds: allTownIds.slice(1),
        changedFields,
        newDate: dateChanged
          ? new Date(activity.startDate).toLocaleDateString()
          : undefined,
        newLocation: locationChanged
          ? (activity.townId?.toString() ?? undefined)
          : undefined,
        actorId: currentUser.id,
        actorName: currentUser.fullName,
      } satisfies ActivityUpdatedEvent);
    }

    const result = await this.findById(id);
    const successCode =
      activity.status === ActivityStatus.CANCELLED
        ? SuccessCode.ACTIVITY_CANCELLED
        : previousValues.status === ActivityStatus.CANCELLED
          ? SuccessCode.ACTIVITY_REOPENED
          : activity.status === ActivityStatus.COMPLETED
            ? SuccessCode.ACTIVITY_CLOSED
            : SuccessCode.ACTIVITY_UPDATED;

    return operationResult(result, successCode);
  }

  /**
   * Record or update activity attendance with strict start time guard
   */
  /**
   * Soft delete an activity
   */
  async delete(
    id: string,
    currentUser: IAuthUser,
  ): Promise<OperationResult<{ success: boolean }>> {
    const activity = await this.findValidActivityById(id);

    activity.isDeleted = true;
    await activity.save();

    const townIdStr = activity.townId?.toString() || '';
    const allTownIds = [
      townIdStr,
      ...(activity.includedTownIds || []).map((t: any) => t?.toString()),
    ].filter(Boolean);

    this.eventEmitter.emit(AppEvent.ACTIVITY_DELETED, {
      activityId: id,
      activityTitle: activity.title,
      hostTownId: townIdStr,
      includedTownIds: allTownIds.slice(1),
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies ActivityDeletedEvent);

    return operationResult({ success: true }, SuccessCode.ACTIVITY_DELETED);
  }

  private async findById(id: string): Promise<IActivity> {
    const doc = await this.activityModel
      .findOne({ _id: new Types.ObjectId(id), isDeleted: false })
      .populate('townId', 'name code')
      .populate('hostTownId', 'name code')
      .populate('includedTownIds', 'name code')
      .exec();
    if (!doc) {
      throw new NotFoundAppException(ErrorCode.ACTIVITY_NOT_FOUND, { id });
    }
    return this.mapActivity(doc);
  }
}
