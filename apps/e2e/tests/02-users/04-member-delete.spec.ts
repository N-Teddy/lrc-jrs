import {
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  requireTownByCode,
  test,
} from '../../src/fixtures';
import { createMember } from './helpers';

test.describe('Users — delete member (DELETE /users/:id)', () => {
  test('AP deletes a member and their personal details are gone', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');
    const member = await createMember(users, ap.accessToken, {
      hasAppAccess: false,
      homeTownId: eda.id,
    });

    const response = await users.remove(ap.accessToken, member.id);
    await expectSuccessResponse(response, {
      successCode: 'SUCCESS_MEMBER_DELETED',
    });

    // The record stays without a name, so past attendance still counts.
    const detail = await expectSuccessResponse(
      await users.get(ap.accessToken, member.id),
    );
    expect(detail.data.fullName).toContain('Deleted member');
    expect(detail.data.account.isAccessRevoked).toBe(true);
    const text = JSON.stringify(detail.data);
    expect(text).not.toContain(member.fullName);
    expect(text).not.toContain(member.phoneNumber);
    expect(text).not.toContain(member.email);

    const list = await expectSuccessResponse(
      await users.list(ap.accessToken, { townId: 'EDA', limit: 100 }),
    );
    expect(list.data.items.map((item: any) => item.id)).not.toContain(
      member.id,
    );
  });

  test('PC cannot delete own-town members', async ({ api, auth, users }) => {
    const ap = await loginAs(auth, 'ap');
    const pc = await loginAs(auth, 'pcDla');
    const dla = await requireTownByCode(api, 'DLA');
    const member = await createMember(users, ap.accessToken, {
      homeTownId: dla.id,
    });

    const response = await users.remove(pc.accessToken, member.id);
    await expectAppError(response, { status: 403, errorCode: 'ERR_FORBIDDEN' });
  });

  test('MEMBER cannot delete members', async ({ auth, users }) => {
    const member = await loginAs(auth, 'memberDla');
    const response = await users.remove(
      member.accessToken,
      '507f1f77bcf86cd799439011',
    );
    await expectAppError(response, { status: 403, errorCode: 'ERR_FORBIDDEN' });
  });

  test('AP deleting an unknown member returns 404', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    await requireTownByCode(api, 'DLA');
    const response = await users.remove(
      ap.accessToken,
      '507f1f77bcf86cd799439011',
    );
    await expectAppError(response, {
      status: 404,
      errorCode: 'ERR_MEMBER_NOT_FOUND',
    });
  });
});
