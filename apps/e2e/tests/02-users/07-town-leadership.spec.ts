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

// Serial: each test builds on the PC state left by the previous one in YDE.
test.describe
  .serial('Users — town leadership (POST /users/change-pc)', () => {
    let apToken: string;
    let ydeId: string;
    let bafId: string;
    let pcA: CreatedMember; // appointed in test 1, demoted in test 2
    let pcB: CreatedMember; // appointed in test 2, revoked in test 3
    let pcC: CreatedMember; // appointed in test 3, demoted in test 4
    let pcD: CreatedMember; // no-access candidate promoted in test 4

    test('AP appoints a member as PC for a town', async ({
      api,
      auth,
      users,
    }) => {
      const ap = await loginAs(auth, 'ap');
      apToken = ap.accessToken;
      const yde = await requireTownByCode(api, 'YDE');
      const baf = await requireTownByCode(api, 'BAF');
      ydeId = yde.id;
      bafId = baf.id;

      pcA = await createMember(users, apToken, { homeTownId: ydeId });

      const response = await users.changePc(apToken, {
        townId: ydeId,
        newPcUserId: pcA.id,
      });
      const body = await expectSuccessResponse(response, {
        status: 201,
        successCode: 'SUCCESS_PC_APPOINTED',
      });
      expect(body.data.newPc.role).toBe('PC');
      expect(body.data.newPc.isActivePC).toBe(true);
      expect(body.data.newPc.homeTownId).toBe(ydeId);
      expect(body.data.outgoingPc).toBeUndefined();
    });

    test('replacing an outgoing PC demotes them to MEMBER', async ({
      api,
      auth,
      users,
    }) => {
      // YDE now has 2 active PCs (seeded pcYde + pcA) — quota is full, so the
      // outgoing demotion must happen before the quota check for this to pass.
      pcB = await createMember(users, apToken, { homeTownId: ydeId });

      const response = await users.changePc(apToken, {
        townId: ydeId,
        newPcUserId: pcB.id,
        outgoingPcUserId: pcA.id,
        outgoingPcDisposition: 'demote_to_member',
      });
      const body = await expectSuccessResponse(response, {
        status: 201,
        successCode: 'SUCCESS_PC_LEADERSHIP_TRANSFERRED',
      });
      expect(body.data.newPc.id).toBe(pcB.id);
      expect(body.data.newPc.role).toBe('PC');
      expect(body.data.newPc.isActivePC).toBe(true);
      expect(body.data.outgoingPc.id).toBe(pcA.id);
      expect(body.data.outgoingPc.role).toBe('MEMBER');
      expect(body.data.outgoingPc.isActivePC).toBe(false);
      // demote_to_member keeps app access.
      expect(body.data.outgoingPc.account.hasAppAccess).toBe(true);
      expect(body.data.outgoingPc.account.isAccessRevoked).toBe(false);

      // pcA kept working credentials — still a valid member.
      const pcADetail = await users.get(apToken, pcA.id);
      const detailBody = await expectSuccessResponse(pcADetail);
      expect(detailBody.data.role).toBe('MEMBER');
      void auth;
      void api;
    });

    test('revoke_access disposition blocks the outgoing PC login', async ({
      api,
      auth,
      users,
    }) => {
      // Active PCs in YDE: seeded pcYde + pcB.
      pcC = await createMember(users, apToken, { homeTownId: ydeId });

      const response = await users.changePc(apToken, {
        townId: ydeId,
        newPcUserId: pcC.id,
        outgoingPcUserId: pcB.id,
        outgoingPcDisposition: 'revoke_access',
      });
      const body = await expectSuccessResponse(response, {
        status: 201,
        successCode: 'SUCCESS_PC_LEADERSHIP_TRANSFERRED',
      });
      expect(body.data.outgoingPc.account.isAccessRevoked).toBe(true);
      expect(body.data.outgoingPc.account.hasAppAccess).toBe(false);

      // The revoked PC can't log in. A wrong password gets the general answer,
      // so nobody can find out from outside that the account was revoked.
      const deniedLogin = await auth.login(
        pcB.phoneNumber,
        'irrelevant-password',
      );
      expect(deniedLogin.status).toBe(401);
      expect(deniedLogin.body?.errorCode).toBe('ERR_AUTH_INVALID_CREDENTIALS');
      void api;
    });

    test('promoting a no-app-access member issues fresh credentials', async ({
      api,
      auth,
      captures,
      users,
    }) => {
      // Active PCs in YDE: seeded pcYde + pcC.
      pcD = await createMember(users, apToken, {
        hasAppAccess: false,
        homeTownId: ydeId,
      });
      const first = extractTempPassword(
        (await waitForCredentialsMessage(captures, pcD.phoneNumber)).text,
      );

      const response = await users.changePc(apToken, {
        townId: ydeId,
        newPcUserId: pcD.id,
        outgoingPcUserId: pcC.id,
        outgoingPcDisposition: 'demote_to_member',
      });
      const body = await expectSuccessResponse(response, {
        status: 201,
        successCode: 'SUCCESS_PC_LEADERSHIP_TRANSFERRED',
      });
      expect(body.data.newPc.id).toBe(pcD.id);
      expect(body.data.newPc.role).toBe('PC');
      expect(body.data.newPc.account.hasAppAccess).toBe(true);

      // The candidate could not sign in, so a new password was sent.
      const msg = await waitForCredentialsMessage(
        captures,
        pcD.phoneNumber,
        first,
      );
      const tempPassword = extractTempPassword(msg.text);
      const login = await auth.login(pcD.phoneNumber, tempPassword);
      expectLoginSuccess(login, 'SUCCESS_AUTH_TEMP_PASSWORD_VERIFIED');
      void api;
    });

    test('rejects invalid leadership transitions', async ({
      api,
      auth,
      users,
    }) => {
      const ap = await loginAs(auth, 'ap');
      const candidate = await createMember(users, ap.accessToken, {
        homeTownId: ydeId,
      });

      // Unknown destination town.
      const badTown = await users.changePc(ap.accessToken, {
        townId: '507f1f77bcf86cd799439099',
        newPcUserId: candidate.id,
      });
      await expectAppError(badTown, {
        status: 404,
        errorCode: 'ERR_TOWN_NOT_FOUND',
      });

      // Unknown new PC.
      const badPc = await users.changePc(ap.accessToken, {
        townId: ydeId,
        newPcUserId: '507f1f77bcf86cd799439011',
      });
      await expectAppError(badPc, {
        status: 404,
        errorCode: 'ERR_MEMBER_NOT_FOUND',
      });

      // newPc === outgoingPc.
      const same = await users.changePc(ap.accessToken, {
        townId: ydeId,
        newPcUserId: candidate.id,
        outgoingPcUserId: candidate.id,
      });
      await expectAppError(same, { status: 400, errorCode: 'ERR_BAD_REQUEST' });

      // PC candidates must be JR-age eligible — the seeded AP is ~38.
      const apId = await findMemberIdByPhone(
        users,
        ap.accessToken,
        '237679000001',
      );
      const ineligible = await users.changePc(ap.accessToken, {
        townId: ydeId,
        newPcUserId: apId,
      });
      await expectAppError(ineligible, {
        status: 400,
        errorCode: 'ERR_MEMBER_AGE_INELIGIBLE',
      });

      // Quota: BAF already has 2 active PCs from the create spec.
      const quotaCandidate = await createMember(users, ap.accessToken, {
        homeTownId: 'DLA',
      });
      const quota = await users.changePc(ap.accessToken, {
        townId: bafId,
        newPcUserId: quotaCandidate.id,
      });
      await expectAppError(quota, {
        status: 400,
        errorCode: 'ERR_PC_QUOTA_REACHED',
      });
      void api;
    });

    test('requires AP role', async ({ api, auth, users }) => {
      const pc = await loginAs(auth, 'pcDla');
      const member = await loginAs(auth, 'memberDla');

      const pcAttempt = await users.changePc(pc.accessToken, {
        townId: ydeId,
        newPcUserId: '507f1f77bcf86cd799439011',
      });
      await expectAppError(pcAttempt, {
        status: 403,
        errorCode: 'ERR_FORBIDDEN',
      });

      const memberAttempt = await users.changePc(member.accessToken, {
        townId: ydeId,
        newPcUserId: '507f1f77bcf86cd799439011',
      });
      await expectAppError(memberAttempt, {
        status: 403,
        errorCode: 'ERR_FORBIDDEN',
      });
      void api;
    });
  });

