import {
  expectAppError,
  expectSuccessResponse,
  loginAs,
  test,
} from '../../src/fixtures';
import { expireLatestResetCode } from '../../src/platform/reset-codes';
import { extractOtp } from '../01-auth/helpers';
import { createMember } from './helpers';

// Here and not in 01-auth: these tests create members, and the member query
// spec counts the seeded ones first.
test.describe('Users — reset codes of an account', () => {
  test('a fourth code in the hour is refused for known and unknown identifiers alike', async ({
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const member = await createMember(users, ap.accessToken, {
      homeTownId: 'DLA',
    });
    const unknown = `ghost-${Date.now()}@nowhere.test`;

    for (const identifier of [member.email as string, unknown]) {
      for (let request = 0; request < 3; request++) {
        await expectSuccessResponse(await auth.forgotPassword(identifier), {
          successCode: 'SUCCESS_AUTH_OTP_SENT',
        });
      }
      await expectAppError(await auth.forgotPassword(identifier), {
        status: 429,
        errorCode: 'ERR_AUTH_RESET_LIMIT_REACHED',
      });
    }

    // The account has had its codes, but saying so would link this phone to the
    // e-mail above. The same phone written another way is the same identifier.
    const local = member.phoneNumber.replace(/^237/, '');
    for (let request = 0; request < 3; request++) {
      await expectSuccessResponse(await auth.forgotPassword(`+237 ${local}`), {
        successCode: 'SUCCESS_AUTH_OTP_SENT',
      });
    }
    await expectAppError(await auth.forgotPassword(local), {
      status: 429,
      errorCode: 'ERR_AUTH_RESET_LIMIT_REACHED',
    });
  });

  test('an expired code is told apart from a wrong one', async ({
    auth,
    users,
    captures,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const member = await createMember(users, ap.accessToken, {
      homeTownId: 'DLA',
    });
    const email = member.email as string;
    await auth.forgotPassword(email);
    const wa = await captures.waitForWhatsAppMessage(
      (m) => m.to.includes(member.phoneNumber) && /\b\d{6}\b/.test(m.text),
    );
    const code = extractOtp(wa.text);

    await expireLatestResetCode(email);
    await expectAppError(await auth.verifyResetCode(email, code), {
      status: 400,
      errorCode: 'ERR_AUTH_OTP_EXPIRED',
    });

    // A guess must not learn that this account exists and asked for a code.
    const wrongCode = code === '000000' ? '111111' : '000000';
    for (const identifier of [email, `ghost-${Date.now()}@nowhere.test`]) {
      await expectAppError(await auth.verifyResetCode(identifier, wrongCode), {
        status: 400,
        errorCode: 'ERR_AUTH_INVALID_VERIFICATION_CODE',
      });
    }
  });
});
