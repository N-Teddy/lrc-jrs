import {
  type AuthClient,
  type CaptureClient,
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  requireTownByCode,
  test,
  type UsersClient,
} from '../../src/fixtures';
import {
  type CreatedMember,
  createMember,
  expectLoginSuccess,
  extractTempPassword,
  waitForCredentialsMessage,
} from './helpers';

interface Credentials {
  member: CreatedMember;
  tempPassword: string;
}

/** Creates a member with app access and extracts its temp password. */
async function createAccessibleMember(
  users: UsersClient,
  token: string,
  townId: string,
  captures: CaptureClient,
): Promise<Credentials> {
  const member = await createMember(users, token, {
    homeTownId: townId,
    hasAppAccess: true,
  });
  const msg = await waitForCredentialsMessage(captures, member.phoneNumber);
  return { member, tempPassword: extractTempPassword(msg.text) };
}

/** Looks up a seeded member's id via the users list search. */
async function findMemberIdByPhone(
  users: UsersClient,
  token: string,
  phoneDigits: string,
): Promise<string> {
  const response = await users.list(token, { search: phoneDigits });
  const body = await expectSuccessResponse(response);
  const items = body.data.items as Array<{ id: string; phoneNumber: string }>;
  const found = items.find((i) => i.phoneNumber === phoneDigits);
  if (!found) throw new Error(`member with phone ${phoneDigits} not found`);
  return found.id;
}

