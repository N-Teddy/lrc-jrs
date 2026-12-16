import {
  ActivityType,
  calculateAge,
  type IActivityTypeDistribution,
  type IAttendanceTrendPoint,
  type IDemographicsStats,
  type IRecentActivitySummary,
  type IUpcomingActivitySpotlight,
} from '@jrs/shared';
import type { Types } from 'mongoose';
import { toTownSummary } from '../../core/utils/town-summary.util';
import type { Activity, User } from '../../database/schemas';
import { activityStatus } from '../activities/helpers/activity-status.util';
import { emptyActivityTypeCounts } from '../activities/helpers/activity-type.util';
import type { AttendanceCounts } from '../activities/helpers/attendance-count.util';

/** How many recent activities the attendance trend shows. */
const TREND_LENGTH = 5;
const RECENT_ACTIVITIES_LENGTH = 4;

type Stored<T> = T & { _id: Types.ObjectId };

/** A finished activity with the people who came. */
export interface Turnout {
  activity: Stored<Activity>;
  present: AttendanceCounts;
}

/** A share of `whole` as a whole percentage; 0 when there is nothing. */
const percent = (part: number, whole: number): number =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;

/** Members can leave after an activity, so turnout could pass 100%. */
const turnoutRate = (present: number, totalMembers: number): number =>
  Math.min(100, percent(present, totalMembers));

/** Totals and lists about finished activities, given newest first. */
export function summarizeTurnouts(
  turnouts: readonly Turnout[],
  totalMembers: number,
  now: Date,
) {
  let members = 0;
  let guests = 0;
  for (const { present } of turnouts) {
    members += present.members;
    guests += present.guests;
  }
  return {
    averageAttendanceRate: turnouts.length
      ? turnoutRate(members / turnouts.length, totalMembers)
      : 0,
    totalGuestsReached: guests,
    guestAttendanceRate: percent(guests, members + guests),
    // Oldest first, to read from left to right.
    attendanceTrend: turnouts
      .slice(0, TREND_LENGTH)
      .map(
        ({ activity, present }): IAttendanceTrendPoint => ({
          activityId: String(activity._id),
          title: activity.title,
          date: activity.startDate.toISOString(),
          activityType: activity.activityType,
          membersPresent: present.members,
          guestsPresent: present.guests,
          totalPresent: present.total,
          turnoutRate: turnoutRate(present.members, totalMembers),
        }),
      )
      .reverse(),
    recentActivities: turnouts.slice(0, RECENT_ACTIVITIES_LENGTH).map(
      ({ activity, present }): IRecentActivitySummary => ({
        id: String(activity._id),
        title: activity.title,
        activityType: activity.activityType,
        startDate: activity.startDate.toISOString(),
        endDate: activity.endDate.toISOString(),
        status: activityStatus(activity, now),
        turnoutRate: turnoutRate(present.members, totalMembers),
        totalPresent: present.total,
        hasReport: Boolean(activity.reports?.length),
        isAttendanceLocked: Boolean(activity.isAttendanceLocked),
      }),
    ),
  };
}

export function activityTypeDistribution(
  activities: readonly Activity[],
): IActivityTypeDistribution[] {
  const counts = emptyActivityTypeCounts();
  for (const { activityType } of activities) {
    if (activityType in counts) counts[activityType]++;
  }
  return Object.values(ActivityType).map((type) => ({
    type,
    count: counts[type],
    percentage: percent(counts[type], activities.length),
  }));
}

export function demographics(
  members: ReadonlyArray<Pick<User, 'gender' | 'dateOfBirth'>>,
): IDemographicsStats {
  const ageBrackets = {
    junior18to21: 0,
    core22to25: 0,
    senior26to30: 0,
    mentors30Plus: 0,
  };
  let maleCount = 0;
  let femaleCount = 0;
  for (const { gender, dateOfBirth } of members) {
    if (gender === 'MALE') maleCount++;
    else if (gender === 'FEMALE') femaleCount++;

    if (!dateOfBirth) continue;
    const age = calculateAge(dateOfBirth);
    if (age < 22) ageBrackets.junior18to21++;
    else if (age <= 25) ageBrackets.core22to25++;
    else if (age <= 30) ageBrackets.senior26to30++;
    else ageBrackets.mentors30Plus++;
  }
  const withGender = maleCount + femaleCount;
  return {
    maleCount,
    femaleCount,
    malePercentage: percent(maleCount, withGender),
    femalePercentage: percent(femaleCount, withGender),
    unspecifiedGenderCount: members.length - withGender,
    ageBrackets,
  };
}

/** The next activity, with how long there is left. */
export function spotlight(
  activity: Stored<Activity>,
  now: Date,
): IUpcomingActivitySpotlight {
  const { startDate } = activity;
  const hoursUntil = Math.max(
    0,
    Math.round((startDate.getTime() - now.getTime()) / 3_600_000),
  );
  return {
    id: String(activity._id),
    title: activity.title,
    activityType: activity.activityType,
    startDate: startDate.toISOString(),
    endDate: activity.endDate.toISOString(),
    locationVenue: activity.locationVenue,
    hostTownName: toTownSummary(activity.hostTownId)?.name ?? 'Pôle local',
    daysUntil: Math.floor(hoursUntil / 24),
    hoursUntil,
    isToday:
      startDate.toISOString().slice(0, 10) === now.toISOString().slice(0, 10),
  };
}
