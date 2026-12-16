import {
  AuthClient,
  apiPath,
  expect,
  expectAppError,
  expectSuccessResponse,
  expectUserShape,
  loginAs,
  PRINCIPALS,
  readJson,
  test,
} from '../../src/fixtures';

const NEW_PERMANENT_PASSWORD = 'E2eSetupPermanent456!';

async function tempLogin(auth: AuthClient) {
  const principal = PRINCIPALS.tempPassword;
  const result = await auth.login(principal.identifier, principal.password);
  expect(result.status).toBe(200);
  expect(result.data.setupToken).toBeTruthy();
  return result.data.setupToken as string;
}

test.describe('Auth — complete-setup (temporary password flow)', () => {
  test('rejects requests without a token', async ({ api }) => {
    const response = await api.post(apiPath('/auth/complete-setup'), {
      data: { newPassword: NEW_PERMANENT_PASSWORD },
    });
    await expectAppError(response, { status: 401 });
  });

  test('rejects an access token — setup requires a setup-purpose JWT', async ({
    api,
    auth,
  }) => {
    // A fully logged-in user (permanent password already set) cannot use its
    // access token here: the endpoint only accepts purpose=setup tokens.
    const session = await loginAs(auth, 'memberDla');
    const response = await api.post(apiPath('/auth/complete-setup'), {
      headers: AuthClient.authHeaders(session.accessToken),
      data: { newPassword: NEW_PERMANENT_PASSWORD },
    });
    await expectAppError(response, {
      status: 401,
      errorCode: 'ERR_AUTH_INVALID_TOKEN',
    });
  });

  test('rejects a malformed bearer token', async ({ api }) => {
    const response = await api.post(apiPath('/auth/complete-setup'), {
      headers: { Authorization: 'Bearer garbage' },
      data: { newPassword: NEW_PERMANENT_PASSWORD },
    });
    await expectAppError(response, { status: 401 });
  });

  test('rejects a new password shorter than 8 characters', async ({
    api,
    auth,
  }) => {
    const setupToken = await tempLogin(auth);
    const response = await api.post(apiPath('/auth/complete-setup'), {
      headers: AuthClient.authHeaders(setupToken),
      data: { newPassword: 'short' },
    });
    await expectAppError(response, { status: 400 });
  });

  test('a setup token is not accepted on regular authenticated routes', async ({
    api,
    auth,
  }) => {
    const setupToken = await tempLogin(auth);
    const response = await api.get(apiPath('/auth/me'), {
      headers: AuthClient.authHeaders(setupToken),
    });
    await expectAppError(response, {
      status: 401,
      errorCode: 'ERR_AUTH_INVALID_TOKEN',
    });
  });

  // NOTE: this test permanently converts the seeded temp-password principal
  // into a permanent-password ACTIVE user. It must stay last in this file —
  // the seed is only rebuilt when the Playwright webServer restarts.
  test('completes setup: issues a session and retires the temporary password', async ({
    api,
    auth,
  }) => {
    const principal = PRINCIPALS.tempPassword;
    const setupToken = await tempLogin(auth);

    const response = await api.post(apiPath('/auth/complete-setup'), {
      headers: AuthClient.authHeaders(setupToken),
      data: { newPassword: NEW_PERMANENT_PASSWORD },
    });
    const body = await expectSuccessResponse(response, {
      successCode: 'SUCCESS_AUTH_SETUP_COMPLETED',
    });

    const data = body.data;
    expect(typeof data.accessToken).toBe('string');
    expect(data.accessToken.split('.')).toHaveLength(3);
    expect(data.refreshToken).toMatch(/^[a-f0-9]{64}$/);
    expect(data.expiresIn).toBe(2592000);
    expectUserShape(data.user);
    expect(data.user.account.status).toBe('ACTIVE');

    // The new permanent password logs in normally.
    const relogin = await auth.login(
      principal.identifier,
      NEW_PERMANENT_PASSWORD,
    );
    expect(relogin.status).toBe(200);
    expect(relogin.body.successCode).toBe('SUCCESS_AUTH_LOGIN');
    expect(relogin.data.requiresPasswordChange).toBe(false);
    expect(relogin.data.accessToken).toBeTruthy();

    // The temporary password no longer works.
    const oldPassword = await auth.login(
      principal.identifier,
      principal.password,
    );
    expect(oldPassword.status).toBe(401);
    expect(oldPassword.body.errorCode).toBe('ERR_AUTH_INVALID_CREDENTIALS');

    // The issued access token is usable immediately.
    const me = await api.get(apiPath('/auth/me'), {
      headers: AuthClient.authHeaders(data.accessToken),
    });
    const meBody = await readJson(me);
    expect(me.status()).toBe(200);
    expect(meBody.data.id).toBe(data.user.id);
  });
});
