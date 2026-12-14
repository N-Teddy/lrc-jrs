import {
  expectSuccessResponse,
  type RegistrationLinksClient,
} from '../../src/fixtures';
import type { MultipartFields } from '../../src/platform/users';

export interface CreatedLink {
  id: string;
  token: string;
  title: string;
  homeTownId: string;
  homeTown?: { id: string; name: string; code: string };
  expiresAt: string;
  isActive: boolean;
  usageCount: number;
  maxUses?: number | null;
  customMessage?: string;
  createdBy: string;
  [key: string]: unknown;
}

export interface LinkPayloadOverrides {
  title?: string;
  homeTownId?: string;
  expiresInHours?: number;
  expiresAt?: string;
  maxUses?: number;
  customMessage?: string;
}

/** Creates a registration link through the real API (expects 201). */
export async function createLink(
  registrationLinks: RegistrationLinksClient,
  token: string,
  overrides: LinkPayloadOverrides = {},
): Promise<CreatedLink> {
  const response = await registrationLinks.create(token, { ...overrides });
  const body = await expectSuccessResponse(response, {
    status: 201,
    successCode: 'SUCCESS_INTAKE_LINK_CREATED',
  });
  return body.data as CreatedLink;
}

export interface IntakePayloadOverrides {
  fullName?: string;
  phoneNumber?: string;
  email?: string;
  dateOfBirth?: string;
  gender?: 'MALE' | 'FEMALE';
  integrationDate?: string;
  intakeNote?: string;
  avatarUrl?: string;
  homeTownId?: string;
}

let phoneCounter = 0;

/** Unique Cameroon-style phone number unlikely to collide across runs. */
export function uniquePhone(): string {
  phoneCounter += 1;
  const suffix = `${Date.now().toString(36)}${phoneCounter}`.slice(-8);
  return `+2376${suffix.padStart(8, '0').slice(0, 8)}`;
}

/** JR-eligible DOB (age 18–30). Defaults to ~22 years old. */
export function jrDob(): string {
  return `${new Date().getUTCFullYear() - 22}-05-15`;
}

/** DOB that fails JR age eligibility (>30). */
export function tooOldDob(): string {
  return `${new Date().getUTCFullYear() - 40}-01-10`;
}

/** DOB that fails JR age eligibility (<18). */
export function tooYoungDob(): string {
  return `${new Date().getUTCFullYear() - 10}-01-10`;
}

export function buildIntakePayload(
  overrides: IntakePayloadOverrides = {},
): Record<string, unknown> {
  return {
    fullName: `E2E Intake ${Date.now().toString(36)}`,
    phoneNumber: uniquePhone(),
    dateOfBirth: jrDob(),
    gender: 'MALE',
    ...overrides,
  };
}

export interface SubmittedIntake {
  success: boolean;
  referenceCode: string;
  fullName: string;
  memberId: string;
}

/** Submits the public intake form (expects 201 SUCCESS_INTAKE_SUBMITTED). */
export async function submitIntake(
  registrationLinks: RegistrationLinksClient,
  linkToken: string,
  overrides: IntakePayloadOverrides = {},
  options: { multipart?: MultipartFields } = {},
): Promise<SubmittedIntake> {
  const response = await registrationLinks.publicSubmit(
    linkToken,
    buildIntakePayload(overrides),
    options,
  );
  const body = await expectSuccessResponse(response, {
    status: 201,
    successCode: 'SUCCESS_INTAKE_SUBMITTED',
  });
  return body.data as SubmittedIntake;
}
