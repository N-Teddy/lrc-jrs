import {
  expect,
  expectAppError,
  expectPaginationShape,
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
  scheduledDates,
} from './helpers';

// The server rejects overlapping activity windows per town — remove all
// test-created activities after each test so later creates never collide.
test.afterEach(async ({ auth, activities }) => {
  await cleanupAllActivities(auth, activities);
});

test.describe('Activities — query (GET /activities*)', () => {
  test('GET /activities requires authentication', async ({ activities }) => {
    const response = await activities.list(undefined);
    await expectAppError(response, { status: 401 });
  });

  test('lists activities with pagination shape, populated towns and derived status', async ({
    api,
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const marker = `E2E Query ${Date.now().toString(36)}`;
    const town = await requireTownByCode(api, 'DLA');
    const start = scheduledDates(10);
    await createActivity(activities, ap.accessToken, 'DLA', {
      title: `${marker} Alpha`,
      startDate: start.startDate,
      endDate: start.endDate,
    });
    await createActivity(activities, ap.accessToken, 'DLA', {
      title: `${marker} Beta`,
      activityType: 'RECREATIONAL',
      ...inProgressDates(),
    });

    const response = await activities.list(ap.accessToken, {
      search: marker,
      townId: 'DLA',
    });
    const body = await expectSuccessResponse(response);
    expectPaginationShape(body.data);
    expect(body.data.total).toBe(2);
    expect(body.data.items).toHaveLength(2);

    // Sorted by startDate ascending — the in-progress one is earlier.
    const [first, second] = body.data.items;
    expect(new Date(first.startDate).getTime()).toBeLessThanOrEqual(
      new Date(second.startDate).getTime(),
    );

    for (const item of body.data.items) {
      expect(item).toHaveProperty('id');
      expect(item).toHaveProperty('title');
      expect(item).toHaveProperty('activityType');
      expect(item).toHaveProperty('attendanceCount');
      expect(item.attendanceCount).toEqual({
        members: 0,
        guests: 0,
        total: 0,
      });
      expect(item.town).toMatchObject({ id: town.id, code: 'DLA' });
      expect(item.hostTown).toMatchObject({ id: town.id, code: 'DLA' });
      expect(Array.isArray(item.changeHistory)).toBe(true);
      expect(Array.isArray(item.reports)).toBe(true);
    }
    expect(first.status).toBe('IN_PROGRESS');
    expect(second.status).toBe('SCHEDULED');
  });

  test('filters by activityType, status, hostTownId, year/month and search', async ({
    api,
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const marker = `E2E Filter ${Date.now().toString(36)}`;
    const future = scheduledDates(20);
    const past = completedDates();
    const yde = await requireTownByCode(api, 'YDE');

    await createActivity(activities, ap.accessToken, 'EDA', {
      title: `${marker} Meeting`,
      activityType: 'MONTHLY_MEETING',
      ...future,
    });
    await createActivity(activities, ap.accessToken, 'EDA', {
      title: `${marker} Service Day`,
      activityType: 'SERVICE',
      ...past,
      notes: `${marker} notes-only-match`,
    });
    await createActivity(activities, ap.accessToken, 'YDE', {
      title: `${marker} Hosted Elsewhere`,
      hostTownId: yde.id,
      ...scheduledDates(15),
    });

    const byType = await expectSuccessResponse(
      await activities.list(ap.accessToken, {
        search: marker,
        townId: 'EDA',
        activityType: 'SERVICE',
      }),
    );
    expect(byType.data.items).toHaveLength(1);
    expect(byType.data.items[0].activityType).toBe('SERVICE');
    expect(byType.data.items[0].status).toBe('COMPLETED');

    const byStatus = await expectSuccessResponse(
      await activities.list(ap.accessToken, {
        search: marker,
        townId: 'EDA',
        status: 'SCHEDULED',
      }),
    );
    expect(byStatus.data.items.map((i: any) => i.title)).toEqual([
      `${marker} Meeting`,
    ]);

    const byHost = await expectSuccessResponse(
      await activities.list(ap.accessToken, {
        search: marker,
        hostTownId: yde.id,
      }),
    );
    expect(byHost.data.items).toHaveLength(1);
    expect(byHost.data.items[0].hostTown.code).toBe('YDE');

    // Search also matches notes.
    const byNotes = await expectSuccessResponse(
      await activities.list(ap.accessToken, { search: 'notes-only-match' }),
    );
    expect(byNotes.data.items.length).toBeGreaterThanOrEqual(1);

    const futureDate = new Date(future.startDate);
    const byMonth = await expectSuccessResponse(
      await activities.list(ap.accessToken, {
        search: marker,
        townId: 'EDA',
        year: futureDate.getUTCFullYear(),
        month: futureDate.getUTCMonth() + 1,
      }),
    );
    // Every returned item starts inside the target UTC month.
    for (const item of byMonth.data.items) {
      const d = new Date(item.startDate);
      expect(d.getUTCFullYear()).toBe(futureDate.getUTCFullYear());
      expect(d.getUTCMonth() + 1).toBe(futureDate.getUTCMonth() + 1);
    }
    expect(byMonth.data.items.map((i: any) => i.title)).toContain(
      `${marker} Meeting`,
    );
  });

  test('accepts townId as code or ObjectId', async ({ activities, auth }) => {
    const ap = await loginAs(auth, 'ap');
    const created = await createActivity(activities, ap.accessToken, 'DLA');
    const detail = await expectSuccessResponse(
      await activities.get(ap.accessToken, created.id),
    );
    const townObjectId = detail.data.town.id as string;

    const byCode = await expectSuccessResponse(
      await activities.list(ap.accessToken, { townId: 'DLA' }),
    );
    const byId = await expectSuccessResponse(
      await activities.list(ap.accessToken, { townId: townObjectId }),
    );
    expect(byId.data.total).toBe(byCode.data.total);
  });

  test('scopes results per role and enforces member town access', async ({
    api,
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcDla = await loginAs(auth, 'pcDla');
    const memberDla = await loginAs(auth, 'memberDla');
    const marker = `E2E Scope ${Date.now().toString(36)}`;

    // DLA-hosted activity including YDE as participant.
    const yde = await requireTownByCode(api, 'YDE');
    await createActivity(activities, ap.accessToken, 'DLA', {
      title: `${marker} DLA Host`,
      includedTownIds: [yde.id],
    });
    // YDE-hosted activity that includes DLA — visible to DLA members.
    await createActivity(activities, ap.accessToken, 'YDE', {
      title: `${marker} YDE Host Includes DLA`,
      hostTownId: yde.id,
      includedTownIds: ['DLA'],
    });
    // YDE-hosted activity with no DLA participation — invisible to DLA members.
    await createActivity(activities, ap.accessToken, 'YDE', {
      title: `${marker} YDE Only`,
      hostTownId: yde.id,
    });
    // DLA-only activity — invisible to YDE-scoped queries.
    await createActivity(activities, ap.accessToken, 'DLA', {
      title: `${marker} DLA Only`,
    });

    // MEMBER (DLA) scoped to own town: sees DLA-scoped activities only —
    // including the YDE-hosted one that lists DLA as participant.
    const memberList = await expectSuccessResponse(
      await activities.list(memberDla.accessToken, {
        search: marker,
        townId: 'DLA',
      }),
    );
    const memberTitles = memberList.data.items.map((i: any) => i.title);
    expect(memberTitles).toContain(`${marker} DLA Host`);
    expect(memberTitles).toContain(`${marker} YDE Host Includes DLA`);
    expect(memberTitles).toContain(`${marker} DLA Only`);
    expect(memberTitles).not.toContain(`${marker} YDE Only`);

    // MEMBER asking for another town → 403.
    await expectAppError(
      await activities.list(memberDla.accessToken, {
        search: marker,
        townId: 'YDE',
      }),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );

    // PC can read any town.
    const pcCrossTown = await expectSuccessResponse(
      await activities.list(pcDla.accessToken, {
        search: marker,
        townId: 'YDE',
      }),
    );
    const pcTitles = pcCrossTown.data.items.map((i: any) => i.title);
    expect(pcTitles).toContain(`${marker} YDE Only`);
    expect(pcTitles).toContain(`${marker} YDE Host Includes DLA`);
    // 'DLA Host' lists YDE as participant → matches townId=YDE scope.
    expect(pcTitles).toContain(`${marker} DLA Host`);
    expect(pcTitles).not.toContain(`${marker} DLA Only`);

    // PC scoped to own town sees the same $or scope as members.
    const pcHome = await expectSuccessResponse(
      await activities.list(pcDla.accessToken, {
        search: marker,
        townId: 'DLA',
      }),
    );
    expect(pcHome.data.items.map((i: any) => i.title)).toEqual(
      expect.arrayContaining([
        `${marker} DLA Host`,
        `${marker} YDE Host Includes DLA`,
        `${marker} DLA Only`,
      ]),
    );
    expect(pcHome.data.items.map((i: any) => i.title)).not.toContain(
      `${marker} YDE Only`,
    );

    // x-town-id header acts as townId fallback.
    const viaHeader = await expectSuccessResponse(
      await activities.list(
        ap.accessToken,
        { search: marker },
        { 'x-town-id': 'YDE' },
      ),
    );
    expect(viaHeader.data.items.map((i: any) => i.title)).toContain(
      `${marker} YDE Only`,
    );
  });

  test('PC and MEMBER see their home town when no townId is given', async ({
    activities,
    auth,
  }) => {
    const pcDla = await loginAs(auth, 'pcDla');
    const memberDla = await loginAs(auth, 'memberDla');
    for (const token of [pcDla.accessToken, memberDla.accessToken]) {
      const byDefault = await expectSuccessResponse(
        await activities.list(token),
      );
      const home = await expectSuccessResponse(
        await activities.list(token, { townId: 'DLA' }),
      );
      expect(byDefault.data.items).toEqual(home.data.items);
      await expectSuccessResponse(await activities.stats(token));
    }
    // AP without townId sees every town.
    const ap = await loginAs(auth, 'ap');
    await expectSuccessResponse(await activities.list(ap.accessToken));
    await expectSuccessResponse(await activities.stats(ap.accessToken));
  });

  test('AP can query all towns; unknown town ids are rejected', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    for (const townId of ['all', 'national']) {
      await expectSuccessResponse(
        await activities.list(ap.accessToken, { townId }),
      );
    }
    await expectAppError(
      await activities.list(ap.accessToken, { townId: 'NOPE' }),
      { status: 404, errorCode: 'ERR_TOWN_NOT_FOUND' },
    );
  });

  test('rejects invalid query params', async ({ activities, auth }) => {
    const ap = await loginAs(auth, 'ap');
    for (const params of [
      { activityType: 'NOT_A_TYPE' },
      { status: 'NOT_A_STATUS' },
      { year: 1999 },
      { month: 13 },
      { limit: 0 },
      { limit: 101 },
    ]) {
      await expectAppError(await activities.list(ap.accessToken, params), {
        status: 400,
      });
    }
  });

  test('GET /activities/stats returns aggregate metrics scoped by town', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    // EDA is unused elsewhere — deterministic counts.
    await createActivity(activities, ap.accessToken, 'EDA', {
      title: 'E2E Stats Scheduled',
      activityType: 'MONTHLY_MEETING',
      ...scheduledDates(30),
    });
    await createActivity(activities, ap.accessToken, 'EDA', {
      title: 'E2E Stats Completed',
      activityType: 'SERVICE',
      ...completedDates(),
    });

    const response = await activities.stats(ap.accessToken, { townId: 'EDA' });
    const body = await expectSuccessResponse(response);
    const stats = body.data;
    expect(stats.totalActivities).toBeGreaterThanOrEqual(2);
    expect(stats.upcomingCount).toBeGreaterThanOrEqual(1);
    expect(stats.completedCount).toBeGreaterThanOrEqual(1);
    expect(stats.averageAttendees).toBe(0);
    expect(stats.totalGuestsReached).toBe(0);
    for (const type of [
      'MONTHLY_MEETING',
      'RECREATIONAL',
      'SERVICE',
      'CAUSERIE',
      'CONFERENCE',
      'JPO',
      'AG',
    ]) {
      expect(stats.typeBreakdown).toHaveProperty(type);
    }
    expect(stats.typeBreakdown.MONTHLY_MEETING).toBeGreaterThanOrEqual(1);
    expect(stats.typeBreakdown.SERVICE).toBeGreaterThanOrEqual(1);

    // Member scoping: DLA member asking for EDA stats → 403.
    const memberDla = await loginAs(auth, 'memberDla');
    await expectAppError(
      await activities.stats(memberDla.accessToken, { townId: 'EDA' }),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );
    // PC (DLA) may read EDA stats (cross-town read allowed).
    const pcDla = await loginAs(auth, 'pcDla');
    const pcStats = await expectSuccessResponse(
      await activities.stats(pcDla.accessToken, { townId: 'EDA' }),
    );
    expect(pcStats.data.totalActivities).toBe(stats.totalActivities);
  });

  test('GET /activities/:id returns full detail or proper errors', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const memberDla = await loginAs(auth, 'memberDla');
    const created = await createActivity(activities, ap.accessToken, 'DLA', {
      title: 'E2E Detail Activity',
      notes: 'detail notes',
    });

    const detail = await expectSuccessResponse(
      await activities.get(ap.accessToken, created.id),
    );
    const activity = detail.data;
    expect(activity.id).toBe(created.id);
    expect(activity.title).toBe('E2E Detail Activity');
    expect(activity.notes).toBe('detail notes');
    expect(activity.createdBy).toBeTruthy();
    expect(activity).toHaveProperty('isAttendanceLocked');
    expect(activity.status).toBe('SCHEDULED');

    // MEMBER in the host town can read it.
    await expectSuccessResponse(
      await activities.get(memberDla.accessToken, created.id),
    );

    // Unknown / malformed / deleted ids.
    const unknown = '507f1f77bcf86cd799439011';
    await expectAppError(await activities.get(ap.accessToken, unknown), {
      status: 404,
      errorCode: 'ERR_ACTIVITY_NOT_FOUND',
    });
    await expectAppError(await activities.get(ap.accessToken, 'not-an-id'), {
      status: 400,
      errorCode: 'ERR_ACTIVITY_INVALID_ID',
    });

    const doomed = await createActivity(activities, ap.accessToken, 'DLA');
    await expectSuccessResponse(
      await activities.remove(ap.accessToken, doomed.id),
      {
        successCode: 'SUCCESS_ACTIVITY_DELETED',
      },
    );
    await expectAppError(await activities.get(ap.accessToken, doomed.id), {
      status: 404,
      errorCode: 'ERR_ACTIVITY_NOT_FOUND',
    });
  });

  test('GET /activities/:id enforces host-town scope for members', async ({
    api,
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const memberDla = await loginAs(auth, 'memberDla');
    const yde = await requireTownByCode(api, 'YDE');
    const ydeOnly = await createActivity(activities, ap.accessToken, 'YDE', {
      title: 'E2E YDE Private',
      hostTownId: yde.id,
    });

    await expectAppError(
      await activities.get(memberDla.accessToken, ydeOnly.id),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );
  });

  test('a member of an included town reads the activity and its attendance, but cannot change it', async ({
    api,
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const memberDla = await loginAs(auth, 'memberDla');
    const dla = await requireTownByCode(api, 'DLA');
    const yde = await requireTownByCode(api, 'YDE');
    const shared = await createActivity(activities, ap.accessToken, 'YDE', {
      title: 'E2E YDE With DLA',
      hostTownId: yde.id,
      includedTownIds: [dla.id],
      ...inProgressDates(),
    });

    const detail = await expectSuccessResponse(
      await activities.get(memberDla.accessToken, shared.id),
    );
    expect(detail.data.id).toBe(shared.id);
    await expectSuccessResponse(
      await activities.getAttendance(memberDla.accessToken, shared.id),
    );
    // Reading from an included town gives no right to manage the activity.
    await expectAppError(
      await activities.update(memberDla.accessToken, shared.id, {
        notes: 'nope',
      }),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );
  });

  test('GET /activities/member/:memberId/history returns engagement analytics', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const memberDla = await loginAs(auth, 'memberDla');
    const memberId = (memberDla.user as { id: string }).id;

    const activity = await createActivity(activities, ap.accessToken, 'DLA', {
      ...inProgressDates(),
    });
    await expectSuccessResponse(
      await activities.recordAttendance(ap.accessToken, activity.id, {
        attendees: [
          { attendeeType: 'MEMBER', memberId, status: 'PRESENT' },
          {
            attendeeType: 'GUEST',
            guestInfo: { fullName: 'E2E Guest' },
            status: 'PRESENT',
          },
        ],
      }),
      { successCode: 'SUCCESS_ATTENDANCE_RECORDED' },
    );

    const history = await expectSuccessResponse(
      await activities.memberHistory(ap.accessToken, memberId),
    );
    const data = history.data;
    expect(data.memberId).toBe(memberId);
    expect(data.totalAttended).toBeGreaterThanOrEqual(1);
    expect(data.items.length).toBeGreaterThanOrEqual(1);
    const item = data.items.find((i: any) => i.activityId === activity.id);
    expect(item).toBeDefined();
    expect(item.isExternal).toBe(false);
    expect(item.status).toBe('PRESENT');
    expect(data.recentTurnoutRatio).toMatch(/^\d+\/\d+$/);
    expect(data).toHaveProperty('hubAttendanceRate');
    expect(data).toHaveProperty('engagementLevel');
    expect(data).toHaveProperty('visitedHubs');
    expect(Array.isArray(data.visitedHubs)).toBe(true);

    // MEMBER can read own history; reading a YDE member → 403.
    await expectSuccessResponse(
      await activities.memberHistory(memberDla.accessToken, memberId),
    );
    const pcYde = await loginAs(auth, 'pcYde');
    const ydeMemberId = (pcYde.user as { id: string }).id;
    await expectAppError(
      await activities.memberHistory(memberDla.accessToken, ydeMemberId),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );

    // Unknown / malformed member ids.
    await expectAppError(
      await activities.memberHistory(
        ap.accessToken,
        '507f1f77bcf86cd799439011',
      ),
      { status: 404, errorCode: 'ERR_MEMBER_NOT_FOUND' },
    );
    await expectAppError(
      await activities.memberHistory(ap.accessToken, 'bad-id'),
      { status: 400, errorCode: 'ERR_MEMBER_INVALID_ID' },
    );
  });
});
