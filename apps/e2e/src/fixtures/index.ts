import type { APIRequestContext } from '@playwright/test';
import { test as base, expect, request } from '@playwright/test';
import { env } from '../config/env';
import { ActivitiesClient } from '../platform/activities';
import { createApiContext } from '../platform/api-client';
import { AuthClient } from '../platform/auth';
import { CaptureClient } from '../platform/channels/capture';
import { resetRateLimits } from '../platform/rate-limits';
import { RegistrationLinksClient } from '../platform/registration-links';
import { UsersClient } from '../platform/users';
import type { PrincipalKey } from './principals';
import { PRINCIPALS } from './principals';

export interface AuthSession {
  principalKey: PrincipalKey;
  accessToken: string;
  refreshToken?: string;
  user?: Record<string, unknown>;
}

interface E2EFixtures {
  /** Unauthenticated API request context bound to API_BASE_URL. */
  api: APIRequestContext;
  /** Auth client for /api/auth/* endpoints. */
  auth: AuthClient;
  /** Capture client for the mock gateway (WhatsApp/Expo/SMTP). */
  captures: CaptureClient;
  /** Client for /api/users/* endpoints. */
  users: UsersClient;
  /** Client for /api/activities/* endpoints (CRUD, attendance, reports, drive). */
  activities: ActivitiesClient;
  /** Client for /api/registration-links/* and /api/public/registration/*. */
  registrationLinks: RegistrationLinksClient;
  /** Runs for every test, so that one test can't use up the limits of the next. */
  freshRateLimits: undefined;
}

export const test = base.extend<E2EFixtures>({
  freshRateLimits: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright fixture signature requires a destructured first argument
    async ({}, use) => {
      await resetRateLimits();
      await use(undefined);
    },
    { auto: true },
  ],

  // biome-ignore lint/correctness/noEmptyPattern: Playwright fixture signature requires a destructured first argument
  api: async ({}, use) => {
    const api = await createApiContext();
    await use(api);
    await api.dispose();
  },

  auth: async ({ api }, use) => {
    await use(new AuthClient(api));
  },

  users: async ({ api }, use) => {
    await use(new UsersClient(api));
  },

  activities: async ({ api }, use) => {
    await use(new ActivitiesClient(api));
  },

  registrationLinks: async ({ api }, use) => {
    await use(new RegistrationLinksClient(api));
  },

  // biome-ignore lint/correctness/noEmptyPattern: Playwright fixture signature requires a destructured first argument
  captures: async ({}, use) => {
    const captures = new CaptureClient(env.MOCK_BASE_URL);
    await captures.clear().catch(() => {});
    await use(captures);
    await captures.clear().catch(() => {});
  },
});

export { ActivitiesClient } from '../platform/activities';
export { apiPath, createApiContext, originUrl } from '../platform/api-client';
export {
  expectAppError,
  expectMemberShape,
  expectPaginationShape,
  expectSuccessResponse,
  expectUserShape,
  readJson,
} from '../platform/assertions';
export { AuthClient } from '../platform/auth';
export { CaptureClient } from '../platform/channels/capture';
export * from '../platform/data-builders';
export * from '../platform/multipart';
export type {
  AuthRequirement,
  PrincipalRole,
  RoutePermissionCase,
} from '../platform/permissions';
export {
  findRouteCase,
  ROUTE_PERMISSION_MATRIX,
} from '../platform/permissions';
export { RegistrationLinksClient } from '../platform/registration-links';
export type { TownRef } from '../platform/towns';
export {
  findTownByCode,
  listTowns,
  requireTownByCode,
} from '../platform/towns';
export { UsersClient } from '../platform/users';
export type { Principal, PrincipalKey } from './principals';
export {
  getPrincipal,
  LOGIN_CAPABLE_PRINCIPALS,
  PRINCIPALS,
} from './principals';
export { expect };

/**
 * Logs in a seeded principal and returns its tokens. Throws on failure —
 * use AuthClient.login directly when a failed login is the thing under test.
 */
export async function loginAs(
  auth: AuthClient,
  principalKey: PrincipalKey,
): Promise<AuthSession> {
  const principal = PRINCIPALS[principalKey];
  const result = await auth.login(principal.identifier, principal.password);
  if (result.status !== 200 || !result.data?.accessToken) {
    throw new Error(
      `Login failed for principal "${principalKey}" ` +
        `(${principal.identifier}): ${result.status} ${JSON.stringify(result.body)}`,
    );
  }
  return {
    principalKey,
    accessToken: result.data.accessToken,
    refreshToken: result.data.refreshToken,
    user: result.data.user,
  };
}

export { request };
