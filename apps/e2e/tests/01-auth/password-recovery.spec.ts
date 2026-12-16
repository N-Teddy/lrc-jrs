import { env } from '../../src/config/env';
import {
  apiPath,
  CaptureClient,
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  PRINCIPALS,
  test,
} from '../../src/fixtures';
import type { CapturedWhatsAppMessage } from '../../src/platform/channels/capture';
import { resetRateLimits } from '../../src/platform/rate-limits';
import { extractButtonLink, extractOtp, extractOtpFromEmail } from './helpers';

const SEED_PASSWORD = env.E2E_SEED_PASSWORD;
const RESET_PASSWORD = 'E2eResetPassword789!';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits until at least `count` WhatsApp messages were captured. */
async function waitForWhatsAppCount(
  captures: CaptureClient,
  count: number,
  timeoutMs = 15_000,
): Promise<CapturedWhatsAppMessage[]> {
  const deadline = Date.now() + timeoutMs;
  let messages: CapturedWhatsAppMessage[] = [];
  while (Date.now() < deadline) {
    messages = (await captures.getCaptures()).whatsapp;
    if (messages.length >= count) return messages;
    await sleep(250);
  }
  throw new Error(
    `Timed out waiting for ${count} WhatsApp messages, got ${messages.length}`,
  );
}

