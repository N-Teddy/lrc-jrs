import { apiPath, expect, expectAppError, test } from '../../src/fixtures';

test.describe('Infra — global auth guard', () => {
  const protectedRoutes: Array<{ method: 'GET' | 'POST'; path: string }> = [
    { method: 'GET', path: '/users' },
    { method: 'GET', path: '/users/stats' },
    { method: 'GET', path: '/notifications' },
    { method: 'GET', path: '/notifications/unread-count' },
    { method: 'GET', path: '/dashboard/overview' },
    { method: 'POST', path: '/activities' },
    { method: 'GET', path: '/registration-links' },
  ];

  for (const route of protectedRoutes) {
    test(`${route.method} ${route.path} rejects unauthenticated requests`, async ({
      api,
    }) => {
      const response =
        route.method === 'GET'
          ? await api.get(apiPath(route.path))
          : await api.post(apiPath(route.path), { data: {} });

      await expectAppError(response, {
        status: 401,
        errorCode: 'ERR_UNAUTHORIZED',
      });
    });
  }
});
