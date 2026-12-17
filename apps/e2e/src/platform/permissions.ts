/**
 * Permission contract for the black-box E2E suite.
 *
 * Every HTTP endpoint must appear in ROUTE_PERMISSION_MATRIX (or be marked
 * public) so tests/99-contract/permissions.spec.ts can assert, for each
 * route: unauthenticated access, each seeded role's outcome, and town-scope
 * enforcement. The matrix describes the *observable contract* — it must be
 * updated when routes or @Authorize rules change.
 */

export type PrincipalRole = 'AP' | 'PC' | 'MEMBER';

export type AuthRequirement =
  | 'public' // no JWT required
  | 'authenticated' // any valid role
  | 'role'; // restricted to `roles`

export interface RoutePermissionCase {
  /** HTTP method, uppercase. */
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  /** Path including the API prefix, e.g. '/api/users'. */
  path: string;
  auth: AuthRequirement;
  /** Roles allowed when auth === 'role'. */
  roles?: PrincipalRole[];
  /**
   * How the target town is resolved for scope checks:
   * - 'none': no town scoping applies
   * - 'query': ?townId= / ?townCode=
   * - 'body': homeTownId / townId in request body
   * - 'param': town resolved from a resource id in the path
   * - 'header': x-town-id header
   */
  townScope?: 'none' | 'query' | 'body' | 'param' | 'header';
  /** Optional key into the payload-builder registry for write requests. */
  bodyBuilder?: string;
  /** Free-form note (e.g. "PC write restricted to home town"). */
  notes?: string;
}

/**
 * Registry of every route and its permission contract.
 * Populated incrementally as endpoint specs are written — the contract spec
 * asserts 100% coverage of this table against discovered routes.
 */
export const ROUTE_PERMISSION_MATRIX: RoutePermissionCase[] = [
  // Public infra
  { method: 'GET', path: '/health', auth: 'public', townScope: 'none' },
  { method: 'GET', path: '/api/towns', auth: 'public', townScope: 'none' },

  // Drive (Reports page)
  {
    method: 'GET',
    path: '/api/activities/report/folders',
    auth: 'role',
    roles: ['AP', 'PC', 'MEMBER'],
    townScope: 'none',
    notes:
      'AP sees every folder; PC and MEMBER only their town folders and the shared ones',
  },
  {
    method: 'GET',
    path: '/api/activities/report/drive-files',
    auth: 'role',
    roles: ['AP', 'PC', 'MEMBER'],
    townScope: 'none',
    notes: 'AP sees every file; PC and MEMBER only their own town files',
  },
  {
    method: 'GET',
    path: '/api/activities/report/drive-file/:fileId/stream',
    auth: 'authenticated',
    townScope: 'param',
    notes:
      'Drive file: own town only (AP all). Report: anyone who may read the activity',
  },
  {
    method: 'GET',
    path: '/api/activities/report/drive-file/:fileId/download',
    auth: 'authenticated',
    townScope: 'param',
    notes: 'Same rule as stream',
  },
  {
    method: 'POST',
    path: '/api/activities/report/drive-upload',
    auth: 'role',
    roles: ['AP', 'PC'],
    townScope: 'body',
    notes: 'PC only into their town folders or shared ones',
  },
  {
    method: 'DELETE',
    path: '/api/activities/report/drive-file/:fileId',
    auth: 'role',
    roles: ['AP', 'PC'],
    townScope: 'param',
    notes: 'PC write on the file town; files without owner: AP only',
  },
  {
    method: 'POST',
    path: '/api/activities/report/drive-folders',
    auth: 'role',
    roles: ['AP', 'PC'],
    townScope: 'body',
  },
  {
    method: 'PATCH',
    path: '/api/activities/report/drive-folders/:id',
    auth: 'role',
    roles: ['AP', 'PC'],
    townScope: 'param',
  },
  {
    method: 'DELETE',
    path: '/api/activities/report/drive-folders/:id',
    auth: 'role',
    roles: ['AP', 'PC'],
    townScope: 'param',
  },

  // Activities read from any participating town
  {
    method: 'GET',
    path: '/api/activities/:id',
    auth: 'authenticated',
    townScope: 'param',
    notes: 'Readable from the host, venue or an included town',
  },
  {
    method: 'GET',
    path: '/api/activities/:id/attendance',
    auth: 'authenticated',
    townScope: 'param',
    notes:
      'Readable from any participating town; readers who do not manage get `people` and no contacts',
  },

  // Reservations from the app
  {
    method: 'POST',
    path: '/api/activities/:id/reservations',
    auth: 'role',
    roles: ['AP', 'PC'],
    townScope: 'body',
    notes: 'Write on body townId, whose reservation link must be active',
  },
  {
    method: 'DELETE',
    path: '/api/activities/:id/reservations/:reservationId',
    auth: 'role',
    roles: ['AP', 'PC'],
    townScope: 'param',
    notes: 'Write on the host town or on the reservation town',
  },
];

export function findRouteCase(
  method: string,
  path: string,
): RoutePermissionCase | undefined {
  const normalizedMethod =
    method.toUpperCase() as RoutePermissionCase['method'];
  return ROUTE_PERMISSION_MATRIX.find(
    (entry) => entry.method === normalizedMethod && entry.path === path,
  );
}
