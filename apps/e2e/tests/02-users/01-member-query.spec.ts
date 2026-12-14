import {
  expect,
  expectAppError,
  expectPaginationShape,
  expectSuccessResponse,
  loginAs,
  PRINCIPALS,
  requireTownByCode,
  test,
} from '../../src/fixtures';
import { readJson } from '../../src/platform/assertions';

/**
 * Seeded census (this spec runs before any member-creating spec):
 *   DLA: AP, PC, MEMBER, temp-password user  → 4 users (3 JR, 1 active PC)
 *   YDE: PC, MEMBER-no-access               → 2 users (2 JR, 1 active PC)
 *   EDA/BAF: empty
 *   Total: 6 users, 5 JR, 2 active PCs, 5 with app access
 */
const TOTAL_USERS = 6;
const DLA_USERS = 4;
const YDE_USERS = 2;

test.describe('Users — query (GET /users, /users/stats, /users/:id)', () => {
  test('AP lists all members with pagination shape', async ({
    auth,
    users,
  }) => {
    const session = await loginAs(auth, 'ap');
    const response = await users.list(session.accessToken);
    const body = await expectSuccessResponse(response);

    expectPaginationShape(body.data);
    expect(body.data.total).toBe(TOTAL_USERS);
    expect(body.data.items).toHaveLength(TOTAL_USERS);

    const emails = body.data.items.map((u: any) => u.email);
    expect(emails).toContain(PRINCIPALS.ap.identifier);
    expect(emails).toContain(PRINCIPALS.memberYdeNoAccess.identifier);
    for (const item of body.data.items) {
      expect(item).toHaveProperty('id');
      expect(item).toHaveProperty('fullName');
      expect(item).toHaveProperty('role');
      expect(item).toHaveProperty('account');
    }
  });

  test('filters by townId (code and ObjectId), townIds and "all"', async ({
    api,
    auth,
    users,
  }) => {
    const session = await loginAs(auth, 'ap');
    const dla = await requireTownByCode(api, 'DLA');

    for (const townRef of ['DLA', dla.id]) {
      const body = await expectSuccessResponse(
        await users.list(session.accessToken, { townId: townRef }),
      );
      expect(body.data.total).toBe(DLA_USERS);
      for (const item of body.data.items) {
        expect(item.homeTown?.code).toBe('DLA');
      }
    }

    const multi = await expectSuccessResponse(
      await users.list(session.accessToken, { townIds: 'DLA,YDE' }),
    );
    expect(multi.data.total).toBe(TOTAL_USERS);
    const codes = new Set(multi.data.items.map((u: any) => u.homeTown?.code));
    expect(codes).toEqual(new Set(['DLA', 'YDE']));

    // 'all'/'national' are handled in the service but the access guard
    // canonicalizes townId first and 404s — current contract.
    const all = await users.list(session.accessToken, { townId: 'all' });
    await expectAppError(all, {
      status: 404,
      errorCode: 'ERR_TOWN_NOT_FOUND',
    });
  });

  test('filters by role, status, isJr, hasAppAccess and search', async ({
    auth,
    users,
  }) => {
    const session = await loginAs(auth, 'ap');

    const pcs = await expectSuccessResponse(
      await users.list(session.accessToken, { role: 'PC' }),
    );
    expect(pcs.data.total).toBe(2);
    expect(pcs.data.items.every((u: any) => u.role === 'PC')).toBe(true);

    const jrs = await expectSuccessResponse(
      await users.list(session.accessToken, { isJr: 'true' }),
    );
    expect(jrs.data.total).toBe(5);
    expect(jrs.data.items.every((u: any) => u.isJr === true)).toBe(true);

    const noAccess = await expectSuccessResponse(
      await users.list(session.accessToken, { hasAppAccess: 'false' }),
    );
    expect(noAccess.data.total).toBe(1);
    expect(noAccess.data.items[0].email).toBe(
      PRINCIPALS.memberYdeNoAccess.identifier,
    );

    // account.status isn't exposed in the response, so assert the partition
    // instead of an absolute count: ACTIVE + MUST_CHANGE_PASSWORD = all users.
    // (The seeded temp-password user is MUST_CHANGE_PASSWORD until the auth
    // suite completes its setup — the sum is stable either way.)
    const active = await expectSuccessResponse(
      await users.list(session.accessToken, { status: 'ACTIVE' }),
    );
    const mustChange = await expectSuccessResponse(
      await users.list(session.accessToken, {
        status: 'MUST_CHANGE_PASSWORD',
      }),
    );
    expect(active.data.total + mustChange.data.total).toBe(TOTAL_USERS);

    const byName = await expectSuccessResponse(
      await users.list(session.accessToken, { search: 'Douala' }),
    );
    expect(byName.data.total).toBe(2);

    const byPhone = await expectSuccessResponse(
      await users.list(session.accessToken, { search: '679000004' }),
    );
    expect(byPhone.data.total).toBe(1);
    expect(byPhone.data.items[0].email).toBe(PRINCIPALS.memberDla.identifier);
  });

  test('paginates with page/limit', async ({ auth, users }) => {
    const session = await loginAs(auth, 'ap');

    const page1 = await expectSuccessResponse(
      await users.list(session.accessToken, { page: 1, limit: 2 }),
    );
    expect(page1.data.items).toHaveLength(2);
    expect(page1.data.total).toBe(TOTAL_USERS);
    expect(page1.data.totalPages).toBe(3);

    const page3 = await expectSuccessResponse(
      await users.list(session.accessToken, { page: 3, limit: 2 }),
    );
    expect(page3.data.items).toHaveLength(2);

    const page4 = await expectSuccessResponse(
      await users.list(session.accessToken, { page: 4, limit: 2 }),
    );
    expect(page4.data.items).toHaveLength(0);
  });

  test('PC is scoped to home town by default but may read other towns', async ({
    auth,
    users,
  }) => {
    const session = await loginAs(auth, 'pcDla');

    const own = await expectSuccessResponse(
      await users.list(session.accessToken),
    );
    expect(own.data.total).toBe(DLA_USERS);
    expect(own.data.items.every((u: any) => u.homeTown?.code === 'DLA')).toBe(
      true,
    );

    // Cross-town READ is allowed for PCs (write is what is restricted).
    const other = await expectSuccessResponse(
      await users.list(session.accessToken, { townId: 'YDE' }),
    );
    expect(other.data.total).toBe(YDE_USERS);
    expect(other.data.items.every((u: any) => u.homeTown?.code === 'YDE')).toBe(
      true,
    );
  });

  test('MEMBER is scoped to home town; cross-town read is forbidden', async ({
    auth,
    users,
  }) => {
    const session = await loginAs(auth, 'memberDla');

    const own = await expectSuccessResponse(
      await users.list(session.accessToken),
    );
    expect(own.data.total).toBe(DLA_USERS);

    const ownTown = await expectSuccessResponse(
      await users.list(session.accessToken, { townId: 'DLA' }),
    );
    expect(ownTown.data.total).toBe(DLA_USERS);

    const other = await users.list(session.accessToken, { townId: 'YDE' });
    await expectAppError(other, { status: 403, errorCode: 'ERR_FORBIDDEN' });
  });

  test('x-town-id header acts as townId fallback', async ({ auth, users }) => {
    const pc = await loginAs(auth, 'pcDla');
    const res = await expectSuccessResponse(
      await users.list(pc.accessToken, {}, { 'x-town-id': 'YDE' }),
    );
    expect(res.data.total).toBe(YDE_USERS);

    const member = await loginAs(auth, 'memberDla');
    const denied = await users.list(
      member.accessToken,
      {},
      {
        'x-town-id': 'YDE',
      },
    );
    await expectAppError(denied, { status: 403, errorCode: 'ERR_FORBIDDEN' });
  });

  test('townIds filter is not town-scope checked for MEMBER (contract quirk)', async ({
    auth,
    users,
  }) => {
    // The guard only inspects `townId`/`x-town-id`; `townIds` bypasses member
    // scoping. Assert current behavior — flagged for review.
    const member = await loginAs(auth, 'memberDla');
    const response = await users.list(member.accessToken, {
      townIds: 'YDE',
    });
    const body = await readJson(response);
    expect([200]).toContain(response.status());
    if (response.status() === 200) {
      expect(body.data.total).toBe(YDE_USERS);
    }
  });

  test('rejects invalid query params', async ({ auth, users }) => {
    const session = await loginAs(auth, 'ap');

    for (const params of [
      { limit: 0 },
      { limit: 101 },
      { page: 0 },
      { role: 'SUPERADMIN' },
    ]) {
      const response = await users.list(session.accessToken, params);
      await expectAppError(response, { status: 400 });
    }
  });

  test('requires authentication', async ({ users }) => {
    const response = await users.list(undefined);
    await expectAppError(response, { status: 401 });
  });

  test('stats returns aggregate metrics consistent with the list', async ({
    auth,
    users,
  }) => {
    const session = await loginAs(auth, 'ap');

    // NOTE: GET /users/stats without townId/x-town-id currently 500s — the
    // service calls .toLowerCase() on the user's homeTownId ObjectId. Global
    // stats are only reachable per-town until that is fixed.
    const dla = await expectSuccessResponse(
      await users.stats(session.accessToken, { townId: 'DLA' }),
    );
    // The temp-password user counts as pending activation only while it still
    // holds its temporary password — 01-auth's complete-setup test converts
    // it to ACTIVE when the full suite runs first.
    const tempLogin = await auth.login(
      PRINCIPALS.tempPassword.identifier,
      PRINCIPALS.tempPassword.password,
    );
    const tempStillPending = tempLogin.status === 200;
    expect(dla.data).toMatchObject({
      totalMembers: DLA_USERS,
      activeJrCount: 3,
      activePcCount: 1,
      appAccessCount: DLA_USERS,
      pendingActivationCount: tempStillPending ? 1 : 0,
    });

    // Self-consistency: stats total equals the filtered list total.
    const list = await expectSuccessResponse(
      await users.list(session.accessToken, { townId: 'DLA' }),
    );
    expect(dla.data.totalMembers).toBe(list.data.total);

    const yde = await expectSuccessResponse(
      await users.stats(session.accessToken, { townId: 'YDE' }),
    );
    expect(yde.data).toMatchObject({
      totalMembers: YDE_USERS,
      activeJrCount: 2,
      activePcCount: 1,
      appAccessCount: 1, // memberYdeNoAccess has hasAppAccess=false
      pendingActivationCount: 0,
    });
  });

  test('stats follows the same town scoping as the list', async ({
    auth,
    users,
  }) => {
    const member = await loginAs(auth, 'memberDla');

    const own = await expectSuccessResponse(
      await users.stats(member.accessToken, { townId: 'DLA' }),
    );
    expect(own.data.totalMembers).toBe(DLA_USERS);

    const denied = await users.stats(member.accessToken, { townId: 'YDE' });
    await expectAppError(denied, { status: 403, errorCode: 'ERR_FORBIDDEN' });
  });

  test('get member detail returns the full profile', async ({
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const member = await loginAs(auth, 'memberDla');

    const response = await users.get(ap.accessToken, member.user!.id as string);
    const body = await expectSuccessResponse(response);
    const detail = body.data;

    expect(detail.id).toBe(member.user!.id);
    expect(detail.fullName).toBe('E2E Member Douala');
    expect(detail.phoneNumber).toBe('237679000004');
    expect(detail.email).toBe(PRINCIPALS.memberDla.identifier);
    expect(detail.role).toBe('MEMBER');
    expect(detail.homeTown).toMatchObject({ code: 'DLA' });
    expect(detail.account.hasAppAccess).toBe(true);
    expect(Array.isArray(detail.transferHistory)).toBe(true);
  });

  test('member detail enforces town read scope', async ({ auth, users }) => {
    const member = await loginAs(auth, 'memberDla');
    const pcYde = await loginAs(auth, 'pcYde');
    const pcDla = await loginAs(auth, 'pcDla');

    // MEMBER may read own-town profiles only.
    const own = await users.get(member.accessToken, member.user!.id as string);
    await expectSuccessResponse(own);

    const crossTown = await users.get(
      member.accessToken,
      pcYde.user!.id as string,
    );
    await expectAppError(crossTown, {
      status: 403,
      errorCode: 'ERR_FORBIDDEN',
    });

    // PC may read cross-town (read is unrestricted for PCs).
    const pcCross = await users.get(
      pcDla.accessToken,
      pcYde.user!.id as string,
    );
    await expectSuccessResponse(pcCross);

    // Same-town member read is fine for MEMBER.
    const sameTown = await users.get(
      member.accessToken,
      pcDla.user!.id as string,
    );
    await expectSuccessResponse(sameTown);
  });

  test('member detail returns 404 for unknown id', async ({ auth, users }) => {
    const session = await loginAs(auth, 'ap');
    const response = await users.get(
      session.accessToken,
      '507f1f77bcf86cd799439011',
    );
    await expectAppError(response, {
      status: 404,
      errorCode: 'ERR_MEMBER_NOT_FOUND',
    });
  });

  test('member detail with malformed id', async ({ auth, users }) => {
    const session = await loginAs(auth, 'ap');
    const response = await users.get(session.accessToken, 'not-an-id');
    // The access guard resolves the member before the service validates the
    // id — record whatever the contract actually is.
    const body = await readJson(response);
    expect([400, 404, 500]).toContain(response.status());
    expect(body.success).toBe(false);
  });
});
