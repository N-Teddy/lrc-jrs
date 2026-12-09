import {
  type ActivitiesClient,
  buildActivityPayload,
  expectSuccessResponse,
} from '../../src/fixtures';
import type { ActivityPayloadOverrides } from '../../src/platform/data-builders';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

export interface ActivityDates {
  startDate: string;
  endDate: string;
}

/** Future window → derived status SCHEDULED. */
export function scheduledDates(offsetDays = 7): ActivityDates {
  const start = Date.now() + offsetDays * DAY_MS;
  return {
    startDate: new Date(start).toISOString(),
    endDate: new Date(start + 3 * HOUR_MS).toISOString(),
  };
}

/** Window spanning now → derived status IN_PROGRESS. */
export function inProgressDates(): ActivityDates {
  const now = Date.now();
  return {
    startDate: new Date(now - HOUR_MS).toISOString(),
    endDate: new Date(now + 2 * HOUR_MS).toISOString(),
  };
}

/** Window fully in the past (within the 14-day grace) → COMPLETED. */
export function completedDates(): ActivityDates {
  const now = Date.now();
  return {
    startDate: new Date(now - 3 * DAY_MS).toISOString(),
    endDate: new Date(now - 2 * DAY_MS).toISOString(),
  };
}

/** First day of the month before last — always outside the grace window. */
export function rejectedPastMonthStart(): string {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1),
  ).toISOString();
}

export interface TownSummary {
  id: string;
  name: string;
  code: string;
}

export interface CreatedActivity {
  id: string;
  title: string;
  activityType: string;
  status: string;
  startDate: string;
  endDate: string;
  townId: string;
  hostTownId: string;
  town?: TownSummary;
  hostTown?: TownSummary;
  includedTownIds: string[];
  includedTowns?: TownSummary[];
  attendanceCount: { members: number; guests: number; total: number };
  isAttendanceLocked: boolean;
  changeHistory: Array<Record<string, unknown>>;
  reports: Array<Record<string, unknown>>;
  report?: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * Creates an activity through the real API. Expects 201
 * SUCCESS_ACTIVITY_CREATED and returns the mapped activity.
 */
export async function createActivity(
  activities: ActivitiesClient,
  token: string,
  townId: string,
  overrides: ActivityPayloadOverrides = {},
): Promise<CreatedActivity> {
  const dates =
    overrides.startDate || overrides.endDate
      ? {
          startDate: overrides.startDate ?? scheduledDates().startDate,
          endDate:
            overrides.endDate ??
            new Date(
              new Date(
                overrides.startDate ?? scheduledDates().startDate,
              ).getTime() +
                3 * HOUR_MS,
            ).toISOString(),
        }
      : scheduledDates();
  const response = await activities.create(
    token,
    buildActivityPayload(townId, { ...dates, ...overrides }),
  );
  const body = await expectSuccessResponse(response, {
    status: 201,
    successCode: 'SUCCESS_ACTIVITY_CREATED',
  });
  return body.data as CreatedActivity;
}