// One account may ask for three codes an hour, so the tests below share two:
// the first group uses memberYdeNoAccess, the verification group uses pcYde.
test.describe('Auth — password recovery (forgot / verify / reset)', () => {
  test('forgot-password sends an OTP over WhatsApp and email', async ({
    auth,
    captures,
  }) => {
    const principal = PRINCIPALS.memberYdeNoAccess;

    const response = await auth.forgotPassword(principal.identifier, 'email');
    const body = await expectSuccessResponse(response, {
      successCode: 'SUCCESS_AUTH_OTP_SENT',
    });

    expect(body.data.sent).toBe(true);
    expect(body.data.expiresInMinutes).toBe(10);
    // Naming the channel or the number would show that the account exists.
    expect(body.data.channel).toBeUndefined();
    expect(body.data.maskedDestination).toBeUndefined();

    // The OTP is delivered on both channels with the same code.
    const wa = await captures.waitForWhatsAppMessage((m) =>
      m.to.includes('237679000005'),
    );
    const otp = extractOtp(wa.text);

    const email = await captures.waitForEmail((e) =>
      e.rcptTo.some((r) => r.includes(principal.identifier)),
    );
    expect(extractOtpFromEmail(email)).toBe(otp);
  });

  test('the email button opens a web page that hands over to the app', async ({
    api,
    auth,
    captures,
  }) => {
    // Its own account: each one may ask for only a few codes.
    const principal = PRINCIPALS.pcDla;
    await auth.forgotPassword(principal.identifier, 'email');
    const email = await captures.waitForEmail((e) =>
      e.rcptTo.some((r) => r.includes(principal.identifier)),
    );
    const link = new URL(extractButtonLink(email));

    // Mail readers remove links that are not web addresses.
    expect(link.origin).toBe(new URL(env.API_BASE_URL).origin);
    // After the "#", so the code never reaches server or proxy logs.
    expect(link.search).not.toContain('code');
    const [screen, query] = link.hash.slice(1).split('?');
    const params = new URLSearchParams(query);
    expect(screen).toBe('reset-password');
    expect(params.get('code')).toBe(extractOtpFromEmail(email));
    expect(params.get('email')).toBe(principal.identifier);

    const page = await api.get(`${link.pathname}${link.search}`);
    expect(page.status()).toBe(200);
    expect(page.headers()['content-type']).toContain('text/html');
    expect(await page.text()).toContain('lrc-jrs://');
  });

  test('forgot-password returns generic success for unknown identifiers', async ({
    auth,
    captures,
  }) => {
    const response = await auth.forgotPassword('ghost@nowhere.test');
    const body = await expectSuccessResponse(response, {
      successCode: 'SUCCESS_AUTH_OTP_SENT',
    });

    // Same anti-enumeration shape, but nothing is actually delivered.
    expect(body.data.sent).toBe(true);
    expect(body.data.expiresInMinutes).toBe(10);
    expect(body.data.channel).toBeUndefined();
    expect(body.data.maskedDestination).toBeUndefined();

    await sleep(1_000);
    const all = await captures.getCaptures();
    expect(all.whatsapp).toHaveLength(0);
    expect(all.emails).toHaveLength(0);
  });

  test('forgot-password rejects invalid payloads', async ({ api }) => {
    let response = await api.post(apiPath('/auth/forgot-password'), {
      data: { identifier: 'a@b.c', channel: 'sms' },
    });
    await expectAppError(response, { status: 400 });

    response = await api.post(apiPath('/auth/forgot-password'), { data: {} });
    await expectAppError(response, { status: 400 });
  });

  test('a second forgot-password invalidates the previous OTP', async ({
    auth,
    captures,
  }) => {
    const principal = PRINCIPALS.memberYdeNoAccess;

    await auth.forgotPassword(principal.identifier);
    const first = await waitForWhatsAppCount(captures, 1);
    const firstCode = extractOtp(first[0].text);

    await auth.forgotPassword(principal.identifier);
    const second = await waitForWhatsAppCount(captures, 2);
    const secondCode = extractOtp(second[1].text);
    expect(secondCode).not.toBe(firstCode);

    // The superseded code no longer verifies...
    const stale = await auth.verifyResetCode(principal.identifier, firstCode);
    await expectAppError(stale, {
      status: 400,
      errorCode: 'ERR_AUTH_INVALID_VERIFICATION_CODE',
    });

    // ...but the latest one does.
    const fresh = await auth.verifyResetCode(principal.identifier, secondCode);
    await expectSuccessResponse(fresh, {
      successCode: 'SUCCESS_AUTH_RESET_CODE_VERIFIED',
    });
  });

  test('verify-reset-code rejects wrong codes and unknown identifiers', async ({
    auth,
    captures,
  }) => {
    const principal = PRINCIPALS.pcYde;
    await auth.forgotPassword(principal.identifier);
    const wa = await captures.waitForWhatsAppMessage((m) =>
      m.to.includes('237679000003'),
    );
    const realCode = extractOtp(wa.text);
    const wrongCode = realCode === '000000' ? '111111' : '000000';

    const wrong = await auth.verifyResetCode(principal.identifier, wrongCode);
    await expectAppError(wrong, {
      status: 400,
      errorCode: 'ERR_AUTH_INVALID_VERIFICATION_CODE',
    });

    const unknown = await auth.verifyResetCode('ghost@nowhere.test', '123456');
    await expectAppError(unknown, {
      status: 400,
      errorCode: 'ERR_AUTH_INVALID_VERIFICATION_CODE',
    });
  });

  test('verify-reset-code issues a reset token and rotates it on re-verify', async ({
    auth,
    captures,
  }) => {
    const principal = PRINCIPALS.pcYde;
    await auth.forgotPassword(principal.identifier);
    const wa = await captures.waitForWhatsAppMessage((m) =>
      m.to.includes('237679000003'),
    );
    const code = extractOtp(wa.text);

    const first = await auth.verifyResetCode(principal.identifier, code);
    const firstBody = await expectSuccessResponse(first, {
      successCode: 'SUCCESS_AUTH_RESET_CODE_VERIFIED',
    });
    expect(firstBody.data.valid).toBe(true);
    expect(firstBody.data.resetToken).toMatch(/^[a-f0-9]{64}$/);
    expect(firstBody.data.expiresInMinutes).toBe(15);

    // The OTP is not consumed by verification — a second verify succeeds and
    // rotates the reset token, invalidating the first one.
    const second = await auth.verifyResetCode(principal.identifier, code);
    const secondBody = await expectSuccessResponse(second, {
      successCode: 'SUCCESS_AUTH_RESET_CODE_VERIFIED',
    });
    expect(secondBody.data.resetToken).not.toBe(firstBody.data.resetToken);

    const staleReset = await auth.resetPassword(
      firstBody.data.resetToken,
      RESET_PASSWORD,
    );
    await expectAppError(staleReset, {
      status: 400,
      errorCode: 'ERR_AUTH_RESET_SESSION_INVALID',
    });
  });

  test('verify-reset-code locks out after 5 failed attempts', async ({
    auth,
    captures,
  }) => {
    const principal = PRINCIPALS.pcYde;
    await auth.forgotPassword(principal.identifier);
    const wa = await captures.waitForWhatsAppMessage((m) =>
      m.to.includes('237679000003'),
    );
    const realCode = extractOtp(wa.text);
    const wrongCode = realCode === '000000' ? '111111' : '000000';

    for (let i = 0; i < 5; i++) {
      const attempt = await auth.verifyResetCode(
        principal.identifier,
        wrongCode,
      );
      await expectAppError(attempt, {
        status: 400,
        errorCode: 'ERR_AUTH_INVALID_VERIFICATION_CODE',
      });
    }

    // Otherwise the limit of six requests a minute answers first.
    await resetRateLimits();

    // The 6th attempt trips the attempt cap and burns the code record.
    const locked = await auth.verifyResetCode(principal.identifier, wrongCode);
    await expectAppError(locked, {
      status: 400,
      errorCode: 'ERR_AUTH_TOO_MANY_ATTEMPTS',
    });

    // Even the correct code is now rejected.
    const afterLock = await auth.verifyResetCode(
      principal.identifier,
      realCode,
    );
    await expectAppError(afterLock, {
      status: 400,
      errorCode: 'ERR_AUTH_TOO_MANY_ATTEMPTS',
    });
  });

  test('reset-password rejects invalid tokens and short passwords', async ({
    api,
    auth,
  }) => {
    const garbage = await auth.resetPassword(
      'deadbeef'.repeat(8),
      RESET_PASSWORD,
    );
    await expectAppError(garbage, {
      status: 400,
      errorCode: 'ERR_AUTH_RESET_SESSION_INVALID',
    });

    // DTO validation runs before token lookup: a short password is a 400
    // regardless of token validity.
    const short = await api.post(apiPath('/auth/reset-password'), {
      data: { resetToken: 'whatever', newPassword: 'short' },
    });
    await expectAppError(short, { status: 400 });

    const missing = await api.post(apiPath('/auth/reset-password'), {
      data: {},
    });
    await expectAppError(missing, { status: 400 });
  });

  // Full recovery chain on a login-capable principal. The password is
  // restored to the seeded value in `finally` so later specs are unaffected.
  test('full recovery chain: forgot → verify → reset → login → sessions revoked', async ({
    auth,
    captures,
  }) => {
    const principal = PRINCIPALS.memberDla;
    const before = await loginAs(auth, 'memberDla');

    try {
      const forgot = await auth.forgotPassword(principal.identifier);
      await expectSuccessResponse(forgot, {
        successCode: 'SUCCESS_AUTH_OTP_SENT',
      });

      const wa = await captures.waitForWhatsAppMessage((m) =>
        m.to.includes('237679000004'),
      );
      const code = extractOtp(wa.text);

      const verify = await auth.verifyResetCode(principal.identifier, code);
      const verifyBody = await expectSuccessResponse(verify, {
        successCode: 'SUCCESS_AUTH_RESET_CODE_VERIFIED',
      });

      const reset = await auth.resetPassword(
        verifyBody.data.resetToken,
        RESET_PASSWORD,
      );
      await expectSuccessResponse(reset, {
        successCode: 'SUCCESS_AUTH_PASSWORD_RESET',
      });

      // The reset token is single-use.
      const reuse = await auth.resetPassword(
        verifyBody.data.resetToken,
        RESET_PASSWORD,
      );
      await expectAppError(reuse, {
        status: 400,
        errorCode: 'ERR_AUTH_RESET_SESSION_INVALID',
      });

      // New password works, old one doesn't.
      const relogin = await auth.login(principal.identifier, RESET_PASSWORD);
      expect(relogin.status).toBe(200);
      expect(relogin.body.successCode).toBe('SUCCESS_AUTH_LOGIN');

      const oldLogin = await auth.login(principal.identifier, SEED_PASSWORD);
      expect(oldLogin.status).toBe(401);

      // All refresh sessions were revoked by the reset.
      const refresh = await auth.refresh(before.refreshToken as string);
      await expectAppError(refresh, {
        status: 401,
        errorCode: 'ERR_AUTH_INVALID_TOKEN',
      });
    } finally {
      // Restore the seeded password via change-password (works because the
      // reset left a valid permanent password).
      const restoreLogin = await auth.login(
        principal.identifier,
        RESET_PASSWORD,
      );
      if (restoreLogin.data?.accessToken) {
        await auth.changePassword(
          restoreLogin.data.accessToken,
          RESET_PASSWORD,
          SEED_PASSWORD,
        );
      }
    }
  });
});
