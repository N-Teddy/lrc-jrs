import { type APIRequestContext, request } from '@playwright/test';
import { env } from '../config/env';

/** Prefixes an API path with the configured global prefix (/api/...). */
export function apiPath(path: string): string {
  const prefix = env.API_PREFIX.replace(/^\/+|\/+$/g, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `/${prefix}${clean}`;
}

/** Bare origin URL (no prefix) for non-API routes like /health. */
export function originUrl(path = '/'): string {
  return new URL(path, env.API_BASE_URL).toString();
}

export async function createApiContext(): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: env.API_BASE_URL,
    timeout: env.REQUEST_TIMEOUT_MS,
    extraHTTPHeaders: {
      Accept: 'application/json',
    },
  });
}
