import {
  ActivityStatus,
  DateUtil,
  type IDashboardOverviewDto,
  UserRole,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { AuthorizedTownScope } from '../../../core/access/access-policy.types';
import { scopeTownIds } from '../../../core/access/town-access.policy';
import {
  Activity,
  type ActivityDocument,
  Attendance,
  type AttendanceDocument,
  IntakeStatus,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { NOT_REVOKED_FILTER } from '../../../shared/account-access.util';
import { APPROVED_MEMBER_FILTER } from '../../../shared/approved-member-filter';
import {
  activityStatus,
  activityStatusFilter,
} from '../../activities/helpers/activity-status.util';
import { activityTownFilter } from '../../activities/helpers/activity-town.util';
import { countPresentByType } from '../../activities/helpers/attendance-count.util';
import { BirthdayReminderService } from '../../users/services/birthday-reminder.service';
import { TransferLedgerService } from '../../users/services/transfer-ledger.service';
import {
  activityTypeDistribution,
  demographics,
  spotlight,
  summarizeTurnouts,
  type Turnout,
} from '../dashboard-metrics.util';

const RECENT_TRANSFERS_LIMIT = 4;

export interface DashboardQueryParams {
  period?: 'month' | 'quarter' | 'year';
  year?: number;
  month?: number;
}

/** The month, quarter or year to report on: the current one by default. */
function periodRange(
  { period = 'month', year, month }: DashboardQueryParams,
  now: Date,
): { start: Date; end: Date } {
  const targetYear = year || now.getFullYear();
  const targetMonth = month || now.getMonth() + 1;
  if (period === 'month')
    return DateUtil.utcMonthRange(targetYear, targetMonth);
  if (period === 'quarter') {
    const firstMonth = Math.floor((targetMonth - 1) / 3) * 3;
    return {
      start: new Date(Date.UTC(targetYear, firstMonth, 1)),
      end: new Date(Date.UTC(targetYear, firstMonth + 3, 1)),
    };
  }
  return DateUtil.utcYearRange(targetYear);
}

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    @InjectModel(Activity.name)
    private readonly activityModel: Model<ActivityDocument>,
    @InjectModel(Attendance.name)
    private readonly attendanceModel: Model<AttendanceDocument>,
    private readonly birthdays: BirthdayReminderService,
    private readonly ledger: TransferLedgerService,
  ) {}

  /** Everything the dashboard shows, for the towns in `scope`. */
  async getOverview(
    params: DashboardQueryParams,
    scope: AuthorizedTownScope,
  ): Promise<IDashboardOverviewDto> {
    const townIds = scopeTownIds(scope);
    const activityTowns = townIds ? activityTownFilter(townIds) : {};
    const homeTown = townIds ? { homeTownId: { $in: townIds } } : {};
    const now = DateUtil.now();
    const { start, end } = periodRange(params, now);
    // Only the host town has to close an activity.
    const toClose = {
      isDeleted: false,
      ...activityStatusFilter(ActivityStatus.COMPLETED, now),
      ...(townIds ? { hostTownId: { $in: townIds } } : {}),
    };

    const [
      members,
      activities,
      nextActivity,
      pendingIntakesCount,
      unsealedAttendanceCount,
      missingReportsCount,
      birthdays,
      recentTransfers,
    ] = await Promise.all([
      this.userModel
        .find({
          ...NOT_REVOKED_FILTER,
          ...APPROVED_MEMBER_FILTER,
          ...homeTown,
        })
        .select('gender dateOfBirth isJr role')
        .lean()
        .exec(),
      this.activityModel
        .find({
          isDeleted: false,
          startDate: { $gte: start, $lt: end },
          ...activityTowns,
        })
        .sort({ startDate: -1 })
        .lean()
        .exec(),
      this.activityModel
        .findOne({
          isDeleted: false,
          ...activityStatusFilter(ActivityStatus.SCHEDULED, now),
          ...activityTowns,
        })
        .sort({ startDate: 1 })
        .populate('hostTownId', 'name code')
        .lean()
        .exec(),
      this.userModel
        .countDocuments({
          ...homeTown,
          intakeStatus: IntakeStatus.PENDING_REVIEW,
        })
        .exec(),
      this.activityModel
        .countDocuments({ ...toClose, isAttendanceLocked: { $ne: true } })
        .exec(),
      this.activityModel
        .countDocuments({ ...toClose, reports: { $size: 0 } })
        .exec(),
      this.birthdays.getUpcomingBirthdays(townIds, now.getMonth() + 1, now),
      this.ledger.recent(townIds, RECENT_TRANSFERS_LIMIT),
    ]);

    const withStatus = (status: ActivityStatus) =>
      activities.filter((item) => activityStatus(item, now) === status);
    const completed = withStatus(ActivityStatus.COMPLETED);
    const { attendanceTrend, recentActivities, ...attendance } =
      summarizeTurnouts(await this.turnouts(completed), members.length, now);

    return {
      kpis: {
        totalMembers: members.length,
        activeJrCount: members.filter((member) => member.isJr).length,
        activePcCount: members.filter(({ role }) => role === UserRole.PC)
          .length,
        ...attendance,
        upcomingActivitiesCount: withStatus(ActivityStatus.SCHEDULED).length,
        completedActivitiesCount: completed.length,
      },
      attendanceTrend,
      upcomingActivity: nextActivity ? spotlight(nextActivity, now) : undefined,
      demographics: demographics(members),
      activityTypeDistribution: activityTypeDistribution(activities),
      upcomingBirthdays: birthdays.upcomingBirthdays,
      hasBirthdayToday: birthdays.hasBirthdayToday,
      todayCelebrants: birthdays.todayCelebrants,
      recentActivities,
      operationalAlerts: {
        pendingIntakesCount,
        unsealedAttendanceCount,
        missingReportsCount,
        recentTransfersCount: recentTransfers.length,
      },
      recentTransfers,
    };
  }

  /** Adds who came to each of these activities. */
  private async turnouts(
    activities: Array<Turnout['activity']>,
  ): Promise<Turnout[]> {
    const rosters = await this.attendanceModel
      .find({ activityId: { $in: activities.map(({ _id }) => _id) } })
      .select('activityId attendees.attendeeType attendees.status')
      .lean()
      .exec();
    const rosterOf = new Map(
      rosters.map((roster) => [String(roster.activityId), roster]),
    );
    return activities.map((activity) => ({
      activity,
      present: countPresentByType(
        rosterOf.get(String(activity._id))?.attendees,
      ),
    }));
  }
}
