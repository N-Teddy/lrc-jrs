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
