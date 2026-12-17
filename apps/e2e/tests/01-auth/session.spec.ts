import {
  AuthClient,
  apiPath,
  expect,
  expectAppError,
  expectSuccessResponse,
  expectUserShape,
  loginAs,
  readJson,
  test,
} from '../../src/fixtures';

test.describe('Auth — session (refresh / logout / me)', () => {
  test('refresh rotates tokens and the new access token works', async ({
    auth,
  }) => {
    const session = await loginAs(auth, 'pcDla');

    const response = await auth.refresh(session.refreshToken as string);
    const body = await expectSuccessResponse(response, {
      successCode: 'SUCCESS_AUTH_TOKEN_REFRESHED',
    });

    const data = body.data;
    expect(typeof data.accessToken).toBe('string');
    expect(typeof data.refreshToken).toBe('string');
    expect(data.refreshToken).not.toBe(session.refreshToken);
    expect(data.expiresIn).toBe(2592000);

    const me = await auth.me(data.accessToken);
    const meBody = await expectSuccessResponse(me);
    expectUserShape(meBody.data);
    expect(meBody.data.id).toBe(session.user?.id);
  });

  test('a rotated refresh token is refused and the new one keeps working', async ({
    auth,
  }) => {
    const session = await loginAs(auth, 'pcDla');

    const first = await auth.refresh(session.refreshToken as string);
    await expectSuccessResponse(first, {
      successCode: 'SUCCESS_AUTH_TOKEN_REFRESHED',
    });
    const rotated = (await readJson(first)).data;

    // Replaying the old token is rejected...
    const replay = await auth.refresh(session.refreshToken as string);
    await expectAppError(replay, {
      status: 401,
      errorCode: 'ERR_AUTH_INVALID_TOKEN',
    });

    // ...but two requests that refresh at the same moment are not an attack:
    // sessions are only ended when the old token comes back much later.
    const next = await auth.refresh(rotated.refreshToken);
    await expectSuccessResponse(next, {
      successCode: 'SUCCESS_AUTH_TOKEN_REFRESHED',
    });
  });

  test('refresh rejects unknown and missing tokens', async ({ api, auth }) => {
    const garbage = await auth.refresh('f'.repeat(64));
    await expectAppError(garbage, {
      status: 401,
      errorCode: 'ERR_AUTH_INVALID_TOKEN',
    });

    const empty = await api.post(apiPath('/auth/refresh'), { data: {} });
    await expectAppError(empty, { status: 400 });

    const noBody = await api.post(apiPath('/auth/refresh'));
    await expectAppError(noBody, { status: 400 });
  });

  test('logout ends this device only: its tokens stop working, the other device stays signed in', async ({
    auth,
  }) => {
    const leaving = await loginAs(auth, 'memberDla');
    const staying = await loginAs(auth, 'memberDla');

    const logout = await auth.logout(leaving.accessToken, leaving.refreshToken);
    await expectSuccessResponse(logout, {
      successCode: 'SUCCESS_AUTH_LOGOUT',
    });

    // The device that signed out can neither call the API nor refresh.
    await expectAppError(await auth.me(leaving.accessToken), {
      status: 401,
      errorCode: 'ERR_AUTH_TOKEN_EXPIRED',
    });
    await expectAppError(await auth.refresh(leaving.refreshToken as string), {
      status: 401,
      errorCode: 'ERR_AUTH_INVALID_TOKEN',
    });

    // The other device keeps both its access and its refresh token.
    await expectSuccessResponse(await auth.me(staying.accessToken));
    const refreshed = await auth.refresh(staying.refreshToken as string);
    const body = await expectSuccessResponse(refreshed, {
      successCode: 'SUCCESS_AUTH_TOKEN_REFRESHED',
    });
    await expectSuccessResponse(await auth.me(body.data.accessToken));

    // Sending the old token again later is not taken for theft.
    await expectAppError(await auth.refresh(leaving.refreshToken as string), {
      status: 401,
      errorCode: 'ERR_AUTH_INVALID_TOKEN',
    });
    await expectSuccessResponse(
      await auth.refresh(body.data.refreshToken as string),
    );
  });

  test('a refreshed access token of a signed-out device stops working too', async ({
    auth,
  }) => {
    const session = await loginAs(auth, 'pcYde');
    const refreshed = await expectSuccessResponse(
      await auth.refresh(session.refreshToken as string),
    );
    const { accessToken, refreshToken } = refreshed.data;

    await expectSuccessResponse(await auth.logout(accessToken, refreshToken));

    for (const token of [session.accessToken, accessToken]) {
      await expectAppError(await auth.me(token), {
        status: 401,
        errorCode: 'ERR_AUTH_TOKEN_EXPIRED',
      });
    }
  });

  test('logout requires a refreshToken field in the body', async ({
    api,
    auth,
  }) => {
    const session = await loginAs(auth, 'pcYde');

    // The DTO marks refreshToken as required — an empty/missing body is a
    // validation error even though the service treats it as optional.
    const noBody = await api.post(apiPath('/auth/logout'), {
      headers: AuthClient.authHeaders(session.accessToken),
    });
    await expectAppError(noBody, { status: 400 });

    const emptyObject = await api.post(apiPath('/auth/logout'), {
      headers: AuthClient.authHeaders(session.accessToken),
      data: {},
    });
    await expectAppError(emptyObject, { status: 400 });
  });

  test('logout requires authentication', async ({ api }) => {
    const response = await api.post(apiPath('/auth/logout'), { data: {} });
    await expectAppError(response, { status: 401 });
  });

  test('me returns the authenticated user profile', async ({ auth }) => {
    const session = await loginAs(auth, 'ap');
    const result = await auth.me(session.accessToken);

    const body = await expectSuccessResponse(result);
    expectUserShape(body.data);
    expect(body.data.id).toBe(session.user?.id);
    expect(body.data.role).toBe('AP');
    expect(body.data.account.hasAppAccess).toBe(true);
  });

  test('me rejects missing and malformed tokens', async ({ api }) => {
    // No token at all
    let response = await api.get(apiPath('/auth/me'));
    await expectAppError(response, { status: 401 });

    // Malformed bearer token
    response = await api.get(apiPath('/auth/me'), {
      headers: { Authorization: 'Bearer not-a-jwt' },
    });
    await expectAppError(response, { status: 401 });
  });
});
