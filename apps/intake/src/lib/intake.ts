import {
  CAMEROON_PHONE,
  type IRegistrationLinkPublicInfo,
  isCameroonLocalNumber,
  isJrAgeEligible,
} from '@jrs/shared';
import type { Translate } from '../i18n';

export type Step = 'welcome' | 'personal' | 'contact' | 'community' | 'review';
export const steps: Step[] = [
  'welcome',
  'personal',
  'contact',
  'community',
  'review',
];
export interface Draft {
  fullName: string;
  dateOfBirth: string;
  gender: '' | 'MALE' | 'FEMALE';
  phoneNumber: string;
  email: string;
  homeTownId: string;
  integrationDate: string;
  intakeNote: string;
}
export const emptyDraft: Draft = {
  fullName: '',
  dateOfBirth: '',
  gender: '',
  phoneNumber: '',
  email: '',
  homeTownId: '',
  integrationDate: '',
  intakeNote: '',
};
export interface Receipt {
  success: boolean;
  referenceCode: string;
  fullName: string;
  memberId: string;
}
export type FieldErrors = Partial<Record<keyof Draft, string>>;

export function localDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function localPhone(value: string) {
  const digits = value.replace(/\D/g, '');
  return digits.length > 9 && digits.startsWith('00237')
    ? digits.slice(5)
    : digits.length > 9 && digits.startsWith('237')
      ? digits.slice(3)
      : digits;
}

export function validate(draft: Draft, step: Step, t: Translate): FieldErrors {
  const errors: FieldErrors = {};
  if (step === 'personal') {
    if (!draft.fullName.trim()) errors.fullName = t('nameError');
    const date = new Date(`${draft.dateOfBirth}T00:00:00`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(draft.dateOfBirth) ||
      Number.isNaN(date.getTime()) ||
      draft.dateOfBirth > localDate()
    ) {
      errors.dateOfBirth = t('dobError');
    } else if (!isJrAgeEligible(draft.dateOfBirth))
      errors.dateOfBirth = t('ageError');
  }
  if (step === 'contact') {
    if (!isCameroonLocalNumber(localPhone(draft.phoneNumber)))
      errors.phoneNumber = t('phoneError');
    if (
      draft.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())
    )
      errors.email = t('emailError');
  }
  if (
    step === 'community' &&
    draft.integrationDate &&
    (!/^\d{4}-(0[1-9]|1[0-2])$/.test(draft.integrationDate) ||
      draft.integrationDate > localDate().slice(0, 7))
  ) {
    errors.integrationDate = t('joinedError');
  }
  return errors;
}

export function payload(draft: Draft, photo: File | null) {
  const data = new FormData();
  data.set('fullName', draft.fullName.trim());
  data.set('dateOfBirth', draft.dateOfBirth);
  data.set(
    'phoneNumber',
    `+${CAMEROON_PHONE.COUNTRY_CODE}${localPhone(draft.phoneNumber)}`,
  );
  if (draft.email.trim()) data.set('email', draft.email.trim().toLowerCase());
  if (draft.gender) data.set('gender', draft.gender);
  if (draft.homeTownId) data.set('homeTownId', draft.homeTownId);
  if (draft.integrationDate) {
    const [year, month] = draft.integrationDate.split('-');
    data.set('integrationDate', `${month}-${year}`);
  }
  if (draft.intakeNote.trim()) data.set('intakeNote', draft.intakeNote.trim());
  if (photo) data.set('avatar', photo);
  return data;
}

export class IntakeError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

const baseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
async function request<T>(token: string, init: RequestInit = {}): Promise<T> {
  // POSTs are never retried automatically: a lost response can still mean success.
  const response = await fetch(
    `${baseUrl}/public/registration/${encodeURIComponent(token)}`,
    {
      ...init,
      signal: init.signal ?? AbortSignal.timeout(30000),
      headers: { Accept: 'application/json' },
    },
  );
  const json = await response.json().catch(() => null);
  if (!response.ok)
    throw new IntakeError(response.status, json?.errorCode || 'ERR_UNKNOWN');
  if (!json || json.success === false)
    throw new IntakeError(502, 'ERR_INVALID_RESPONSE');
  return json.data ?? json;
}

export function getInvitation(token: string, signal: AbortSignal) {
  return request<IRegistrationLinkPublicInfo>(token, { signal });
}
export async function submitIntake(
  token: string,
  draft: Draft,
  photo: File | null,
) {
  const result = await request<Receipt>(token, {
    method: 'POST',
    body: payload(draft, photo),
  });
  if (!result.success || !result.referenceCode || !result.memberId)
    throw new IntakeError(502, 'ERR_INVALID_RESPONSE');
  return result;
}

export function isUnavailable(error: unknown) {
  return (
    error instanceof IntakeError &&
    (error.status === 404 ||
      error.status === 410 ||
      error.code.startsWith('ERR_INTAKE_LINK_'))
  );
}
export function extractToken(value: string): string | null {
  let candidate = value.trim();
  if (/^https?:\/\//i.test(candidate) || candidate.startsWith('/r/')) {
    try {
      const url = new URL(candidate, window.location.origin);
      const match = url.pathname.match(/^\/r\/([^/]+)\/?$/);
      candidate = match ? decodeURIComponent(match[1]) : '';
    } catch {
      return null;
    }
  }
  return candidate && candidate.length <= 256 && !/[\s/?#]/.test(candidate)
    ? candidate
    : null;
}

export function routeToken(): string | null {
  if (window.location.pathname === '/') return null;
  return extractToken(window.location.pathname) ?? '';
}
