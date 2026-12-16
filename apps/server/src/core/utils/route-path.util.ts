import type { Request } from 'express';

/**
 * The route pattern of a request ("/api/users/:id"), without its real IDs, so
 * it is safe to log. Undefined when no route matched.
 */
export function routePath(request: Request): string | undefined {
  const route: { path?: string } | undefined = request.route;
  return route?.path;
}
