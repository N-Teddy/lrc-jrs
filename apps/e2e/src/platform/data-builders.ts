/**
 * Payload builders for black-box E2E tests. Builders produce *valid-by-
 * default* request bodies; tests override fields to exercise negative and
 * boundary cases. Keep these aligned with the server DTOs — they describe
 * the HTTP contract, not internals.
 */

export function uniqueSuffix(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** Cameroon-style mobile number: +237 followed by 9 digits starting with 6. */
export function uniquePhoneNumber(): string {
  const subscriber = `6${Math.floor(10_000_000 + Math.random() * 89_999_999)}`;
  return `+237${subscriber}`;
}

export function uniqueEmail(localPart = 'e2e.member'): string {
  return `${localPart}.${uniqueSuffix()}@lrcjrs.test`;
}

export interface MemberPayloadOverrides {
  fullName?: string;
  phoneNumber?: string;
  email?: string;
  dateOfBirth?: string;
  role?: 'AP' | 'PC' | 'MEMBER';
  homeTownId?: string;
  hasAppAccess?: boolean;
  gender?: 'MALE' | 'FEMALE';
  preferredLanguage?: 'fr' | 'en';
  integrationDate?: string;
  avatarUrl?: string;
  [key: string]: unknown;
}

export function buildMemberPayload(
  overrides: MemberPayloadOverrides = {},
): Record<string, unknown> {
  return {
    fullName: `E2E Member ${uniqueSuffix()}`,
    phoneNumber: uniquePhoneNumber(),
    email: uniqueEmail(),
    dateOfBirth: '2003-05-10',
    gender: 'MALE',
    ...overrides,
  };
}

export interface ActivityPayloadOverrides {
  title?: string;
  activityType?: string;
  startDate?: string;
  endDate?: string;
  townId?: string;
  hostTownId?: string;
  includedTownIds?: string[];
  notes?: string;
  status?: string;
  [key: string]: unknown;
}

export function buildActivityPayload(
  townId: string,
  overrides: ActivityPayloadOverrides = {},
): Record<string, unknown> {
  const start = overrides.startDate ?? '2027-03-15T15:00:00.000Z';
  return {
    title: `E2E Activity ${uniqueSuffix()}`,
    activityType: 'MONTHLY_MEETING',
    startDate: start,
    townId,
    hostTownId: townId,
    ...overrides,
  };
}

export interface RegistrationLinkPayloadOverrides {
  title?: string;
  homeTownId?: string;
  expiresInHours?: number;
  expiresAt?: string;
  maxUses?: number;
  customMessage?: string;
  [key: string]: unknown;
}

export function buildRegistrationLinkPayload(
  overrides: RegistrationLinkPayloadOverrides = {},
): Record<string, unknown> {
  return {
    title: `E2E Intake ${uniqueSuffix()}`,
    expiresInHours: 72,
    ...overrides,
  };
}

export function buildAttendancePayload(
  entries: Array<Record<string, unknown>>,
): Record<string, unknown> {
  return { attendees: entries };
}

export function buildMemberAttendanceEntry(
  memberId: string,
  status: 'PRESENT' | 'ABSENT' = 'PRESENT',
): Record<string, unknown> {
  return { attendeeType: 'MEMBER', memberId, status };
}

export function buildGuestAttendanceEntry(
  fullName: string,
  status: 'PRESENT' | 'ABSENT' = 'PRESENT',
  extra: { phoneNumber?: string; notes?: string } = {},
): Record<string, unknown> {
  return {
    attendeeType: 'GUEST',
    guestInfo: { fullName, ...extra },
    status,
  };
}
