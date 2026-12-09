import type { APIRequestContext, APIResponse } from '@playwright/test';
import { apiPath } from './api-client';
import { readJson } from './assertions';

export interface LoginTokens {
  accessToken?: string;
  refreshToken?: string;
  user?: Record<string, unknown>;
  requiresPasswordChange?: boolean;
  setupToken?: string;
}

export interface LoginResult {
  status: number;
  body: any;
  /** Unwrapped `data` payload (falls back to the whole body). */
  data: LoginTokens & Record<string, any>;
}

/**
 * Thin black-box client for the /api/auth/* endpoints. It never asserts —
 * callers decide which status/envelope to expect so negative paths can be
 * tested through the same surface.
 */
export class AuthClient {
  constructor(private readonly api: APIRequestContext) {}

  static authHeaders(token: string) {
    return { Authorization: `Bearer ${token}` };
  }

  async login(identifier: string, password: string): Promise<LoginResult> {
    const response = await this.api.post(apiPath('/auth/login'), {
      data: { identifier, password },
    });
    const body = await readJson(response);
    return {
      status: response.status(),
      body,
      data: body?.data ?? body ?? {},
    };
  }

  async completeSetup(
    setupToken: string,
    newPassword: string,
  ): Promise<APIResponse> {
    return this.api.post(apiPath('/auth/complete-setup'), {
      headers: AuthClient.authHeaders(setupToken),
      data: { newPassword },
    });
  }

  async refresh(refreshToken: string): Promise<APIResponse> {
    return this.api.post(apiPath('/auth/refresh'), {
      data: { refreshToken },
    });
  }

  async logout(
    accessToken: string,
    refreshToken?: string,
  ): Promise<APIResponse> {
    return this.api.post(apiPath('/auth/logout'), {
      headers: AuthClient.authHeaders(accessToken),
      data: refreshToken ? { refreshToken } : {},
    });
  }

  async me(accessToken: string): Promise<APIResponse> {
    return this.api.get(apiPath('/auth/me'), {
      headers: AuthClient.authHeaders(accessToken),
    });
  }

  async changePassword(
    accessToken: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<APIResponse> {
    return this.api.post(apiPath('/auth/change-password'), {
      headers: AuthClient.authHeaders(accessToken),
      data: { currentPassword, newPassword },
    });
  }

  async forgotPassword(
    identifier: string,
    channel?: 'whatsapp' | 'email' | 'auto',
  ): Promise<APIResponse> {
    return this.api.post(apiPath('/auth/forgot-password'), {
      data: { identifier, ...(channel ? { channel } : {}) },
    });
  }

  async verifyResetCode(
    identifier: string,
    code: string,
  ): Promise<APIResponse> {
    return this.api.post(apiPath('/auth/verify-reset-code'), {
      data: { identifier, code },
    });
  }

  async resetPassword(
    resetToken: string,
    newPassword: string,
  ): Promise<APIResponse> {
    return this.api.post(apiPath('/auth/reset-password'), {
      data: { resetToken, newPassword },
    });
  }
}
