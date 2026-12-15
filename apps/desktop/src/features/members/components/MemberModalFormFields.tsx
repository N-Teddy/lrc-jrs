import { useTranslation } from '@jrs/client-core';
import { UserRole } from '@jrs/shared';
import { Trash, UploadSimple } from '@phosphor-icons/react';
import type React from 'react';
import {
  CustomSelect,
  type SelectOption,
  UserAvatar,
} from '../../../components';
import { Button } from '../../../components/Button';
import { DatePicker, MonthYearPicker } from '../../../components/date-picker';
import { Input } from '../../../components/Input';
import { colors } from '../../../constants/colors';
import { formatCameroonPhoneInput } from '../../../shared/formatting';
import { calculateAge, getAgeCategory } from '../utils/member-ui.utils';

export interface MemberModalFormData {
  fullName: string;
  gender: 'MALE' | 'FEMALE';
  dateOfBirth: string;
  integrationDate: string;
  phoneDigits: string;
  email: string;
  role: UserRole;
  avatarFile: File | null;
  avatarPreview: string | null;
  preferredLanguage?: 'fr' | 'en';
}

export interface MemberModalFormFieldsProps {
  formData: MemberModalFormData;
  onChange: <K extends keyof MemberModalFormData>(
    field: K,
    val: MemberModalFormData[K],
  ) => void;
  onAvatarChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveAvatar: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  roleOptions?: SelectOption<UserRole>[];
  hideRoleSelect?: boolean;
  isCreate?: boolean;
  contactsDisabled?: boolean;
  defaultAvatarUrl?: string | null;
}

