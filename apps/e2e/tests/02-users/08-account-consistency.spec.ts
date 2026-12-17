import {
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  requireTownByCode,
  test,
} from '../../src/fixtures';
import { listTowns } from '../../src/platform/towns';
import { extractOtp } from '../01-auth/helpers';
import { createMember, waitForCredentialsMessage } from './helpers';

const RESET_PASSWORD = 'E2eResetPassword789!';

test.describe('Users — account and PC consistency', () => {
  test('a revoked member cannot regain access by resetting their password', async ({
    api,
    auth,
    captures,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const town = await requireTownByCode(api, 'DLA');
    const member = await createMember(users, ap.accessToken, {
      homeTownId: town.id,
    });
    // Drain the credentials message so the next capture is the OTP.
    await waitForCredentialsMessage(captures, member.phoneNumber);
    await expectSuccessResponse(
      await users.updateAccess(ap.accessToken, member.id, {
        isAccessRevoked: true,
      }),
    );

    await auth.forgotPassword(member.phoneNumber);
    const otpMessage = await captures.waitForWhatsAppMessage(
      (m) => m.to.includes(member.phoneNumber) && /\b\d{6}\b/.test(m.text),
    );
    const verified = await expectSuccessResponse(
      await auth.verifyResetCode(
        member.phoneNumber,
        extractOtp(otpMessage.text),
      ),
    );
    await expectSuccessResponse(
      await auth.resetPassword(verified.data.resetToken, RESET_PASSWORD),
    );

    const login = await auth.login(member.phoneNumber, RESET_PASSWORD);
    expect(login.status).toBe(403);
    expect(login.body?.errorCode).toBe('ERR_AUTH_ACCOUNT_REVOKED');

    // The account status agrees with the revoked flag.
    const revoked = await expectSuccessResponse(
      await users.list(ap.accessToken, {
        search: member.phoneNumber,
        status: 'REVOKED',
      }),
    );
    expect(revoked.data.items).toHaveLength(1);
  });

  test('appointing a PC from another town updates both towns and the transfer history', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcCount = async (townId: string) =>
      (await listTowns(api)).find((town) => town.id === townId)?.activePcCount;

    // Earlier specs fill the PC quota of these towns; neither has a seeded PC.
    const from = await requireTownByCode(api, 'EDA');
    const to = await requireTownByCode(api, 'BAF');
    for (const town of [from, to]) {
      const pcs = await expectSuccessResponse(
        await users.list(ap.accessToken, { townId: town.id, role: 'PC' }),
      );
      for (const pc of pcs.data.items) {
        await expectSuccessResponse(
          await users.updateRole(ap.accessToken, pc.id, 'MEMBER'),
        );
      }
      expect(await pcCount(town.id)).toBe(0);
    }

    const pc = await createMember(users, ap.accessToken, {
      role: 'PC',
      homeTownId: from.id,
    });
    expect(await pcCount(from.id)).toBe(1);

    const body = await expectSuccessResponse(
      await users.changePc(ap.accessToken, {
        townId: to.id,
        newPcUserId: pc.id,
      }),
      { status: 201 },
    );

    expect(await pcCount(from.id)).toBe(0);
    expect(await pcCount(to.id)).toBe(1);
    expect(body.data.newPc.transferHistory).toEqual([
      expect.objectContaining({ fromTownId: from.id, toTownId: to.id }),
    ]);

    // Replacing a PC with "revoke access" marks the account itself as revoked.
    const replacement = await createMember(users, ap.accessToken, {
      homeTownId: to.id,
    });
    await expectSuccessResponse(
      await users.changePc(ap.accessToken, {
        townId: to.id,
        newPcUserId: replacement.id,
        outgoingPcUserId: pc.id,
        outgoingPcDisposition: 'revoke_access',
      }),
      { status: 201 },
    );
    const revoked = await expectSuccessResponse(
      await users.list(ap.accessToken, {
        search: pc.phoneNumber,
        status: 'REVOKED',
      }),
    );
    expect(revoked.data.items).toHaveLength(1);

    // Naming them PC again never lifts the suspension by itself...
    const reappoint = {
      townId: to.id,
      newPcUserId: pc.id,
      outgoingPcUserId: replacement.id,
      outgoingPcDisposition: 'demote_to_member' as const,
    };
    await expectAppError(await users.changePc(ap.accessToken, reappoint), {
      status: 400,
      errorCode: 'ERR_PC_CANDIDATE_ACCESS_REVOKED',
    });

    // ...once their access is given back, every view agrees.
    await expectSuccessResponse(
      await users.updateAccess(ap.accessToken, pc.id, {
        isAccessRevoked: false,
      }),
    );
    const restored = await expectSuccessResponse(
      await users.changePc(ap.accessToken, reappoint),
      { status: 201 },
    );
    expect(restored.data.newPc.account).toMatchObject({
      hasAppAccess: true,
      isAccessRevoked: false,
    });
    const stillRevoked = await expectSuccessResponse(
      await users.list(ap.accessToken, {
        search: pc.phoneNumber,
        status: 'REVOKED',
      }),
    );
    expect(stillRevoked.data.items).toHaveLength(0);
  });
});
