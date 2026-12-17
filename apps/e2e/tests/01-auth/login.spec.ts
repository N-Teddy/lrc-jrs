import {
  apiPath,
  expect,
  expectAppError,
  expectUserShape,
  PRINCIPALS,
  test,
} from '../../src/fixtures';
import { decodeJwtPayload } from './helpers';

test.describe('Auth — login', () => {
  test('logs in with email and returns a full session', async ({ auth }) => {
    const principal = PRINCIPALS.memberDla;
    const result = await auth.login(principal.identifier, principal.password);

    expect(result.status).toBe(200);
    expect(result.body.success).toBe(true);
    expect(result.body.successCode).toBe('SUCCESS_AUTH_LOGIN');

    const data = result.data;
    expect(typeof data.accessToken).toBe('string');
    expect(data.accessToken!.split('.')).toHaveLength(3);
    expect(decodeJwtPayload(data.accessToken!).purpose).toBe('access');
    expect(data.refreshToken).toMatch(/^[a-f0-9]{64}$/);
    expect(data.expiresIn).toBe(2592000);
    expect(data.requiresPasswordChange).toBe(false);
    expectUserShape(data.user);
    expect(data.user!.email).toBe(principal.identifier);
    expect(data.user!.role).toBe('MEMBER');
  });

  test('logs in with a phone number identifier', async ({ auth }) => {
    const principal = PRINCIPALS.ap;

    for (const identifier of ['+237679000001', '237679000001', '679000001']) {
      const result = await auth.login(identifier, principal.password);
      expect(
        result.status,
        `login with identifier "${identifier}" should succeed`,
      ).toBe(200);
      expect(result.body.successCode).toBe('SUCCESS_AUTH_LOGIN');
      expect(result.data.accessToken).toBeTruthy();
    }

    // A non-existent phone number gets the same generic 401.
    const missing = await auth.login('237600000000', principal.password);
    expect(missing.status).toBe(401);
    expect(missing.body.errorCode).toBe('ERR_AUTH_INVALID_CREDENTIALS');
  });

  test('logs in with a temporary password and receives a setup token', async ({
    auth,
  }) => {
    const principal = PRINCIPALS.tempPassword;
    const result = await auth.login(principal.identifier, principal.password);

    expect(result.status).toBe(200);
    expect(result.body.successCode).toBe('SUCCESS_AUTH_TEMP_PASSWORD_VERIFIED');

    const data = result.data;
    expect(data.requiresPasswordChange).toBe(true);
    expect(typeof data.setupToken).toBe('string');
    expect(decodeJwtPayload(data.setupToken!).purpose).toBe('setup');
    expect(data.accessToken).toBeUndefined();
    expect(data.refreshToken).toBeUndefined();
    expectUserShape(data.user);
    expect((data.user!.account as any).status).toBe('MUST_CHANGE_PASSWORD');
  });

  test('rejects a wrong password with ERR_AUTH_INVALID_CREDENTIALS', async ({
    auth,
  }) => {
    const principal = PRINCIPALS.memberDla;
    const result = await auth.login(
      principal.identifier,
      'DefinitelyWrongPassword1!',
    );

    expect(result.status).toBe(401);
    expect(result.body.success).toBe(false);
    expect(result.body.errorCode).toBe('ERR_AUTH_INVALID_CREDENTIALS');
  });

  test('rejects an unknown identifier without revealing the account', async ({
    auth,
  }) => {
    const result = await auth.login('nobody@nowhere.test', 'SomePassword1!');

    expect(result.status).toBe(401);
    expect(result.body.errorCode).toBe('ERR_AUTH_INVALID_CREDENTIALS');
  });

  test('a user without app access gets the general refusal', async ({
    auth,
  }) => {
    // They have no password, so the answer never mentions the missing access.
    const principal = PRINCIPALS.memberYdeNoAccess;
    const result = await auth.login(principal.identifier, principal.password);

    expect(result.status).toBe(401);
    expect(result.body.success).toBe(false);
    expect(result.body.errorCode).toBe('ERR_AUTH_INVALID_CREDENTIALS');
  });

  test('rejects invalid payloads with 400', async ({ api }) => {
    // Missing fields
    let response = await api.post(apiPath('/auth/login'), { data: {} });
    await expectAppError(response, { status: 400 });

    // Non-whitelisted property
    response = await api.post(apiPath('/auth/login'), {
      data: {
        identifier: 'a@b.c',
        password: '123456',
        role: 'AP',
      },
    });
    await expectAppError(response, { status: 400 });
  });

  test('a short wrong password is wrong credentials, not a bad request', async ({
    auth,
  }) => {
    const result = await auth.login(PRINCIPALS.memberDla.identifier, '123');

    expect(result.status).toBe(401);
    expect(result.body.errorCode).toBe('ERR_AUTH_INVALID_CREDENTIALS');
  });

  test('an unknown account takes as long to refuse as a wrong password', async ({
    auth,
  }) => {
    const timed = async (identifier: string) => {
      const started = Date.now();
      const result = await auth.login(identifier, 'WrongPassword1!');
      expect(result.status).toBe(401);
      return Date.now() - started;
    };
    const known = await timed(PRINCIPALS.pcYde.identifier);
    const unknown = await timed(`nobody-${Date.now()}@nowhere.test`);

    // Both compare a password hash, which takes far longer than a lookup.
    expect(unknown).toBeGreaterThan(known * 0.4);
  });

  test('limits repeated logins for one account to six a minute', async ({
    auth,
  }) => {
    const identifier = `rate-limit-${Date.now()}@nowhere.test`;
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 7; attempt++) {
      statuses.push((await auth.login(identifier, 'WrongPassword1!')).status);
    }

    expect(statuses).toEqual([401, 401, 401, 401, 401, 401, 429]);
  });
});