export const MemberModalFormFields: React.FC<MemberModalFormFieldsProps> = ({
  formData,
  onChange,
  onAvatarChange,
  onRemoveAvatar,
  fileInputRef,
  roleOptions,
  hideRoleSelect = false,
  isCreate = false,
  contactsDisabled = false,
  defaultAvatarUrl = null,
}) => {
  const { t } = useTranslation();
  const age = calculateAge(formData.dateOfBirth);
  const ageCat = getAgeCategory(age);

  return (
    <>
      {/* Avatar Upload Banner */}
      <div className="flex items-center gap-4 p-3.5 rounded-xl bg-surface-container-low/80 border border-surface-container-highest">
        <div className="relative group shrink-0">
          <div className="w-16 h-16 rounded-xl border border-[#d1c4bf] bg-white flex items-center justify-center overflow-hidden shadow-2xs">
            {formData.avatarPreview ? (
              <img
                src={formData.avatarPreview}
                alt={t('members:form.avatarPreview', 'Avatar preview')}
                className="w-full h-full object-cover"
              />
            ) : (
              <UserAvatar
                avatarUrl={defaultAvatarUrl}
                name={formData.fullName || 'Member'}
                size="xl"
              />
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-on-surface">
              {t('members:modal.avatarTitle', 'Member Profile Picture')}
            </span>
            {formData.avatarFile && (
              <span className="text-[10px] font-bold text-success-text bg-secondary-container px-2 py-0.5 rounded-sm">
                {t('members:modal.avatarNewSelected', 'New Photo Selected')}
              </span>
            )}
          </div>
          <p className="text-[11px] text-outline leading-tight">
            {formData.avatarFile
              ? t(
                  'members:modal.avatarNewDesc',
                  'New photo will be uploaded and applied when saved.',
                )
              : t(
                  'members:modal.avatarDesc',
                  'Change photo or leave as is. If gender is updated, avatar will adapt.',
                )}
          </p>
          <div className="flex items-center gap-2 mt-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={onAvatarChange}
              className="hidden"
              id="member-avatar-input"
            />
            <Button
              variant="custom"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1 rounded-md bg-white border border-surface-container-highest hover:bg-on-primary-container hover:border-primary-container text-on-surface hover:text-primary-container text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <UploadSimple size={13} weight="bold" />
              <span>
                {formData.avatarFile
                  ? t('members:modal.avatarChange', 'Change Photo')
                  : isCreate
                    ? t('members:modal.avatarUpload', 'Upload Photo')
                    : t('members:modal.avatarUploadNew', 'Upload New Photo')}
              </span>
            </Button>
            {formData.avatarFile && (
              <Button
                variant="custom"
                type="button"
                onClick={onRemoveAvatar}
                className="px-2.5 py-1 rounded-md bg-error-container hover:bg-peach-border text-error text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer"
              >
                <Trash size={13} weight="bold" />
                <span>{t('members:modal.avatarReset', 'Reset')}</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Row 1: Full Name & Gender */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between h-5">
            <label
              htmlFor="member-fullName"
              className="text-xs font-bold text-on-surface"
            >
              {t('members:modal.fullName', 'Full Name')}{' '}
              <span className="text-primary-container">*</span>
            </label>
          </div>
          <Input
            variant="default"
            size="md"
            id="member-fullName"
            type="text"
            required
            value={formData.fullName}
            onChange={(e) => onChange('fullName', e.target.value)}
            className="h-10 bg-surface-container-low px-3.5"
            placeholder={t(
              'members:modal.fullNamePlaceholder',
              "e.g. Samuel Eto'o Junior",
            )}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between h-5">
            <span className="text-xs font-bold text-on-surface">
              {t('members:modal.gender', 'Gender')}{' '}
              <span className="text-primary-container">*</span>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 h-10">
            <Button
              variant="custom"
              type="button"
              onClick={() => onChange('gender', 'MALE')}
              className={`flex items-center justify-center gap-2 rounded-md text-xs font-bold border transition-all cursor-pointer ${
                formData.gender === 'MALE'
                  ? 'bg-on-primary-container text-primary-container border-primary-container shadow-2xs'
                  : 'bg-surface-container-low text-outline border-surface-container-highest hover:bg-surface-container'
              }`}
            >
              {t('members:modal.male', 'Male')}
            </Button>
            <Button
              variant="custom"
              type="button"
              onClick={() => onChange('gender', 'FEMALE')}
              className={`flex items-center justify-center gap-2 rounded-md text-xs font-bold border transition-all cursor-pointer ${
                formData.gender === 'FEMALE'
                  ? 'bg-on-primary-container text-primary-container border-primary-container shadow-2xs'
                  : 'bg-surface-container-low text-outline border-surface-container-highest hover:bg-surface-container'
              }`}
            >
              {t('members:modal.female', 'Female')}
            </Button>
          </div>
        </div>
      </div>

      {/* Row 2: Date of Birth & Integration Date (Always on the same horizontal row) */}
      <div className="grid grid-cols-2 gap-4 items-start">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between h-5">
            <label
              htmlFor="member-dob"
              className="text-xs font-bold text-on-surface"
            >
              {t('members:modal.dob', 'Date of Birth')}{' '}
              <span className="text-primary-container">*</span>
            </label>
            {age !== null && (
              <span className="text-[10px] font-bold text-primary-container bg-on-primary-container px-2 py-0.5 rounded-sm border border-peach-container">
                {age} {t('members:modal.yearsShort', 'yrs')} •{' '}
                {ageCat.replace(/_/g, ' ')}
              </span>
            )}
          </div>
          <MonthYearPicker
            id="member-dob"
            value={formData.dateOfBirth}
            onChange={(val) => onChange('dateOfBirth', val)}
            maxDate={new Date().toISOString().split('T')[0]}
            placeholder={t('members:modal.selectDob', 'Select date of birth')}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between h-5">
            <label
              htmlFor="member-integrationDate"
              className="text-xs font-bold text-on-surface"
            >
              {t(
                'members:modal.integrationDateOptional',
                'Integration Date (Optional)',
              )}
            </label>
          </div>
          <DatePicker
            id="member-integrationDate"
            value={formData.integrationDate}
            onChange={(val) => onChange('integrationDate', val)}
            placeholder={t(
              'members:modal.selectIntegrationDate',
              'Select integration date',
            )}
          />
        </div>
      </div>

      {/* Row 3: Phone Number & Email */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
        {contactsDisabled && (
          <p className="sm:col-span-2 text-xs text-outline">
            {t(
              'members:modal.contactFieldsSelfOnly',
              'Only members can change their own phone number and email. Ask the member to update these details.',
            )}
          </p>
        )}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between h-5">
            <label
              htmlFor="member-phone"
              className="text-xs font-bold text-on-surface"
            >
              {t(
                'members:modal.phoneNumber',
                'Phone Number (WhatsApp Preferred)',
              )}{' '}
              <span className="text-primary-container">*</span>
            </label>
          </div>
          <div className="flex items-center h-10 w-full bg-surface-container-low rounded-md border border-surface-container-highest focus-within:border-primary-container focus-within:bg-white transition-all overflow-hidden">
            <div className="px-3 border-r border-surface-container-highest bg-surface-container h-full flex items-center gap-2 shrink-0 select-none">
              <svg
                width="18"
                height="12"
                viewBox="0 0 18 12"
                className="rounded-sm shrink-0 shadow-2xs"
                aria-label={t('members:form.cameroonFlag', 'Cameroon')}
              >
                <rect width="6" height="12" fill={colors.flagGreen} />
                <rect x="6" width="6" height="12" fill={colors.flagRed} />
                <rect x="12" width="6" height="12" fill={colors.flagYellow} />
                <polygon
                  points="9,4.2 9.5,5.6 11,5.6 9.8,6.5 10.2,7.9 9,7 7.8,7.9 8.2,6.5 7,5.6 8.5,5.6"
                  fill={colors.flagYellow}
                />
              </svg>
              <span className="text-xs font-bold text-on-surface-variant">
                +237
              </span>
            </div>
            <Input
              variant="custom"
              id="member-phone"
              type="tel"
              required
              disabled={contactsDisabled}
              value={formData.phoneDigits}
              onChange={(e) => {
                const formatted = formatCameroonPhoneInput(e.target.value);
                onChange('phoneDigits', formatted);
              }}
              placeholder={t('members:form.phonePlaceholder', '6xx xx xx xx')}
              className="flex-1 h-full"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between h-5">
            <label
              htmlFor="member-email"
              className="text-xs font-bold text-on-surface"
            >
              {t(
                'members:modal.emailAddressOptional',
                'Email Address (Optional)',
              )}
            </label>
          </div>
          <Input
            variant="default"
            size="md"
            id="member-email"
            type="email"
            disabled={contactsDisabled}
            value={formData.email}
            onChange={(e) => onChange('email', e.target.value)}
            placeholder={t(
              'members:modal.emailPlaceholder',
              'member@example.com',
            )}
            className="h-10 bg-surface-container-low px-3.5"
          />
        </div>
      </div>

      {/* Row 4: Community Role & Preferred Language */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
        {!hideRoleSelect && roleOptions && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="member-role"
              className="text-xs font-bold text-on-surface"
            >
              {t('members:modal.role')}{' '}
              <span className="text-primary-container">*</span>
            </label>
            <CustomSelect<UserRole>
              options={roleOptions}
              value={formData.role}
              onChange={(val) => onChange('role', val)}
              variant="form"
              size="md"
              className="w-full"
            />
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold text-on-surface">
            {t('members:modal.preferredLanguage', 'Preferred Language')}
          </span>
          <div className="flex items-center gap-2 h-10">
            <Button
              variant="custom"
              type="button"
              onClick={() => onChange('preferredLanguage', 'fr')}
              className={`flex-1 h-full flex items-center justify-center gap-1.5 rounded-md border text-xs font-bold transition-all cursor-pointer ${
                (formData.preferredLanguage || 'fr') === 'fr'
                  ? 'bg-on-primary-container border-primary-container text-primary-container'
                  : 'bg-surface-container-low border-surface-container-highest text-outline hover:bg-surface-container'
              }`}
            >
              <span>🇫🇷 Français</span>
            </Button>
            <Button
              variant="custom"
              type="button"
              onClick={() => onChange('preferredLanguage', 'en')}
              className={`flex-1 h-full flex items-center justify-center gap-1.5 rounded-md border text-xs font-bold transition-all cursor-pointer ${
                formData.preferredLanguage === 'en'
                  ? 'bg-on-primary-container border-primary-container text-primary-container'
                  : 'bg-surface-container-low border-surface-container-highest text-outline hover:bg-surface-container'
              }`}
            >
              <span>🇬🇧 English</span>
            </Button>
          </div>
        </div>
      </div>
    </>
  );
};
