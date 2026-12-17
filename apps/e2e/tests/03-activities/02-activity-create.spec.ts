import {
  buildActivityPayload,
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  requireTownByCode,
  test,
} from '../../src/fixtures';
import {
  cleanupAllActivities,
  completedDates,
  createActivity,
  inProgressDates,
  rejectedPastMonthStart,
  scheduledDates,
} from './helpers';

// The server rejects overlapping activity windows per town — remove all
// test-created activities after each test so later creates never collide.
test.afterEach(async ({ auth, activities }) => {
  await cleanupAllActivities(auth, activities);
});

test.describe('Activities — create (POST /activities)', () => {
  test('AP creates a scheduled activity with derived status and defaults', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const dates = scheduledDates(12);
    const response = await activities.create(
      ap.accessToken,
      buildActivityPayload('DLA', {
        title: 'E2E Create Scheduled',
        notes: '  agenda notes  ',
        ...dates,
      }),
    );
    const body = await expectSuccessResponse(response, {
      status: 201,
      successCode: 'SUCCESS_ACTIVITY_CREATED',
    });
    const activity = body.data;
    expect(activity.title).toBe('E2E Create Scheduled');
    expect(activity.notes).toBe('agenda notes');
    expect(activity.status).toBe('SCHEDULED');
    expect(activity.activityType).toBe('MONTHLY_MEETING');
    expect(activity.town.code).toBe('DLA');
    expect(activity.hostTown.code).toBe('DLA');
    expect(activity.createdBy).toBeTruthy();
    expect(activity.changeHistory).toEqual([]);
    expect(activity.attendanceCount).toEqual({
      members: 0,
      guests: 0,
      total: 0,
    });
  });

  test('derives IN_PROGRESS and COMPLETED status from dates', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const live = await createActivity(activities, ap.accessToken, 'EDA', {
      title: 'E2E Live Now',
      ...inProgressDates(),
    });
    expect(live.status).toBe('IN_PROGRESS');

    const done = await createActivity(activities, ap.accessToken, 'EDA', {
      title: 'E2E Already Done',
      ...completedDates(),
    });
    expect(done.status).toBe('COMPLETED');
  });

  test('ignores the status field — status is always derived from dates', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const activity = await createActivity(activities, ap.accessToken, 'EDA', {
      title: 'E2E Status Ignored',
      status: 'CANCELLED',
      ...scheduledDates(9),
    });
    expect(activity.status).toBe('SCHEDULED');
  });

  test('defaults endDate to startDate + 3 hours', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const start = scheduledDates(14).startDate;
    const response = await activities.create(
      ap.accessToken,
      buildActivityPayload('EDA', { startDate: start }),
    );
    const body = await expectSuccessResponse(response, { status: 201 });
    const diff =
      new Date(body.data.endDate).getTime() -
      new Date(body.data.startDate).getTime();
    expect(diff).toBe(3 * 3_600_000);
  });

  test('rejects endDate before startDate', async ({ activities, auth }) => {
    const ap = await loginAs(auth, 'ap');
    const start = scheduledDates(16);
    await expectAppError(
      await activities.create(
        ap.accessToken,
        buildActivityPayload('EDA', {
          startDate: start.endDate,
          endDate: start.startDate,
        }),
      ),
      { status: 400, errorCode: 'ERR_ACTIVITY_END_DATE_BEFORE_START' },
    );
    // Ending when it starts is no activity either.
    await expectAppError(
      await activities.create(
        ap.accessToken,
        buildActivityPayload('EDA', {
          startDate: start.startDate,
          endDate: start.startDate,
        }),
      ),
      { status: 400, errorCode: 'ERR_ACTIVITY_END_DATE_BEFORE_START' },
    );
  });

  test('two activities created at the same moment in the same slot: only one is kept', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcDla = await loginAs(auth, 'pcDla');
    const slot = scheduledDates(18);
    const responses = await Promise.all(
      [ap.accessToken, pcDla.accessToken, ap.accessToken].map((token, index) =>
        activities.create(
          token,
          buildActivityPayload('DLA', {
            title: `E2E Parallel ${index}`,
            ...slot,
          }),
        ),
      ),
    );
    const statuses = responses.map((response) => response.status());
    expect(statuses.filter((status) => status === 201)).toHaveLength(1);
    for (const response of responses) {
      if (response.status() === 201) continue;
      await expectAppError(response, {
        status: 400,
        errorCode: 'ERR_ACTIVITY_OVERLAPPING',
      });
    }
  });

  test('enforces the >=2026 and no-past-months date rules', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    await expectAppError(
      await activities.create(
        ap.accessToken,
        buildActivityPayload('EDA', {
          startDate: '2025-06-01T10:00:00.000Z',
          endDate: '2025-06-01T13:00:00.000Z',
        }),
      ),
      { status: 400, errorCode: 'ERR_ACTIVITY_MIN_YEAR' },
    );
    await expectAppError(
      await activities.create(
        ap.accessToken,
        buildActivityPayload('EDA', {
          startDate: rejectedPastMonthStart(),
        }),
      ),
      { status: 400, errorCode: 'ERR_ACTIVITY_INVALID_DATE' },
    );
  });

  test('unknown townId → 400; unknown hostTownId → 404 from the guard', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    await expectAppError(
      await activities.create(
        ap.accessToken,
        buildActivityPayload('NOPE', { hostTownId: 'DLA' }),
      ),
      { status: 400, errorCode: 'ERR_ACTIVITY_LOCATION_REQUIRED' },
    );
    // The guard looks up the host town to check access, before the service runs.
    await expectAppError(
      await activities.create(
        ap.accessToken,
        buildActivityPayload('DLA', { hostTownId: 'NOPE' }),
      ),
      { status: 404, errorCode: 'ERR_TOWN_NOT_FOUND' },
    );
  });

  test('resolves includedTownIds: drops the host town, refuses unknown ids', async ({
    api,
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const yde = await requireTownByCode(api, 'YDE');
    const baf = await requireTownByCode(api, 'BAF');
    const activity = await createActivity(activities, ap.accessToken, 'DLA', {
      title: 'E2E Included Towns',
      includedTownIds: [yde.id, 'DLA', baf.id, yde.id],
    });
    // YDE + BAF kept (deduped); host town DLA dropped.
    expect(new Set(activity.includedTownIds)).toEqual(
      new Set([yde.id, baf.id]),
    );
    expect(activity.includedTownIds).toHaveLength(2);
    expect(activity.includedTowns?.map((t: any) => t.code).sort()).toEqual([
      'BAF',
      'YDE',
    ]);

    await expectAppError(
      await activities.create(
        ap.accessToken,
        buildActivityPayload('DLA', { includedTownIds: [yde.id, 'bogus-id'] }),
      ),
      { status: 400, errorCode: 'ERR_TOWN_NOT_FOUND' },
    );
  });

  test('accepts town codes as well as ObjectIds', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const byCode = await createActivity(activities, ap.accessToken, 'BAF');
    expect(byCode.town?.code).toBe('BAF');
    const detail = await expectSuccessResponse(
      await activities.get(ap.accessToken, byCode.id),
    );
    const byId = await createActivity(
      activities,
      ap.accessToken,
      detail.data.town.id,
      { hostTownId: detail.data.town.id },
    );
    expect(byId.town?.code).toBe('BAF');
  });

  test('PC can only create activities hosted by their own town', async ({
    activities,
    auth,
  }) => {
    const pcDla = await loginAs(auth, 'pcDla');
    // Their own town may meet somewhere else.
    const locatedElsewhere = await createActivity(
      activities,
      pcDla.accessToken,
      'YDE',
      { title: 'E2E PC Located Elsewhere', hostTownId: 'DLA' },
    );
    expect(locatedElsewhere.town?.code).toBe('YDE');
    expect(locatedElsewhere.hostTown?.code).toBe('DLA');

    // Another town's activity → 403, even when it takes place in their town.
    await expectAppError(
      await activities.create(
        pcDla.accessToken,
        buildActivityPayload('DLA', { hostTownId: 'YDE' }),
      ),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );
  });

  test('MEMBER cannot create activities; unauthenticated gets 401', async ({
    activities,
    auth,
  }) => {
    const memberDla = await loginAs(auth, 'memberDla');
    await expectAppError(
      await activities.create(
        memberDla.accessToken,
        buildActivityPayload('DLA'),
      ),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );
    await expectAppError(
      await activities.create(undefined, buildActivityPayload('DLA')),
      { status: 401 },
    );
  });

  test('rejects invalid payloads and unknown fields', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const valid = buildActivityPayload('EDA');
    for (const payload of [
      { ...valid, title: '' },
      { ...valid, title: undefined },
      { ...valid, activityType: 'NOT_A_TYPE' },
      { ...valid, startDate: 'not-a-date' },
      { ...valid, townId: undefined },
      { ...valid, hostTownId: undefined },
      { ...valid, includedTownIds: 'DLA' },
      { ...valid, hackerField: 'x' },
    ]) {
      await expectAppError(await activities.create(ap.accessToken, payload), {
        status: 400,
      });
    }
  });
});
