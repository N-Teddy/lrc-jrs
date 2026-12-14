import type { APIRequestContext, APIResponse } from '@playwright/test';
import { apiPath } from './api-client';
import type { MultipartFields } from './users';

/**
 * Thin black-box client for /api/registration-links/* (admin) and
 * /api/public/registration/* (unauthenticated intake). Returns raw
 * APIResponses — callers assert status/envelope.
 */
export class RegistrationLinksClient {
  constructor(private readonly api: APIRequestContext) {}

  private auth(token?: string): Record<string, string> {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  // ---- Admin endpoints (AP/PC only) ----

  create(
    token: string | undefined,
    payload: Record<string, unknown> = {},
  ): Promise<APIResponse> {
    return this.api.post(apiPath('/registration-links'), {
      headers: this.auth(token),
      data: payload,
    });
  }

  list(
    token: string | undefined,
    params: Record<string, unknown> = {},
  ): Promise<APIResponse> {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        qs.set(key, String(value));
      }
    }
    const suffix = qs.size ? `?${qs.toString()}` : '';
    return this.api.get(apiPath(`/registration-links${suffix}`), {
      headers: this.auth(token),
    });
  }

  deactivate(token: string | undefined, id: string): Promise<APIResponse> {
    return this.api.delete(apiPath(`/registration-links/${id}`), {
      headers: this.auth(token),
    });
  }

  pendingReviews(
    token: string | undefined,
    params: Record<string, unknown> = {},
  ): Promise<APIResponse> {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        qs.set(key, String(value));
      }
    }
    const suffix = qs.size ? `?${qs.toString()}` : '';
    return this.api.get(
      apiPath(`/registration-links/pending-reviews${suffix}`),
      {
        headers: this.auth(token),
      },
    );
  }

  review(
    token: string | undefined,
    memberId: string,
    payload: Record<string, unknown>,
  ): Promise<APIResponse> {
    return this.api.patch(apiPath(`/registration-links/review/${memberId}`), {
      headers: this.auth(token),
      data: payload,
    });
  }

  // ---- Public endpoints (no auth) ----

  publicInfo(linkToken: string): Promise<APIResponse> {
    return this.api.get(apiPath(`/public/registration/${linkToken}`));
  }

  /**
   * Submits an intake form. When `multipart` carries an `avatar` file the
   * scalar fields are folded into the multipart body (Playwright rejects
   * `data` combined with `multipart`).
   */
  publicSubmit(
    linkToken: string,
    payload: Record<string, unknown>,
    options: { multipart?: MultipartFields } = {},
  ): Promise<APIResponse> {
    const multipart = options.multipart;
    if (!multipart) {
      return this.api.post(apiPath(`/public/registration/${linkToken}`), {
        data: payload,
      });
    }
    const form: MultipartFields = {};
    for (const [key, value] of Object.entries(payload)) {
      if (value === undefined || value === null) continue;
      form[key] =
        typeof value === 'object' ? JSON.stringify(value) : String(value);
    }
    return this.api.post(apiPath(`/public/registration/${linkToken}`), {
      multipart: { ...form, ...multipart },
    });
  }
}
