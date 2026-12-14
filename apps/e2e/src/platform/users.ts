import type { APIRequestContext, APIResponse } from '@playwright/test';
import { apiPath } from './api-client';
import type { MultipartFile } from './multipart';

/** Scalar fields plus optional file parts for multipart/form-data posts. */
export type MultipartFields = Record<
  string,
  string | number | boolean | MultipartFile
>;

/**
 * Thin black-box client for /api/users/* endpoints. Returns raw APIResponses —
 * callers assert status/envelope so negative paths use the same surface.
 * `token` is an access token; pass undefined for unauthenticated calls.
 */
export class UsersClient {
  constructor(private readonly api: APIRequestContext) {}

  private auth(token?: string): Record<string, string> {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  list(
    token: string | undefined,
    params: Record<string, unknown> = {},
    headers: Record<string, string> = {},
  ): Promise<APIResponse> {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        qs.set(key, String(value));
      }
    }
    const suffix = qs.size ? `?${qs.toString()}` : '';
    return this.api.get(apiPath(`/users${suffix}`), {
      headers: { ...this.auth(token), ...headers },
    });
  }

  stats(
    token: string | undefined,
    params: Record<string, unknown> = {},
    headers: Record<string, string> = {},
  ): Promise<APIResponse> {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        qs.set(key, String(value));
      }
    }
    const suffix = qs.size ? `?${qs.toString()}` : '';
    return this.api.get(apiPath(`/users/stats${suffix}`), {
      headers: { ...this.auth(token), ...headers },
    });
  }

  get(
    token: string | undefined,
    id: string,
    headers: Record<string, string> = {},
  ): Promise<APIResponse> {
    return this.api.get(apiPath(`/users/${id}`), {
      headers: { ...this.auth(token), ...headers },
    });
  }

  create(
    token: string | undefined,
    payload: Record<string, unknown>,
    options: {
      headers?: Record<string, string>;
      multipart?: MultipartFields;
    } = {},
  ): Promise<APIResponse> {
    return this.api.post(apiPath('/users'), {
      headers: { ...this.auth(token), ...options.headers },
      ...this.bodyOrMultipart(payload, options.multipart),
    });
  }

  update(
    token: string | undefined,
    id: string,
    payload: Record<string, unknown>,
    options: {
      headers?: Record<string, string>;
      multipart?: MultipartFields;
    } = {},
  ): Promise<APIResponse> {
    return this.api.patch(apiPath(`/users/${id}`), {
      headers: { ...this.auth(token), ...options.headers },
      ...this.bodyOrMultipart(payload, options.multipart),
    });
  }

  updateRole(
    token: string | undefined,
    id: string,
    role: string,
  ): Promise<APIResponse> {
    return this.api.patch(apiPath(`/users/${id}/role`), {
      headers: this.auth(token),
      data: { role },
    });
  }

  /**
   * Playwright rejects `data` combined with `multipart`, so scalar payload
   * fields are folded into the multipart form when files are attached.
   */
  private bodyOrMultipart(
    payload: Record<string, unknown>,
    multipart?: MultipartFields,
  ): { data: Record<string, unknown> } | { multipart: MultipartFields } {
    if (!multipart) return { data: payload };
    const form: MultipartFields = {};
    for (const [key, value] of Object.entries(payload)) {
      if (value === undefined || value === null) continue;
      form[key] =
        typeof value === 'object' ? JSON.stringify(value) : String(value);
    }
    return { multipart: { ...form, ...multipart } };
  }

  updateLanguage(token: string, language: string): Promise<APIResponse> {
    return this.api.patch(apiPath('/users/preferences/language'), {
      headers: this.auth(token),
      data: { language },
    });
  }

  remove(
    token: string | undefined,
    id: string,
    headers: Record<string, string> = {},
  ): Promise<APIResponse> {
    return this.api.delete(apiPath(`/users/${id}`), {
      headers: { ...this.auth(token), ...headers },
    });
  }

  updateAccess(
    token: string | undefined,
    id: string,
    payload: Record<string, unknown>,
  ): Promise<APIResponse> {
    return this.api.patch(apiPath(`/users/${id}/access`), {
      headers: this.auth(token),
      data: payload,
    });
  }

  transfer(
    token: string | undefined,
    id: string,
    payload: Record<string, unknown>,
  ): Promise<APIResponse> {
    return this.api.post(apiPath(`/users/${id}/transfer`), {
      headers: this.auth(token),
      data: payload,
    });
  }

  changePc(
    token: string | undefined,
    payload: Record<string, unknown>,
  ): Promise<APIResponse> {
    return this.api.post(apiPath('/users/change-pc'), {
      headers: this.auth(token),
      data: payload,
    });
  }
}
