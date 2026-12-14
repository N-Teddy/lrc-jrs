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
  createActivity,
  inProgressDates,
} from './helpers';

// The server rejects overlapping activity windows per town — remove all
// test-created activities after each test so later creates never collide.
test.afterEach(async ({ auth, activities }) => {
  await cleanupAllActivities(auth, activities);
});

test.describe('Activities — delete (DELETE /activities/:id)', () => {
  test('soft-deletes an activity and hides it everywhere', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const marker = `E2E Delete ${Date.now().toString(36)}`;
    const activity = await createActivity(activities, ap.accessToken, 'EDA', {
      title: marker,
      ...inProgressDates(),
    });

    const del = await expectSuccessResponse(
      await activities.remove(ap.accessToken, activity.id),
      { successCode: 'SUCCESS_ACTIVITY_DELETED' },
    );
    expect(del.data).toEqual({ success: true });

    // Gone from detail, list, and attendance endpoints.
    await expectAppError(await activities.get(ap.accessToken, activity.id), {
      status: 404,
      errorCode: 'ERR_ACTIVITY_NOT_FOUND',
    });
    const list = await expectSuccessResponse(
      await activities.list(ap.accessToken, { search: marker }),
    );
    expect(list.data.items).toHaveLength(0);
    await expectAppError(
      await activities.getAttendance(ap.accessToken, activity.id),
      { status: 404, errorCode: 'ERR_ACTIVITY_NOT_FOUND' },
    );
    await expectAppError(
      await activities.recordAttendance(ap.accessToken, activity.id, {
        attendees: [],
      }),
      { status: 404, errorCode: 'ERR_ACTIVITY_NOT_FOUND' },
    );

    // Second delete → 404.
    await expectAppError(await activities.remove(ap.accessToken, activity.id), {
      status: 404,
      errorCode: 'ERR_ACTIVITY_NOT_FOUND',
    });
  });

  test('enforces write scope: PC foreign town and MEMBER are rejected', async ({
    api,
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcDla = await loginAs(auth, 'pcDla');
    const memberDla = await loginAs(auth, 'memberDla');
    const yde = await requireTownByCode(api, 'YDE');

    const foreign = await createActivity(activities, ap.accessToken, 'YDE', {
      title: 'E2E Delete Foreign',
      hostTownId: yde.id,
    });
    for (const token of [pcDla.accessToken, memberDla.accessToken]) {
      await expectAppError(await activities.remove(token, foreign.id), {
        status: 403,
        errorCode: 'ERR_FORBIDDEN',
      });
    }

    // PC may delete an activity hosted in its own town.
    const own = await createActivity(activities, ap.accessToken, 'YDE', {
      title: 'E2E Delete Own Host',
      hostTownId: 'DLA',
    });
    await expectSuccessResponse(
      await activities.remove(pcDla.accessToken, own.id),
      {
        successCode: 'SUCCESS_ACTIVITY_DELETED',
      },
    );

    await expectAppError(
      await activities.remove(ap.accessToken, '507f1f77bcf86cd799439011'),
      { status: 404, errorCode: 'ERR_ACTIVITY_NOT_FOUND' },
    );
    await expectAppError(await activities.remove(ap.accessToken, 'bad-id'), {
      // Guard CastError → 500.
      status: 500,
      errorCode: 'ERR_INTERNAL_SERVER',
    });
  });
});
