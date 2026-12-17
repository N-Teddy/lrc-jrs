import type { Gender, IUpdateMemberDto, IUser } from '@jrs/shared';
import { AVATAR_UPLOAD, UserRole } from '@jrs/shared';
import {
  formatCameroonPhoneInput,
  toInternationalCameroonPhone,
} from '../../../shared/formatting';

export interface PersonFormValues {
  fullName: string;
  /** Empty until someone chooses: applicants may leave it out. */
  gender: Gender | '';
  dateOfBirth: string;
  /** Local number, spaced for reading. */
  phone: string;
  email: string;
}

export interface MemberFormValues extends PersonFormValues {
  integrationDate: string;
  role: UserRole;
  preferredLanguage: 'fr' | 'en';
}

const MAX_AVATAR_BYTES = AVATAR_UPLOAD.MAX_FILE_MB * 1024 * 1024;

/** The date picker reads YYYY-MM-DD; an older MM-YYYY is its first day. */
function toPickerDate(value: string | undefined): string {
  const month = value?.match(/^(0[1-9]|1[0-2])-(\d{4})$/);
  return month ? `${month[2]}-${month[1]}-01` : (value ?? '');
}

export function toMemberFormValues(member?: IUser): MemberFormValues {
  return {
    fullName: member?.fullName ?? '',
    gender: member?.gender ?? '',
    dateOfBirth: member?.dateOfBirth
      ? new Date(member.dateOfBirth).toISOString().slice(0, 10)
      : '',
    integrationDate: toPickerDate(member?.integrationDate),
    phone: formatCameroonPhoneInput(member?.phoneNumber),
    email: member?.email ?? '',
    role: member?.role ?? UserRole.MEMBER,
    preferredLanguage: member?.preferredLanguage ?? 'fr',
  };
}

/** The profile fields that differ from `initial`, ready to send. */
export function getMemberChanges(
  initial: MemberFormValues,
  values: MemberFormValues,
): IUpdateMemberDto {
  const changes: IUpdateMemberDto = {};
  const fullName = values.fullName.trim();
  const email = values.email.trim();

  if (fullName !== initial.fullName) changes.fullName = fullName;
  if (values.gender && values.gender !== initial.gender) {
    changes.gender = values.gender;
  }
  if (values.dateOfBirth !== initial.dateOfBirth) {
    changes.dateOfBirth = values.dateOfBirth;
  }
  if (values.integrationDate !== initial.integrationDate) {
    changes.integrationDate = values.integrationDate;
  }
  if (values.phone !== initial.phone) {
    changes.phoneNumber = toInternationalCameroonPhone(values.phone) ?? '';
  }
  // An empty email removes the saved one.
  if (email !== initial.email) changes.email = email;
  if (values.preferredLanguage !== initial.preferredLanguage) {
    changes.preferredLanguage = values.preferredLanguage;
  }
  return changes;
}

/** The text key of the first problem, or `null` when the form can be sent. */
export function getMemberFormError(
  values: PersonFormValues,
  isPhoneChanged: boolean,
): string | null {
  if (!values.fullName.trim()) return 'members:modal.errorFullNameRequired';
  if (!values.gender) return 'members:modal.errorGenderRequired';
  if (!values.dateOfBirth) return 'members:modal.errorDobRequired';
  if (isPhoneChanged && !toInternationalCameroonPhone(values.phone)) {
    return 'members:modal.errorInvalidPhone';
  }
  return null;
}

export function isAvatarTooLarge(file: File): boolean {
  return file.size > MAX_AVATAR_BYTES;
}

/** A plain object, or a form when there is a photo to send with it. */
export function withAvatar<T extends object>(
  dto: T,
  avatar: File | null,
): T | FormData {
  if (!avatar) return dto;
  const form = new FormData();
  for (const [key, value] of Object.entries(dto)) {
    if (value !== undefined) form.append(key, String(value));
  }
  form.append('avatar', avatar);
  return form;
}
