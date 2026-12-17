import {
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
  scheduledDates,
} from './helpers';

// The server rejects overlapping activity windows per town — remove all
// test-created activities after each test so later creates never collide.
test.afterEach(async ({ auth, activities }) => {
  await cleanupAllActivities(auth, activities);
});

test.describe('Activities — update (PATCH /activities/:id)', () => {
  test('updates fields and records categorized change history', async ({
    api,
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const yde = await requireTownByCode(api, 'YDE');

    const activity = await createActivity(activities, ap.accessToken, 'EDA', {
      title: 'E2E Update Base',
      activityType: 'RECREATIONAL',
      notes: 'old notes',
      ...scheduledDates(20),
    });
    const newStart = scheduledDates(25);

    const response = await activities.update(ap.accessToken, activity.id, {
      title: 'E2E Update Renamed',
      activityType: 'SERVICE',
      notes: 'new notes',
      startDate: newStart.startDate,
      endDate: newStart.endDate,
      townId: yde.id,
      includedTownIds: [yde.id],
      changeReason: 'E2E audit reason',
    });
    const body = await expectSuccessResponse(response, {
      successCode: 'SUCCESS_ACTIVITY_UPDATED',
    });
    const updated = body.data;
    expect(updated.title).toBe('E2E Update Renamed');
    expect(updated.activityType).toBe('SERVICE');
    expect(updated.notes).toBe('new notes');
    expect(updated.town.code).toBe('YDE');
    // Host town is EDA, so YDE is kept as a participant.
    expect(updated.includedTownIds).toContain(yde.id);

    // All changes in one PATCH merge into a SINGLE changeHistory entry.
    const logs = updated.changeHistory as Array<Record<string, any>>;
    expect(logs).toHaveLength(1);
    const last = logs[0];
    expect(last.changedByName).toBeTruthy();
    expect(last.reason).toBe('E2E audit reason');
    // date+location+type+participants+details all changed → no single-category
    // rule matches → fallback 'UPDATED'.
    expect(last.changeType).toBe('UPDATED');
    expect(last.previousValues.title).toBe('E2E Update Base');
    expect(last.newValues.title).toBe('E2E Update Renamed');
  });

  test('classifies LOCATION_CHANGED, PARTICIPANTS_CHANGED and DETAILS_CHANGED', async ({
    api,
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const yde = await requireTownByCode(api, 'YDE');
    const baf = await requireTownByCode(api, 'BAF');

    const base = await createActivity(activities, ap.accessToken, 'EDA', {
      title: 'E2E Classify Base',
      ...scheduledDates(22),
    });

    // Location only → LOCATION_CHANGED.
    let res = await expectSuccessResponse(
      await activities.update(ap.accessToken, base.id, { townId: yde.id }),
      { successCode: 'SUCCESS_ACTIVITY_UPDATED' },
    );
    expect((res.data.changeHistory.at(-1) as any).changeType).toBe(
      'LOCATION_CHANGED',
    );

    // Participants only → PARTICIPANTS_CHANGED.
    res = await expectSuccessResponse(
      await activities.update(ap.accessToken, base.id, {
        includedTownIds: [baf.id],
      }),
      { successCode: 'SUCCESS_ACTIVITY_UPDATED' },
    );
    expect((res.data.changeHistory.at(-1) as any).changeType).toBe(
      'PARTICIPANTS_CHANGED',
    );

    // Details only → DETAILS_CHANGED.
    res = await expectSuccessResponse(
      await activities.update(ap.accessToken, base.id, {
        title: 'E2E Classify Renamed',
      }),
      { successCode: 'SUCCESS_ACTIVITY_UPDATED' },
    );
    expect((res.data.changeHistory.at(-1) as any).changeType).toBe(
      'DETAILS_CHANGED',
    );

    // Type only → TYPE_CHANGED.
    res = await expectSuccessResponse(
      await activities.update(ap.accessToken, base.id, {
        activityType: 'JPO',
      }),
      { successCode: 'SUCCESS_ACTIVITY_UPDATED' },
    );
    expect((res.data.changeHistory.at(-1) as any).changeType).toBe(
      'TYPE_CHANGED',
    );

    // No-op update → no new history entry.
    const before = res.data.changeHistory.length;
    res = await expectSuccessResponse(
      await activities.update(ap.accessToken, base.id, {
        title: 'E2E Classify Renamed',
      }),
      { successCode: 'SUCCESS_ACTIVITY_UPDATED' },
    );
    expect(res.data.changeHistory).toHaveLength(before);
  });

  test.describe('status lifecycle', () => {
    test('cancel → stays cancelled → reopen', async ({ activities, auth }) => {
      const ap = await loginAs(auth, 'ap');
      const activity = await createActivity(activities, ap.accessToken, 'EDA', {
        title: 'E2E Lifecycle',
        ...scheduledDates(18),
      });

      // Cancel.
      let res = await expectSuccessResponse(
        await activities.update(ap.accessToken, activity.id, {
          status: 'CANCELLED',
          changeReason: 'E2E cancel reason',
        }),
        { successCode: 'SUCCESS_ACTIVITY_CANCELLED' },
      );
      expect(res.data.status).toBe('CANCELLED');
      const cancelLog = res.data.changeHistory.at(-1) as any;
      expect(cancelLog.changeType).toBe('CANCELLED');
      expect(cancelLog.reason).toBe('E2E cancel reason');

      // Patch without status → stays CANCELLED (still reports CANCELLED).
      res = await expectSuccessResponse(
        await activities.update(ap.accessToken, activity.id, {
          notes: 'note on cancelled',
        }),
        { successCode: 'SUCCESS_ACTIVITY_CANCELLED' },
      );
      expect(res.data.status).toBe('CANCELLED');
      expect(res.data.notes).toBe('note on cancelled');

      // Reopen with explicit status → derived from dates (future → SCHEDULED).
      res = await expectSuccessResponse(
        await activities.update(ap.accessToken, activity.id, {
          status: 'SCHEDULED',
        }),
        { successCode: 'SUCCESS_ACTIVITY_REOPENED' },
      );
      expect(res.data.status).toBe('SCHEDULED');
      expect((res.data.changeHistory.at(-1) as any).changeType).toBe(
        'REOPENED',
      );
    });

    test('update that moves endDate into the past closes the activity', async ({
      activities,
      auth,
    }) => {
      const ap = await loginAs(auth, 'ap');
      const activity = await createActivity(activities, ap.accessToken, 'EDA', {
        title: 'E2E Auto Close',
        ...scheduledDates(11),
      });
      const past = completedDates();
      const res = await expectSuccessResponse(
        await activities.update(ap.accessToken, activity.id, {
          startDate: past.startDate,
          endDate: past.endDate,
        }),
        { successCode: 'SUCCESS_ACTIVITY_CLOSED' },
      );
      expect(res.data.status).toBe('COMPLETED');
    });

    test('cannot update an activity whose endDate already passed', async ({
      activities,
      auth,
    }) => {
      const ap = await loginAs(auth, 'ap');
      const activity = await createActivity(activities, ap.accessToken, 'EDA', {
        title: 'E2E Immutable',
        ...completedDates(),
      });
      await expectAppError(
        await activities.update(ap.accessToken, activity.id, {
          title: 'E2E Should Fail',
        }),
        { status: 400, errorCode: 'ERR_ACTIVITY_ALREADY_COMPLETED' },
      );
    });
  });

  test('an edit made from an older version is refused; cancel and restore need none', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcDla = await loginAs(auth, 'pcDla');
    const activity = await createActivity(activities, ap.accessToken, 'DLA', {
      title: 'E2E Version Conflict',
    });
    const loaded = activity.editVersion as number;
    expect(typeof loaded).toBe('number');

    const first = await expectSuccessResponse(
      await activities.update(ap.accessToken, activity.id, {
        title: 'E2E Version First',
        expectedVersion: loaded,
      }),
    );
    expect(first.data.editVersion).toBe(loaded + 1);

    // The second person still has the form from before the first save.
    await expectAppError(
      await activities.update(pcDla.accessToken, activity.id, {
        title: 'E2E Version Second',
        expectedVersion: loaded,
      }),
      { status: 409, errorCode: 'ERR_ACTIVITY_VERSION_CONFLICT' },
    );
    const current = await expectSuccessResponse(
      await activities.get(ap.accessToken, activity.id),
    );
    expect(current.data.title).toBe('E2E Version First');

    // Two saves from the same version at the same moment: one wins.
    const racing = await Promise.all(
      ['E2E Race A', 'E2E Race B'].map((title) =>
        activities.update(ap.accessToken, activity.id, {
          title,
          expectedVersion: loaded + 1,
        }),
      ),
    );
    expect(racing.map((response) => response.status()).sort()).toEqual([
      200, 409,
    ]);

    await expectSuccessResponse(
      await activities.update(ap.accessToken, activity.id, {
        status: 'CANCELLED',
      }),
      { successCode: 'SUCCESS_ACTIVITY_CANCELLED' },
    );
    await expectSuccessResponse(
      await activities.update(ap.accessToken, activity.id, {
        status: 'SCHEDULED',
      }),
    );
  });

  test('refuses an end at the very moment of the start', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const activity = await createActivity(activities, ap.accessToken, 'DLA', {
      title: 'E2E Zero Length',
    });
    await expectAppError(
      await activities.update(ap.accessToken, activity.id, {
        endDate: activity.startDate,
      }),
      { status: 400, errorCode: 'ERR_ACTIVITY_END_DATE_BEFORE_START' },
    );
  });

  test('enforces resource-based town scope for PC and MEMBER', async ({
    api,
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcDla = await loginAs(auth, 'pcDla');
    const memberDla = await loginAs(auth, 'memberDla');
    const yde = await requireTownByCode(api, 'YDE');

    // DLA-hosted but located in YDE — PC(DLA) may update (host town wins).
    const hostedDla = await createActivity(activities, ap.accessToken, 'YDE', {
      title: 'E2E PC Scope Host',
      hostTownId: 'DLA',
    });
    await expectSuccessResponse(
      await activities.update(pcDla.accessToken, hostedDla.id, {
        notes: 'pc update ok',
      }),
      { successCode: 'SUCCESS_ACTIVITY_UPDATED' },
    );

    // YDE-hosted activity → PC(DLA) and MEMBER(DLA) → 403.
    const hostedYde = await createActivity(activities, ap.accessToken, 'YDE', {
      title: 'E2E PC Scope Foreign',
      hostTownId: yde.id,
    });
    for (const token of [pcDla.accessToken, memberDla.accessToken]) {
      await expectAppError(
        await activities.update(token, hostedYde.id, { notes: 'nope' }),
        { status: 403, errorCode: 'ERR_FORBIDDEN' },
      );
    }

    // Unknown / malformed ids.
    await expectAppError(
      await activities.update(ap.accessToken, '507f1f77bcf86cd799439011', {
        notes: 'x',
      }),
      { status: 404, errorCode: 'ERR_ACTIVITY_NOT_FOUND' },
    );
    await expectAppError(
      await activities.update(ap.accessToken, 'bad-id', { notes: 'x' }),
      { status: 400, errorCode: 'ERR_ACTIVITY_INVALID_ID' },
    );
  });
});
