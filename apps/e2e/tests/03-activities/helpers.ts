import {
  type ActivitiesClient,
  type AuthClient,
  buildActivityPayload,
  expectSuccessResponse,
  loginAs,
  readJson,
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

let defaultSlot = 0;

/**
 * Default dates for createActivity: a unique future slot per call so
 * activities created in the same test never trip ERR_ACTIVITY_OVERLAPPING
 * (the server rejects overlapping windows that share a town).
 */
function uniqueDefaultDates(): ActivityDates {
  defaultSlot += 1;
  const start = Date.now() + (21 + defaultSlot) * DAY_MS;
  return {
    startDate: new Date(start).toISOString(),
    endDate: new Date(start + 3 * HOUR_MS).toISOString(),
  };
}

let cachedApToken: string | undefined;

/**
 * Deletes every activity in the database. The E2E seed creates towns and
 * users only, so anything listed is test-created. Call from test.afterEach —
 * the server's overlap check (added after the suite was written) makes
 * leftover activities collide with later creates.
 */
export async function cleanupAllActivities(
  auth: AuthClient,
  activities: ActivitiesClient,
): Promise<void> {
  cachedApToken ??= (await loginAs(auth, 'ap')).accessToken;
  // Re-fetch page 1 until empty — deletions shift pagination.
  for (let i = 0; i < 10; i++) {
    const response = await activities.list(cachedApToken, {
      limit: 100,
      page: 1,
    });
    const body = await readJson(response);
    const items: CreatedActivity[] = body?.data?.items ?? [];
    if (items.length === 0) return;
    for (const item of items) {
      // The server refuses to delete an activity whose attendance is locked.
      if (item.isAttendanceLocked) {
        await activities.unlockAttendance(cachedApToken, item.id);
      }
      await activities.remove(cachedApToken, item.id).catch(() => {});
    }
  }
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
      : uniqueDefaultDates();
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
