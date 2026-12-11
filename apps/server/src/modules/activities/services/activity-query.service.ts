import {
  ActivityStatus,
  ActivityType,
  AttendanceStatus,
  AttendeeType,
  DateUtil,
  ErrorCode,
  type IActivity,
  type IActivityStats,
  type IAuthUser,
  type IMemberAttendanceHistoryItem,
  type IMemberAttendanceHistoryResponse,
  type IPaginatedActivitiesResponse,
  type MemberEngagementLevel,
  PaginationUtil,
  UserRole,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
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
import type { ActivityQueryDto } from '../dto';
import { ActivityHelper } from '../helpers/activity.helper';

@Injectable()
export class ActivityQueryService {
  constructor(
    @InjectModel(Activity.name)
    private readonly activityModel: Model<ActivityDocument>,
    @InjectModel(Attendance.name)
    private readonly attendanceModel: Model<AttendanceDocument>,
    @InjectModel(Town.name)
    private readonly townModel: Model<TownDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly verify: VerificationService,
    private readonly activityHelper: ActivityHelper,
  ) {}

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
    const effectiveTownId = await this.resolveEffectiveTownId(
      xTownId || query.townId,
      currentUser,
    );

    if (effectiveTownId) {
      this.pushTownScopeFilter(andConditions, effectiveTownId);
    } else if (query.townId && !this.isAggregateTown(query.townId)) {
      const townObjId = await this.resolveTownObjectId(query.townId);
      if (townObjId) andConditions.push({ townId: townObjId });
    }

    if (query.hostTownId) {
      const hostTownObjId = await this.resolveTownObjectId(query.hostTownId);
      if (hostTownObjId) andConditions.push({ hostTownId: hostTownObjId });
    }

    // Date range filtering
    this.pushDateRangeFilter(andConditions, query.year, query.month);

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

    const filter = this.buildAndFilter(andConditions);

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
        .lean()
        .exec(),
    ]);

    // Gather attendance counts for returned activities
    const activityIds = activities.map((a) => a._id);
    const attendanceRecords = await this.attendanceModel
      .find({ activityId: { $in: activityIds } })
      .select('activityId attendees.attendeeType attendees.status')
      .lean()
      .exec();

    const attendanceMap = new Map<
      string,
      { members: number; guests: number; total: number }
    >();

    for (const record of attendanceRecords) {
      attendanceMap.set(
        record.activityId.toString(),
        this.activityHelper.countPresentByType(record.attendees),
      );
    }

    const items = activities.map((doc) =>
      this.activityHelper.mapActivity(
        doc,
        attendanceMap.get(doc._id.toString()),
      ),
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

    const effectiveTownId = await this.resolveEffectiveTownId(
      xTownId || townId,
      currentUser,
    );

    if (effectiveTownId) {
      this.pushTownScopeFilter(andConditions, effectiveTownId);
    }

    this.pushDateRangeFilter(andConditions, year, month);

    const filter = this.buildAndFilter(andConditions);

    const typeBreakdown: Record<ActivityType, number> = {
      [ActivityType.MONTHLY_MEETING]: 0,
      [ActivityType.RECREATIONAL]: 0,
      [ActivityType.SERVICE]: 0,
      [ActivityType.CAUSERIE]: 0,
      [ActivityType.CONFERENCE]: 0,
      [ActivityType.JPO]: 0,
      [ActivityType.AG]: 0,
    };
    const now = new Date();
    const grouped = await this.activityModel
      .aggregate([
        { $match: filter },
        {
          $group: {
            _id: '$activityType',
            count: { $sum: 1 },
            ids: { $push: '$_id' },
            upcoming: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ['$status', ActivityStatus.CANCELLED] },
                      { $gt: ['$startDate', now] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            completed: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ['$status', ActivityStatus.CANCELLED] },
                      { $lt: ['$endDate', now] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ])
      .exec();
    const totalActivities = grouped.reduce((sum, row) => sum + row.count, 0);
    const upcomingCount = grouped.reduce((sum, row) => sum + row.upcoming, 0);
    const completedCount = grouped.reduce((sum, row) => sum + row.completed, 0);
    const activityIds = grouped.flatMap((row) => row.ids as Types.ObjectId[]);
    for (const row of grouped)
      if (typeBreakdown[row._id as ActivityType] !== undefined)
        typeBreakdown[row._id as ActivityType] = row.count;

    const [attendanceStats] = activityIds.length
      ? await this.attendanceModel
          .aggregate([
            { $match: { activityId: { $in: activityIds } } },
            { $unwind: '$attendees' },
            { $match: { 'attendees.status': AttendanceStatus.PRESENT } },
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                guests: {
                  $sum: {
                    $cond: [
                      { $eq: ['$attendees.attendeeType', AttendeeType.GUEST] },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
          ])
          .exec()
      : [];
    const totalAttendance = attendanceStats?.total ?? 0;
    const totalGuestsReached = attendanceStats?.guests ?? 0;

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
    const doc = await this.verify.requireById(this.activityModel, id, {
      notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
      invalidIdCode: ErrorCode.ACTIVITY_INVALID_ID,
      filter: { isDeleted: false },
    });
    await doc.populate([
      { path: 'townId', select: 'name code' },
      { path: 'hostTownId', select: 'name code' },
      { path: 'includedTownIds', select: 'name code' },
    ]);

    const attendance = await this.attendanceModel
      .findOne({ activityId: doc._id })
      .exec();

    return this.activityHelper.mapActivity(
      doc,
      attendance
        ? this.activityHelper.countPresentByType(attendance.attendees)
        : undefined,
    );
  }
  /**
   * Retrieve member attendance history and gathering-based engagement analytics
   */
  async getMemberAttendanceHistory(
    memberId: string,
  ): Promise<IMemberAttendanceHistoryResponse> {
    const member = await this.verify.requireById(this.userModel, memberId, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
      invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
    });
    await member.populate('homeTownId', 'name code');
    const memberObjectId = member._id as Types.ObjectId;

    const memberHomeTownId = this.activityHelper.resolveTownIdString(
      member.homeTownId,
    );

    // 1. Find all attendance docs containing this member
    const historyFilter = { 'attendees.memberId': memberObjectId };
    const [attendanceDocs, totalRecords] = await Promise.all([
      this.attendanceModel
        .find(historyFilter)
        .sort({ recordedAt: -1 })
        .limit(500)
        .populate({
          path: 'activityId',
          match: { isDeleted: false },
          populate: [
            { path: 'townId', select: 'name code' },
            { path: 'hostTownId', select: 'name code' },
          ],
        })
        .exec(),
      this.attendanceModel.countDocuments(historyFilter).exec(),
    ]);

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

      const activityTownId = this.activityHelper.resolveTownIdString(
        activity.townId,
      );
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
        id: doc._id.toString(),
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
      totalRecords,
      isTruncated: totalRecords > attendanceDocs.length,
      items,
    };
  }

  private isAggregateTown(value?: string): boolean {
    return ['all', 'national'].includes((value ?? '').trim().toLowerCase());
  }

  private async resolveTownObjectId(
    id?: string,
  ): Promise<Types.ObjectId | null> {
    if (!id || this.isAggregateTown(id)) return null;
    const town = await this.verify.require(
      this.townModel,
      QueryFilterUtil.townIdentifier(id),
      { required: false },
    );
    return (town?._id as Types.ObjectId | undefined) ?? null;
  }

  private async resolveEffectiveTownId(
    requestedTown: string | undefined,
    currentUser?: IAuthUser,
  ): Promise<Types.ObjectId | null> {
    if (requestedTown && !this.isAggregateTown(requestedTown)) {
      return this.resolveTownObjectId(requestedTown);
    }
    if (
      currentUser &&
      currentUser.role !== UserRole.AP &&
      currentUser.homeTownId
    ) {
      return this.resolveTownObjectId(currentUser.homeTownId);
    }
    return null;
  }

  private pushTownScopeFilter(
    andConditions: any[],
    townId: Types.ObjectId,
  ): void {
    andConditions.push({
      $or: [
        { hostTownId: townId },
        { townId: townId },
        { includedTownIds: townId },
      ],
    });
  }

  private pushDateRangeFilter(
    andConditions: any[],
    year?: number,
    month?: number,
  ): void {
    const targetYear = Number(year);
    if (Number.isNaN(targetYear) || targetYear <= 2000) return;
    if (month) {
      const targetMonth = Math.min(12, Math.max(1, Number(month)));
      const { start, end } = DateUtil.utcMonthRange(targetYear, targetMonth);
      andConditions.push(QueryFilterUtil.dateRange('startDate', start, end));
    } else {
      const { start, end } = DateUtil.utcYearRange(targetYear);
      andConditions.push(QueryFilterUtil.dateRange('startDate', start, end));
    }
  }

  private buildAndFilter(andConditions: any[]): Record<string, unknown> {
    return andConditions.length > 1
      ? { $and: andConditions }
      : andConditions[0] || {};
  }
}
