import {
  apiPath,
  expect,
  expectAppError,
  expectSuccessResponse,
  test,
} from '../../src/fixtures';

test.describe('Infra — liveness & health', () => {
  test('GET / returns service info', async ({ api }) => {
    const response = await api.get('/');
    const body = await expectSuccessResponse(response);

    expect(body.data.status).toBe('online');
    expect(body.data.service).toContain('LRC');
    expect(typeof body.data.version).toBe('string');
    expect(typeof body.data.minClientVersion).toBe('string');
    expect(Number.isNaN(Date.parse(body.data.serverTime))).toBe(false);
  });

  test('HEAD / returns 200', async ({ api }) => {
    const response = await api.head('/');
    expect(response.status()).toBe(200);
  });

  test('GET /health reports the database as up', async ({ api }) => {
    const response = await api.get('/health');
    const body = await expectSuccessResponse(response);

    expect(body.data.status).toBe('ok');
    expect(body.data.info?.database?.status).toBe('up');
  });

  test('HEAD /health returns 200', async ({ api }) => {
    const response = await api.head('/health');
    expect(response.status()).toBe(200);
  });

  test('GET /api/test-sentry returns a 500 error envelope', async ({ api }) => {
    const response = await api.get(apiPath('/test-sentry'));
    const body = await expectAppError(response, {
      status: 500,
      errorCode: 'ERR_INTERNAL_SERVER',
    });
    expect(body.error).toBe('InternalServerError');
  });
});
