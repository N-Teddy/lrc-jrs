import { env } from '../../src/config/env';
import {
  AuthClient,
  apiPath,
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  PRINCIPALS,
  test,
} from '../../src/fixtures';

const SEED_PASSWORD = env.E2E_SEED_PASSWORD;
const CHANGED_PASSWORD = 'E2eChangedPassword456!';

test.describe('Auth — change-password (authenticated)', () => {
  test('changes the password and the new one works for login', async ({
    api,
    auth,
  }) => {
    const session = await loginAs(auth, 'memberDla');
    const principal = PRINCIPALS.memberDla;

    try {
      const response = await api.post(apiPath('/auth/change-password'), {
        headers: AuthClient.authHeaders(session.accessToken),
        data: {
          currentPassword: SEED_PASSWORD,
          newPassword: CHANGED_PASSWORD,
        },
      });
      await expectSuccessResponse(response, {
        successCode: 'SUCCESS_AUTH_PASSWORD_UPDATED',
      });

      // New password logs in; old password no longer does.
      const withNew = await auth.login(principal.identifier, CHANGED_PASSWORD);
      expect(withNew.status).toBe(200);
      expect(withNew.body.successCode).toBe('SUCCESS_AUTH_LOGIN');

      const withOld = await auth.login(principal.identifier, SEED_PASSWORD);
      expect(withOld.status).toBe(401);
      expect(withOld.body.errorCode).toBe('ERR_AUTH_INVALID_CREDENTIALS');
    } finally {
      // Restore the seeded credential so later specs can log in as memberDla.
      const restoreLogin = await auth.login(
        principal.identifier,
        CHANGED_PASSWORD,
      );
      if (restoreLogin.data?.accessToken) {
        await api.post(apiPath('/auth/change-password'), {
          headers: AuthClient.authHeaders(restoreLogin.data.accessToken),
          data: {
            currentPassword: CHANGED_PASSWORD,
            newPassword: SEED_PASSWORD,
          },
        });
      }
    }
  });

  test('rejects an incorrect current password', async ({ api, auth }) => {
    const session = await loginAs(auth, 'pcDla');
    const response = await api.post(apiPath('/auth/change-password'), {
      headers: AuthClient.authHeaders(session.accessToken),
      data: {
        currentPassword: 'WrongCurrentPassword1!',
        newPassword: CHANGED_PASSWORD,
      },
    });
    await expectAppError(response, {
      status: 400,
      errorCode: 'ERR_AUTH_CURRENT_PASSWORD_INCORRECT',
    });
  });

  test('requires authentication', async ({ api }) => {
    const response = await api.post(apiPath('/auth/change-password'), {
      data: {
        currentPassword: SEED_PASSWORD,
        newPassword: CHANGED_PASSWORD,
      },
    });
    await expectAppError(response, { status: 401 });
  });

  test('rejects invalid payloads', async ({ api, auth }) => {
    const session = await loginAs(auth, 'pcYde');
    const headers = AuthClient.authHeaders(session.accessToken);

    // Missing fields
    let response = await api.post(apiPath('/auth/change-password'), {
      headers,
      data: {},
    });
    await expectAppError(response, { status: 400 });

    // newPassword below MinLength(8)
    response = await api.post(apiPath('/auth/change-password'), {
      headers,
      data: { currentPassword: SEED_PASSWORD, newPassword: 'short' },
    });
    await expectAppError(response, { status: 400 });
  });

  test('refuses digit runs and digits-only passwords', async ({
    api,
    auth,
  }) => {
    const session = await loginAs(auth, 'pcYde');
    const headers = AuthClient.authHeaders(session.accessToken);

    for (const newPassword of [
      '1234567890',
      '0987654321',
      'Abc12345678!',
      '20031999',
    ]) {
      const response = await api.post(apiPath('/auth/change-password'), {
        headers,
        data: { currentPassword: SEED_PASSWORD, newPassword },
      });
      await expectAppError(response, { status: 400 });
    }
  });
});