test.describe('Users — member access (PATCH /users/:id/access)', () => {
  test('granting access issues credentials that can log in', async ({
    api,
    auth,
    captures,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');
    const member = await createMember(users, ap.accessToken, {
      hasAppAccess: false,
      homeTownId: eda.id,
    });
    expect(member.account.hasAppAccess).toBe(false);
    // The first password, sent at creation, is replaced by the new grant.
    const first = extractTempPassword(
      (await waitForCredentialsMessage(captures, member.phoneNumber)).text,
    );
    // Only someone who knows the password learns why they can't sign in.
    const blocked = await auth.login(member.phoneNumber, first);
    expect(blocked.status).toBe(403);
    expect(blocked.body?.errorCode).toBe('ERR_AUTH_NO_APP_ACCESS');

    const response = await users.updateAccess(ap.accessToken, member.id, {
      hasAppAccess: true,
    });
    const body = await expectSuccessResponse(response, {
      successCode: 'SUCCESS_ACCESS_UPDATED',
    });
    expect(body.data.account.hasAppAccess).toBe(true);

    const msg = await waitForCredentialsMessage(
      captures,
      member.phoneNumber,
      first,
    );
    const tempPassword = extractTempPassword(msg.text);
    const replaced = await auth.login(member.phoneNumber, first);
    expect(replaced.status).toBe(401);
    const login = await auth.login(member.phoneNumber, tempPassword);
    const loginData = expectLoginSuccess(
      login,
      'SUCCESS_AUTH_TEMP_PASSWORD_VERIFIED',
    );
    expect(loginData.requiresPasswordChange).toBe(true);
  });

  test('revoking access blocks login; restoring re-enables it', async ({
    api,
    auth,
    captures,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');
    const { member, tempPassword } = await createAccessibleMember(
      users,
      ap.accessToken,
      eda.id,
      captures,
    );

    const revoke = await users.updateAccess(ap.accessToken, member.id, {
      isAccessRevoked: true,
    });
    const revokeBody = await expectSuccessResponse(revoke, {
      successCode: 'SUCCESS_ACCESS_REVOKED',
    });
    expect(revokeBody.data.account.isAccessRevoked).toBe(true);

    // Login is rejected before credentials are even checked.
    const deniedLogin = await auth.login(member.phoneNumber, tempPassword);
    await expectAppErrorLike(deniedLogin, {
      status: 403,
      errorCode: 'ERR_AUTH_ACCOUNT_REVOKED',
    });

    const restore = await users.updateAccess(ap.accessToken, member.id, {
      isAccessRevoked: false,
    });
    const restoreBody = await expectSuccessResponse(restore, {
      successCode: 'SUCCESS_ACCESS_UPDATED',
    });
    expect(restoreBody.data.account.isAccessRevoked).toBe(false);

    // The original temp password still works (setup was never completed).
    const relogin = await auth.login(member.phoneNumber, tempPassword);
    expectLoginSuccess(relogin, 'SUCCESS_AUTH_TEMP_PASSWORD_VERIFIED');
  });

  test('resendInvite regenerates credentials for temp-password members', async ({
    api,
    auth,
    captures,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');
    const { member } = await createAccessibleMember(
      users,
      ap.accessToken,
      eda.id,
      captures,
    );

    // Drain creation-time captures, then resend.
    await waitForCredentialsMessage(captures, member.phoneNumber);
    const before = (await captures.getCaptures()).whatsapp.length;

    const response = await users.updateAccess(ap.accessToken, member.id, {
      resendInvite: true,
    });
    await expectSuccessResponse(response, {
      successCode: 'SUCCESS_ACCESS_CREDENTIALS_RESENT',
    });

    // A fresh temporary password is dispatched and works for login.
    const resentPassword = await waitForResentPassword(
      captures,
      member.phoneNumber,
      before,
    );
    const login = await auth.login(member.phoneNumber, resentPassword);
    expectLoginSuccess(login, 'SUCCESS_AUTH_TEMP_PASSWORD_VERIFIED');
  });

  test('resendInvite rejects members with permanent passwords', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    await requireTownByCode(api, 'DLA');
    // memberDla is a seeded permanent-password ACTIVE member (phone +237679000004).
    const memberId = await findMemberIdByPhone(
      users,
      ap.accessToken,
      '237679000004',
    );
    const response = await users.updateAccess(ap.accessToken, memberId, {
      resendInvite: true,
    });
    await expectAppError(response, {
      status: 400,
      errorCode: 'ERR_INVITE_ALREADY_USED',
    });
  });

  test('allowedReadTownIds grants cross-town read access end-to-end', async ({
    api,
    auth,
    captures,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const dla = await requireTownByCode(api, 'DLA');
    const yde = await requireTownByCode(api, 'YDE');
    const { member, tempPassword } = await createAccessibleMember(
      users,
      ap.accessToken,
      dla.id,
      captures,
    );

    const response = await users.updateAccess(ap.accessToken, member.id, {
      allowedReadTownIds: [yde.id],
    });
    await expectSuccessResponse(response, {
      successCode: 'SUCCESS_ACCESS_UPDATED',
    });

    // Complete setup so the member gets a full session.
    const newPassword = 'E2E-ReadAccess-Pass1';
    const setup = await auth.completeSetup(
      await setupTokenFor(auth, member, tempPassword),
      newPassword,
    );
    const setupBody = await expectSuccessResponse(setup);
    const memberToken = setupBody.data.accessToken as string;

    // Granted town reads fine; a non-granted town is forbidden.
    const allowed = await users.list(memberToken, { townId: 'YDE' });
    const allowedBody = await expectSuccessResponse(allowed);
    expect(allowedBody.data.items.length).toBeGreaterThan(0);

    const denied = await users.list(memberToken, { townId: 'EDA' });
    await expectAppError(denied, { status: 403, errorCode: 'ERR_FORBIDDEN' });
  });

  test('PC can update own-town member access but not foreign-town', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pc = await loginAs(auth, 'pcDla');
    const dla = await requireTownByCode(api, 'DLA');
    const yde = await requireTownByCode(api, 'YDE');
    const dlaMember = await createMember(users, ap.accessToken, {
      homeTownId: dla.id,
    });
    const ydeMember = await createMember(users, ap.accessToken, {
      homeTownId: yde.id,
    });

    const own = await users.updateAccess(pc.accessToken, dlaMember.id, {
      preferredLanguage: 'en',
    });
    await expectSuccessResponse(own, { successCode: 'SUCCESS_ACCESS_UPDATED' });

    const foreign = await users.updateAccess(pc.accessToken, ydeMember.id, {
      preferredLanguage: 'en',
    });
    await expectAppError(foreign, { status: 403, errorCode: 'ERR_FORBIDDEN' });

    const member = await loginAs(auth, 'memberDla');
    const denied = await users.updateAccess(member.accessToken, dlaMember.id, {
      preferredLanguage: 'en',
    });
    await expectAppError(denied, { status: 403, errorCode: 'ERR_FORBIDDEN' });
  });

  test('returns 404 for unknown member id', async ({ api, auth, users }) => {
    const ap = await loginAs(auth, 'ap');
    await requireTownByCode(api, 'DLA');
    const response = await users.updateAccess(
      ap.accessToken,
      '507f1f77bcf86cd799439011',
      { resendInvite: true },
    );
    await expectAppError(response, {
      status: 404,
      errorCode: 'ERR_MEMBER_NOT_FOUND',
    });
  });
});

/** Logs in to get a setupToken for a temp-password member. */
async function setupTokenFor(
  auth: AuthClient,
  member: CreatedMember,
  tempPassword: string,
): Promise<string> {
  const login = await auth.login(member.phoneNumber, tempPassword);
  const data = expectLoginSuccess(login, 'SUCCESS_AUTH_TEMP_PASSWORD_VERIFIED');
  return data.setupToken as string;
}

/** Waits for a WhatsApp credentials message that arrived after `minIndex`. */
async function waitForResentPassword(
  captures: CaptureClient,
  phoneDigits: string,
  minIndex: number,
): Promise<string> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const all = await captures.getCaptures();
    const message = all.whatsapp
      .slice(minIndex)
      .find((m) => m.to.includes(phoneDigits));
    if (message) return extractTempPassword(message.text);
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(
    `No credentials message to ${phoneDigits} after index ${minIndex}`,
  );
}

/** expectAppError variant for AuthClient.login's LoginResult shape. */
async function expectAppErrorLike(
  result: { status: number; body: any },
  expected: { status: number; errorCode?: string },
) {
  expect(result.status).toBe(expected.status);
  expect(result.body?.success).toBe(false);
  if (expected.errorCode) {
    expect(result.body?.errorCode).toBe(expected.errorCode);
  }
}
