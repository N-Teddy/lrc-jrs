import {
  buildMemberPayload,
  expectSuccessResponse,
  type UsersClient,
} from '../../src/fixtures';
import type { LoginResult } from '../../src/platform/auth';
import type { CapturedEmail } from '../../src/platform/channels/capture';
import type { MemberPayloadOverrides } from '../../src/platform/data-builders';
import { emailTextCandidates } from '../01-auth/helpers';

export interface CreatedMember {
  id: string;
  fullName: string;
  phoneNumber: string;
  email?: string;
  role: string;
  homeTownId: string;
  account: {
    hasAppAccess: boolean;
    isAccessRevoked: boolean;
    allowedReadTownIds: string[];
  };
  [key: string]: unknown;
}

/**
 * Creates a member through the real API and returns the mapped user.
 * Throws unless the response is 201 SUCCESS_MEMBER_CREATED.
 */
export async function createMember(
  users: UsersClient,
  token: string,
  overrides: MemberPayloadOverrides = {},
  options: { headers?: Record<string, string> } = {},
): Promise<CreatedMember> {
  const { role = 'MEMBER', hasAppAccess, ...profile } = overrides;
  const response = await users.create(
    token,
    buildMemberPayload(profile),
    options,
  );
  const body = await expectSuccessResponse(response, {
    status: 201,
    successCode: 'SUCCESS_MEMBER_CREATED',
  });
  let member = body.data as CreatedMember;
  if (role !== 'MEMBER') {
    const roleResponse = await users.updateRole(token, member.id, role);
    const roleBody = await expectSuccessResponse(roleResponse, {
      successCode: 'SUCCESS_MEMBER_UPDATED',
    });
    member = roleBody.data as CreatedMember;
  }
  if (hasAppAccess === false) {
    const accessResponse = await users.updateAccess(token, member.id, {
      hasAppAccess: false,
    });
    const accessBody = await expectSuccessResponse(accessResponse, {
      successCode: 'SUCCESS_ACCESS_UPDATED',
    });
    member = accessBody.data as CreatedMember;
  }
  return member;
}

/** Channel templates HTML-escape special chars (& -> &amp; etc.). */
function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

const TEMP_PASSWORD_PATTERN = /JRS-[A-Za-z0-9!@#$%&*]{10}/;

/** Extracts the generated temporary password ("JRS-xxxxxxxxxx") from a message. */
export function extractTempPassword(text: string): string {
  const match = decodeHtmlEntities(text).match(TEMP_PASSWORD_PATTERN);
  if (!match) {
    throw new Error(
      `No temporary password found in message: ${text.slice(0, 300)}`,
    );
  }
  return match[0];
}

/**
 * Polls captures until a WhatsApp message to `phoneDigits` arrives. Every new
 * member gets a password at creation: pass it as `replacedPassword` to wait for
 * the one that a later action sends.
 */
export async function waitForCredentialsMessage(
  captures: {
    waitForWhatsAppMessage: (
      predicate: (m: { to: string; text: string }) => boolean,
    ) => Promise<{ to: string; text: string }>;
  },
  phoneDigits: string,
  replacedPassword?: string,
): Promise<{ to: string; text: string }> {
  return captures.waitForWhatsAppMessage(
    (m) =>
      m.to.includes(phoneDigits) &&
      (!replacedPassword || extractTempPassword(m.text) !== replacedPassword),
  );
}

/** Asserts a LoginResult succeeded (AuthClient.login returns parsed JSON). */
export function expectLoginSuccess(
  result: LoginResult,
  successCode?: string,
): LoginResult['data'] {
  if (result.status !== 200) {
    throw new Error(
      `Expected login 200 but got ${result.status}: ${JSON.stringify(result.body)}`,
    );
  }
  if (result.body?.success !== true) {
    throw new Error(`Login was not successful: ${JSON.stringify(result.body)}`);
  }
  if (successCode && result.body?.successCode !== successCode) {
    throw new Error(
      `Expected successCode ${successCode}, got ${result.body?.successCode}`,
    );
  }
  return result.data;
}

/** Extracts the "JRS-xxxxxxxxxx" temp password from a captured email. */
export function extractTempPasswordFromEmail(email: CapturedEmail): string {
  for (const candidate of emailTextCandidates(email)) {
    const match = decodeHtmlEntities(candidate).match(TEMP_PASSWORD_PATTERN);
    if (match) return match[0];
  }
  throw new Error(
    `No temporary password found in email to ${email.rcptTo.join(',')}`,
  );
}
