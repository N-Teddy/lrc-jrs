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
export class ActivityQueryService {
  private readonly logger = new Logger(ActivityQueryService.name);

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
   * List activities with filters, date queries (>= 2026), and pagination
   */
  async findAll(
    query: ActivityQueryDto,
    xTownId?: string,
    currentUser?: IAuthUser,
  ): Promise<IPaginatedActivitiesResponse> {
    const { page, limit, skip } = PaginationUtil.normalize(query);

    const andConditions: any[] = [{ isDeleted: false }];

    // Resolve town scoping: if a specific town is requested via header or query, prioritize it
    let effectiveTownId: Types.ObjectId | null = null;
    const requestedTown = xTownId || query.townId;
    if (
      requestedTown &&
      !['all', 'national'].includes(requestedTown.trim().toLowerCase())
    ) {
      const town = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(requestedTown),
        { required: false },
      );
      effectiveTownId = (town?._id as Types.ObjectId | undefined) ?? null;
    } else if (
      currentUser &&
      currentUser.role !== UserRole.AP &&
      currentUser.homeTownId
    ) {
      const town = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(currentUser.homeTownId),
        { required: false },
      );
      effectiveTownId = (town?._id as Types.ObjectId | undefined) ?? null;
    }

    if (effectiveTownId) {
      andConditions.push({
        $or: [
          { hostTownId: effectiveTownId },
          { townId: effectiveTownId },
          { includedTownIds: effectiveTownId },
        ],
      });
    } else if (
      query.townId &&
      !['all', 'national'].includes(query.townId.trim().toLowerCase())
    ) {
      const town = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(query.townId),
        { required: false },
      );
      const townObjId = town?._id as Types.ObjectId | undefined;
      if (townObjId) andConditions.push({ townId: townObjId });
    }

    if (query.hostTownId) {
      const town = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(query.hostTownId),
        { required: false },
      );
      const hostTownObjId = town?._id as Types.ObjectId | undefined;
      if (hostTownObjId) andConditions.push({ hostTownId: hostTownObjId });
    }

    // Date range filtering
    if (query.year) {
      const targetYear = Number(query.year);
      if (!Number.isNaN(targetYear) && targetYear > 2000) {
        if (query.month) {
          const targetMonth = Math.min(12, Math.max(1, Number(query.month)));
          const { start, end } = DateUtil.utcMonthRange(
            targetYear,
            targetMonth,
          );
          andConditions.push(
            QueryFilterUtil.dateRange('startDate', start, end),
          );
        } else {
          const { start, end } = DateUtil.utcYearRange(targetYear);
          andConditions.push(
            QueryFilterUtil.dateRange('startDate', start, end),
          );
        }
      }
    }

    if (query.activityType) {
      andConditions.push({ activityType: query.activityType });
    }

    if (query.status) {
      const now = new Date();
      if (query.status === ActivityStatus.CANCELLED) {
        andConditions.push({ status: ActivityStatus.CANCELLED });
      } else if (query.status === ActivityStatus.SCHEDULED) {
        andConditions.push({
          status: { $ne: ActivityStatus.CANCELLED },
          startDate: { $gt: now },
        });
      } else if (query.status === ActivityStatus.IN_PROGRESS) {
        andConditions.push({
          status: { $ne: ActivityStatus.CANCELLED },
          startDate: { $lte: now },
          endDate: { $gte: now },
        });
      } else if (query.status === ActivityStatus.COMPLETED) {
        andConditions.push({
          status: { $ne: ActivityStatus.CANCELLED },
          endDate: { $lt: now },
        });
      }
    }

    const searchCondition = QueryFilterUtil.search(query.search, [
      'title',
      'notes',
    ]);
    if (searchCondition) andConditions.push(searchCondition);

    const filter =
      andConditions.length > 1
        ? { $and: andConditions }
        : andConditions[0] || {};

    const [total, activities] = await Promise.all([
      this.activityModel.countDocuments(filter).exec(),
      this.activityModel
        .find(filter)
        .sort({ startDate: 1 })
        .skip(skip)
        .limit(limit)
        .populate('townId', 'name code')
        .populate('hostTownId', 'name code')
        .populate('includedTownIds', 'name code')
        .exec(),
    ]);

    // Gather attendance counts for returned activities
    const activityIds = activities.map((a) => a._id);
    const attendanceRecords = await this.attendanceModel
      .find({ activityId: { $in: activityIds } })
      .exec();

    const attendanceMap = new Map<
      string,
      { members: number; guests: number; total: number }
    >();

    for (const record of attendanceRecords) {
      let members = 0;
      let guests = 0;
      for (const item of record.attendees || []) {
        if (item.status === AttendanceStatus.PRESENT) {
          if (item.attendeeType === AttendeeType.MEMBER) members++;
          else if (item.attendeeType === AttendeeType.GUEST) guests++;
        }
      }
      attendanceMap.set(record.activityId.toString(), {
        members,
        guests,
        total: members + guests,
      });
    }

    const items = activities.map((doc) =>
      this.mapActivity(doc, attendanceMap.get(doc._id.toString())),
    );

    return {
      items,
      ...PaginationUtil.metadata(total, { page, limit }),
    };
  }

  /**
   * Aggregate statistics for activities and attendance metrics
   */
  async findStats(
    townId?: string,
    year?: number,
    month?: number,
    xTownId?: string,
    currentUser?: IAuthUser,
  ): Promise<IActivityStats> {
    const andConditions: any[] = [{ isDeleted: false }];

    let effectiveTownId: Types.ObjectId | null = null;
    const requestedTown = xTownId || townId;
    if (
      requestedTown &&
      !['all', 'national'].includes(requestedTown.trim().toLowerCase())
    ) {
      const town = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(requestedTown),
        { required: false },
      );
      effectiveTownId = (town?._id as Types.ObjectId | undefined) ?? null;
    } else if (
      currentUser &&
      currentUser.role !== UserRole.AP &&
      currentUser.homeTownId
    ) {
      const town = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(currentUser.homeTownId),
        { required: false },
      );
      effectiveTownId = (town?._id as Types.ObjectId | undefined) ?? null;
    }

    if (effectiveTownId) {
      andConditions.push({
        $or: [
          { hostTownId: effectiveTownId },
          { townId: effectiveTownId },
          { includedTownIds: effectiveTownId },
        ],
      });
    }

    if (year) {
      const targetYear = Number(year);
      if (!Number.isNaN(targetYear) && targetYear > 2000) {
        if (month) {
          const targetMonth = Math.min(12, Math.max(1, Number(month)));
          const { start, end } = DateUtil.utcMonthRange(
            targetYear,
            targetMonth,
          );
          andConditions.push(
            QueryFilterUtil.dateRange('startDate', start, end),
          );
        } else {
          const { start, end } = DateUtil.utcYearRange(targetYear);
          andConditions.push(
            QueryFilterUtil.dateRange('startDate', start, end),
          );
        }
      }
    }

    const filter =
      andConditions.length > 1
        ? { $and: andConditions }
        : andConditions[0] || {};

    const activities = await this.activityModel.find(filter).exec();
    const totalActivities = activities.length;

    let upcomingCount = 0;
    let completedCount = 0;

    const typeBreakdown: Record<ActivityType, number> = {
      [ActivityType.MONTHLY_MEETING]: 0,
      [ActivityType.RECREATIONAL]: 0,
      [ActivityType.SERVICE]: 0,
      [ActivityType.CAUSERIE]: 0,
      [ActivityType.CONFERENCE]: 0,
      [ActivityType.JPO]: 0,
      [ActivityType.AG]: 0,
    };

    for (const act of activities) {
      if (typeBreakdown[act.activityType] !== undefined) {
        typeBreakdown[act.activityType]++;
      }
      const effectiveStatus =
        act.status === ActivityStatus.CANCELLED
          ? ActivityStatus.CANCELLED
          : this.determineStatus(act.startDate, act.endDate);

      if (effectiveStatus === ActivityStatus.SCHEDULED) {
        upcomingCount++;
      } else if (effectiveStatus === ActivityStatus.COMPLETED) {
        completedCount++;
      }
    }

    // Attendance stats
    const activityIds = activities.map((a) => a._id);
    const attendanceRecords = await this.attendanceModel
      .find({ activityId: { $in: activityIds } })
      .exec();

    let totalAttendance = 0;
    let totalGuestsReached = 0;

    for (const record of attendanceRecords) {
      for (const item of record.attendees || []) {
        if (item.status === AttendanceStatus.PRESENT) {
          totalAttendance++;
          if (item.attendeeType === AttendeeType.GUEST) {
            totalGuestsReached++;
          }
        }
      }
    }

    const avgAttendanceRate =
      completedCount > 0 ? Math.round(totalAttendance / completedCount) : 0;

    return {
      totalActivities,
      upcomingCount,
      completedCount,
      avgAttendanceRate,
      totalGuestsReached,
      typeBreakdown,
    };
  }

  /**
   * Find single activity by ID
   */
  async findById(id: string): Promise<IActivity> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_INVALID_ID);
    }

    const doc = await this.activityModel
      .findOne({ _id: new Types.ObjectId(id), isDeleted: false })
      .populate('townId', 'name code')
      .populate('hostTownId', 'name code')
      .populate('includedTownIds', 'name code')
      .exec();

    if (!doc) {
      throw new NotFoundAppException(ErrorCode.ACTIVITY_NOT_FOUND, { id });
    }

    const attendance = await this.attendanceModel
      .findOne({ activityId: doc._id })
      .exec();

    let attendanceCounts = { members: 0, guests: 0, total: 0 };
    if (attendance) {
      let members = 0;
      let guests = 0;
      for (const item of attendance.attendees || []) {
        if (item.status === AttendanceStatus.PRESENT) {
          if (item.attendeeType === AttendeeType.MEMBER) members++;
          else if (item.attendeeType === AttendeeType.GUEST) guests++;
        }
      }
      attendanceCounts = { members, guests, total: members + guests };
    }

    return this.mapActivity(doc, attendanceCounts);
  }
  /**
   * Retrieve member attendance history and gathering-based engagement analytics
   */
  async getMemberAttendanceHistory(
    memberId: string,
  ): Promise<IMemberAttendanceHistoryResponse> {
    if (!Types.ObjectId.isValid(memberId)) {
      throw new BadRequestAppException(ErrorCode.MEMBER_INVALID_ID);
    }

    const memberObjectId = new Types.ObjectId(memberId);
    const member = await this._userModel
      .findById(memberObjectId)
      .populate('homeTownId', 'name code')
      .exec();

    if (!member) {
      throw new NotFoundAppException(ErrorCode.MEMBER_NOT_FOUND, {
        id: memberId,
      });
    }

    const memberHomeTownId =
      (member.homeTownId as any)?._id?.toString() ||
      member.homeTownId?.toString() ||
      '';

    // 1. Find all attendance docs containing this member
    const attendanceDocs = await this.attendanceModel
      .find({ 'attendees.memberId': memberObjectId })
      .populate({
        path: 'activityId',
        match: { isDeleted: false },
        populate: [
          { path: 'townId', select: 'name code' },
          { path: 'hostTownId', select: 'name code' },
        ],
      })
      .exec();

    const items: IMemberAttendanceHistoryItem[] = [];
    const visitedHubsMap = new Map<
      string,
      { townId: string; townName: string; townCode: string; visitCount: number }
    >();

    let totalAttended = 0;
    let totalAbsent = 0;
    let externalVisitsCount = 0;
    let hubAttendedCount = 0;

    for (const doc of attendanceDocs) {
      const activity = doc.activityId as any;
      if (!activity) continue;

      const attendee = doc.attendees.find(
        (a) => a.memberId?.toString() === memberId,
      );
      if (!attendee) continue;

      const activityTownId =
        activity.townId?._id?.toString() || activity.townId?.toString() || '';
      const isExternal = Boolean(
        activityTownId &&
          memberHomeTownId &&
          activityTownId !== memberHomeTownId,
      );

      if (attendee.status === AttendanceStatus.PRESENT) {
        totalAttended++;
        if (isExternal) {
          externalVisitsCount++;
          const hubKey = activityTownId;
          const existingHub = visitedHubsMap.get(hubKey);
          if (existingHub) {
            existingHub.visitCount++;
          } else {
            visitedHubsMap.set(hubKey, {
              townId: activityTownId,
              townName: activity.townId?.name || 'External Hub',
              townCode: activity.townId?.code || 'EXT',
              visitCount: 1,
            });
          }
        } else {
          hubAttendedCount++;
        }
      } else if (attendee.status === AttendanceStatus.ABSENT) {
        totalAbsent++;
      }

      items.push({
        id: (doc as any)._id?.toString() || '',
        activityId: activity._id.toString(),
        activityTitle: activity.title,
        activityType: activity.activityType,
        startDate: activity.startDate.toISOString(),
        endDate: activity.endDate.toISOString(),
        venue: activity.venue,
        townId: activityTownId,
        townName: activity.townId?.name || '',
        townCode: activity.townId?.code || '',
        isExternal,
        status: attendee.status,
        checkInTime: attendee.checkInTime
          ? attendee.checkInTime.toISOString()
          : undefined,
      });
    }

    // Sort items by startDate descending (newest first)
    items.sort(
      (a, b) =>
        new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
    );

    // 2. Count total activities held in member's home town up to now
    const hubActivitiesCount = memberHomeTownId
      ? await this.activityModel
          .countDocuments({
            townId: new Types.ObjectId(memberHomeTownId),
            isDeleted: false,
            startDate: { $lte: new Date() },
          })
          .exec()
      : 0;

    const hubAttendanceRate =
      hubActivitiesCount > 0
        ? Math.min(
            100,
            Math.round((hubAttendedCount / hubActivitiesCount) * 100),
          )
        : totalAttended > 0
          ? 100
          : 0;

    // 3. Gathering-based streaks and engagement classification
    let consecutiveAttended = 0;
    let consecutiveMissed = 0;

    for (const item of items) {
      if (item.status === AttendanceStatus.PRESENT) {
        if (consecutiveMissed === 0) {
          consecutiveAttended++;
        } else {
          break;
        }
      } else if (item.status === AttendanceStatus.ABSENT) {
        if (consecutiveAttended === 0) {
          consecutiveMissed++;
        } else {
          break;
        }
      }
    }

    // Calculate recent turnout ratio from last 5 gatherings
    const recentSample = items.slice(0, 5);
    const recentPresentCount = recentSample.filter(
      (it) => it.status === AttendanceStatus.PRESENT,
    ).length;
    const recentTotalCount = recentSample.length;
    const recentTurnoutRatio =
      recentTotalCount > 0
        ? `${recentPresentCount}/${recentTotalCount}`
        : '0/0';

    let engagementLevel: MemberEngagementLevel = 'NEW';
    if (items.length === 0) {
      engagementLevel = 'NEW';
    } else if (consecutiveMissed >= 2) {
      engagementLevel = 'NEEDS_FOLLOW_UP';
    } else {
      const recentRate =
        recentTotalCount > 0
          ? (recentPresentCount / recentTotalCount) * 100
          : 0;
      if (recentRate >= 70) {
        engagementLevel = 'COMMITTED';
      } else if (recentRate >= 40) {
        engagementLevel = 'OCCASIONAL';
      } else {
        engagementLevel = 'IRREGULAR';
      }
    }

    return {
      memberId,
      totalAttended,
      totalAbsent,
      hubActivitiesCount,
      hubAttendanceRate,
      externalVisitsCount,
      consecutiveAttended,
      consecutiveMissed,
      engagementLevel,
      recentTurnoutRatio,
      visitedHubs: Array.from(visitedHubsMap.values()),
      items,
    };
  }

  /**
   * Finalize and lock attendance for an activity
   */
}