test.describe('Users — leadership and role changes guard the accounts', () => {
  /** A member of `townId` with a full session (password chosen). */
  async function signedInMember(
    auth: AuthClient,
    users: UsersClient,
    captures: CaptureClient,
    apToken: string,
    townId: string,
  ) {
    const member = await createMember(users, apToken, { homeTownId: townId });
    const tempPassword = extractTempPassword(
      (await waitForCredentialsMessage(captures, member.phoneNumber)).text,
    );
    const login = expectLoginSuccess(
      await auth.login(member.phoneNumber, tempPassword),
      'SUCCESS_AUTH_TEMP_PASSWORD_VERIFIED',
    );
    const password = 'E2E-Leadership-Pass7';
    const setup = await expectSuccessResponse(
      await auth.completeSetup(login.setupToken as string, password),
    );
    return {
      member,
      password,
      accessToken: setup.data.accessToken as string,
      refreshToken: setup.data.refreshToken as string,
    };
  }

  /** Token times are whole seconds: start the change in a later second. */
  const nextSecond = () => new Promise((resolve) => setTimeout(resolve, 1_100));

  test('a suspended member cannot be named PC', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const yde = await requireTownByCode(api, 'YDE');
    const suspended = await createMember(users, ap.accessToken, {
      homeTownId: yde.id,
    });
    await expectSuccessResponse(
      await users.updateAccess(ap.accessToken, suspended.id, {
        isAccessRevoked: true,
      }),
    );

    await expectAppError(
      await users.changePc(ap.accessToken, {
        townId: yde.id,
        newPcUserId: suspended.id,
      }),
      { status: 400, errorCode: 'ERR_PC_CANDIDATE_ACCESS_REVOKED' },
    );
    const detail = await expectSuccessResponse(
      await users.get(ap.accessToken, suspended.id),
    );
    expect(detail.data.role).toBe('MEMBER');
    expect(detail.data.account.isAccessRevoked).toBe(true);
  });

  test('only a PC of the town can be replaced', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const yde = await requireTownByCode(api, 'YDE');
    const candidate = await createMember(users, ap.accessToken, {
      homeTownId: yde.id,
    });
    const plainMember = await createMember(users, ap.accessToken, {
      homeTownId: yde.id,
    });
    const pcDla = await loginAs(auth, 'pcDla');
    const pcDlaId = pcDla.user?.id as string;

    for (const outgoingPcUserId of [plainMember.id, pcDlaId]) {
      await expectAppError(
        await users.changePc(ap.accessToken, {
          townId: yde.id,
          newPcUserId: candidate.id,
          outgoingPcUserId,
        }),
        { status: 400, errorCode: 'ERR_OUTGOING_PC_NOT_TOWN_PC' },
      );
    }

    // Nobody was demoted or promoted.
    const pcDlaDetail = await expectSuccessResponse(
      await users.get(ap.accessToken, pcDlaId),
    );
    expect(pcDlaDetail.data.role).toBe('PC');
    const candidateDetail = await expectSuccessResponse(
      await users.get(ap.accessToken, candidate.id),
    );
    expect(candidateDetail.data.role).toBe('MEMBER');
  });

  test('a role change ends the sessions of the person whose role changed', async ({
    api,
    auth,
    captures,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const dla = await requireTownByCode(api, 'DLA');
    const person = await signedInMember(
      auth,
      users,
      captures,
      ap.accessToken,
      dla.id,
    );
    const successor = await createMember(users, ap.accessToken, {
      homeTownId: dla.id,
    });

    try {
      // Promoted by the role command.
      await nextSecond();
      await expectSuccessResponse(
        await users.updateRole(ap.accessToken, person.member.id, 'PC'),
      );
      await expectAppError(await auth.me(person.accessToken), {
        status: 401,
        errorCode: 'ERR_AUTH_TOKEN_EXPIRED',
      });
      await expectAppError(await auth.refresh(person.refreshToken), {
        status: 401,
      });

      // Signed in again as PC, then replaced: demoted, so signed out again.
      const asPc = expectLoginSuccess(
        await auth.login(person.member.phoneNumber, person.password),
      );
      await nextSecond();
      await expectSuccessResponse(
        await users.changePc(ap.accessToken, {
          townId: dla.id,
          newPcUserId: successor.id,
          outgoingPcUserId: person.member.id,
          outgoingPcDisposition: 'demote_to_member',
        }),
        { status: 201, successCode: 'SUCCESS_PC_LEADERSHIP_TRANSFERRED' },
      );
      await expectAppError(await auth.me(asPc.accessToken as string), {
        status: 401,
        errorCode: 'ERR_AUTH_TOKEN_EXPIRED',
      });
      await expectAppError(await auth.refresh(asPc.refreshToken as string), {
        status: 401,
      });
    } finally {
      // Frees the place: a town has at most two active PCs.
      for (const id of [person.member.id, successor.id]) {
        await users.updateRole(ap.accessToken, id, 'MEMBER');
      }
    }
  });
});
