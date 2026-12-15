import {
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  requireTownByCode,
  test,
} from '../../src/fixtures';
import { createMember } from './helpers';

test.describe('Users — town transfer (POST /users/:id/transfer)', () => {
  test('AP transfers a member to another town with history', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const dla = await requireTownByCode(api, 'DLA');
    const yde = await requireTownByCode(api, 'YDE');
    const member = await createMember(users, ap.accessToken, {
      homeTownId: dla.id,
    });

    const response = await users.transfer(ap.accessToken, member.id, {
      toTownId: yde.id,
      reason: 'E2E relocation',
    });
    const body = await expectSuccessResponse(response, {
      status: 201,
      successCode: 'SUCCESS_TOWN_TRANSFERRED',
    });
    expect(body.data.homeTownId).toBe(yde.id);

    // Transfer history records the move.
    const history = body.data.transferHistory as Array<{
      fromTownId: string;
      toTownId: string;
      reason?: string;
    }>;
    expect(history.length).toBeGreaterThan(0);
    const last = history[history.length - 1];
    expect(last.fromTownId).toBe(dla.id);
    expect(last.toTownId).toBe(yde.id);
    expect(last.reason).toBe('E2E relocation');
  });

  test('transferred member appears in the new town listing', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const dla = await requireTownByCode(api, 'DLA');
    const baf = await requireTownByCode(api, 'BAF');
    const member = await createMember(users, ap.accessToken, {
      homeTownId: dla.id,
    });

    await expectSuccessResponse(
      await users.transfer(ap.accessToken, member.id, {
        toTownId: baf.id,
      }),
      { status: 201, successCode: 'SUCCESS_TOWN_TRANSFERRED' },
    );

    const phoneDigits = member.phoneNumber.replace(/\D/g, '');
    const inBaf = await users.list(ap.accessToken, {
      townId: 'BAF',
      search: phoneDigits,
    });
    const bafBody = await expectSuccessResponse(inBaf);
    expect(
      (bafBody.data.items as Array<{ id: string }>).some(
        (i) => i.id === member.id,
      ),
    ).toBe(true);

    const inDla = await users.list(ap.accessToken, {
      townId: 'DLA',
      search: phoneDigits,
    });
    const dlaBody = await expectSuccessResponse(inDla);
    expect(
      (dlaBody.data.items as Array<{ id: string }>).some(
        (i) => i.id === member.id,
      ),
    ).toBe(false);
  });

  test('rejects transfer to the same town', async ({ api, auth, users }) => {
    const ap = await loginAs(auth, 'ap');
    const dla = await requireTownByCode(api, 'DLA');
    const member = await createMember(users, ap.accessToken, {
      homeTownId: dla.id,
    });

    const response = await users.transfer(ap.accessToken, member.id, {
      toTownId: dla.id,
    });
    await expectAppError(response, {
      status: 400,
      errorCode: 'ERR_TRANSFER_SAME_TOWN',
    });
  });

  test('rejects unknown member and unknown destination town', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const yde = await requireTownByCode(api, 'YDE');

    const unknownMember = await users.transfer(
      ap.accessToken,
      '507f1f77bcf86cd799439011',
      { toTownId: yde.id },
    );
    await expectAppError(unknownMember, {
      status: 404,
      errorCode: 'ERR_MEMBER_NOT_FOUND',
    });

    const member = await createMember(users, ap.accessToken, {
      homeTownId: yde.id,
    });
    const unknownTown = await users.transfer(ap.accessToken, member.id, {
      toTownId: '507f1f77bcf86cd799439099',
    });
    await expectAppError(unknownTown, {
      status: 404,
      errorCode: 'ERR_TOWN_NOT_FOUND',
    });
  });

  test('PC can transfer own-town members but not foreign-town', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pc = await loginAs(auth, 'pcDla');
    const dla = await requireTownByCode(api, 'DLA');
    const yde = await requireTownByCode(api, 'YDE');
    const baf = await requireTownByCode(api, 'BAF');

    const dlaMember = await createMember(users, ap.accessToken, {
      homeTownId: dla.id,
    });
    const ydeMember = await createMember(users, ap.accessToken, {
      homeTownId: yde.id,
    });

    // Own-town member: allowed.
    const own = await users.transfer(pc.accessToken, dlaMember.id, {
      toTownId: baf.id,
    });
    await expectSuccessResponse(own, {
      status: 201,
      successCode: 'SUCCESS_TOWN_TRANSFERRED',
    });

    // Foreign-town member: forbidden by the resource town resolver.
    const foreign = await users.transfer(pc.accessToken, ydeMember.id, {
      toTownId: baf.id,
    });
    await expectAppError(foreign, { status: 403, errorCode: 'ERR_FORBIDDEN' });

    // MEMBER role cannot transfer at all.
    const member = await loginAs(auth, 'memberDla');
    const denied = await users.transfer(member.accessToken, dlaMember.id, {
      toTownId: yde.id,
    });
    await expectAppError(denied, { status: 403, errorCode: 'ERR_FORBIDDEN' });
  });

  test('transferring an active PC demotes them to MEMBER', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    // DLA has one seeded PC (pcDla) so one more fits under the quota; EDA is
    // already full from earlier specs.
    const dla = await requireTownByCode(api, 'DLA');
    const yde = await requireTownByCode(api, 'YDE');

    const pc = await createMember(users, ap.accessToken, {
      role: 'PC',
      homeTownId: dla.id,
    });
    expect(pc.role).toBe('PC');
    expect(pc.isActivePC).toBe(true);

    const response = await users.transfer(ap.accessToken, pc.id, {
      toTownId: yde.id,
    });
    const body = await expectSuccessResponse(response, {
      status: 201,
      successCode: 'SUCCESS_TOWN_TRANSFERRED',
    });
    expect(body.data.role).toBe('MEMBER');
    expect(body.data.isActivePC).toBe(false);
  });
});
