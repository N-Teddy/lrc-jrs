import type { APIResponse } from '@playwright/test';
import { expect } from '@playwright/test';

export interface SuccessExpectation {
  /** Expected HTTP status. Defaults to 200. */
  status?: number;
  /** Optional successCode assertion. */
  successCode?: string;
  /** Set false for endpoints that legitimately return no data payload. */
  hasData?: boolean;
}

export async function readJson(response: APIResponse): Promise<any> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Asserts the standard success envelope produced by
 * TransformResponseInterceptor:
 * { success: true, statusCode, data, timestamp, successCode? }
 */
export async function expectSuccessResponse(
  response: APIResponse,
  expected: SuccessExpectation = {},
): Promise<any> {
  const status = expected.status ?? 200;
  const body = await readJson(response);
  expect(
    response.status(),
    `Expected ${status} but got ${response.status()}: ${JSON.stringify(body)}`,
  ).toBe(status);
  expect(body, 'Response body should be JSON').not.toBeNull();
  expect(body.success).toBe(true);
  expect(body.statusCode).toBe(status);
  expect(typeof body.timestamp).toBe('string');
  if (expected.successCode) {
    expect(body.successCode).toBe(expected.successCode);
  }
  if (expected.hasData !== false) {
    expect(body).toHaveProperty('data');
  }
  return body;
}

export interface ErrorExpectation {
  status: number;
  /** Assert a specific machine-readable errorCode when known. */
  errorCode?: string;
  /** Substring that must appear in the human-readable message. */
  messageContains?: string;
}

/**
 * Asserts the standard error envelope produced by the exception filters:
 * { success: false, statusCode, errorCode, error, message, path, timestamp }
 */
export async function expectAppError(
  response: APIResponse,
  expected: ErrorExpectation,
): Promise<any> {
  const body = await readJson(response);
  expect(
    response.status(),
    `Expected ${expected.status} but got ${response.status()}: ${JSON.stringify(body)}`,
  ).toBe(expected.status);
  expect(body, 'Error body should be JSON').not.toBeNull();
  expect(body.success).toBe(false);
  expect(body.statusCode).toBe(expected.status);
  expect(body).toHaveProperty('errorCode');
  expect(body).toHaveProperty('error');
  expect(body).toHaveProperty('message');
  expect(body).toHaveProperty('path');
  expect(typeof body.timestamp).toBe('string');
  if (expected.errorCode) {
    expect(body.errorCode).toBe(expected.errorCode);
  }
  if (expected.messageContains) {
    expect(String(body.message)).toContain(expected.messageContains);
  }
  return body;
}

export function expectUserShape(user: any) {
  expect(user).toBeDefined();
  expect(typeof user).toBe('object');
  expect(user).toHaveProperty('id');
  expect(typeof user.id).toBe('string');
  expect(user).toHaveProperty('fullName');
  expect(typeof user.fullName).toBe('string');
  expect(user).toHaveProperty('role');
  expect(typeof user.role).toBe('string');
  expect(user).toHaveProperty('phoneNumber');
  expect(user).toHaveProperty('account');
  expect(typeof user.account).toBe('object');
}

export function expectPaginationShape(data: any) {
  expect(data).toHaveProperty('items');
  expect(Array.isArray(data.items)).toBe(true);
  expect(data).toHaveProperty('total');
  expect(typeof data.total).toBe('number');
  expect(data).toHaveProperty('page');
  expect(typeof data.page).toBe('number');
  expect(data).toHaveProperty('limit');
  expect(typeof data.limit).toBe('number');
  expect(data).toHaveProperty('totalPages');
  expect(typeof data.totalPages).toBe('number');
}

export function expectMemberShape(member: any) {
  expect(member).toBeDefined();
  expect(typeof member).toBe('object');
  expect(member).toHaveProperty('id');
  expect(typeof member.id).toBe('string');
  expect(member).toHaveProperty('fullName');
  expect(typeof member.fullName).toBe('string');
  expect(member).toHaveProperty('phoneNumber');
  expect(member).toHaveProperty('role');
  expect(member).toHaveProperty('homeTownId');
}
