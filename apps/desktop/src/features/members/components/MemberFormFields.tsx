import { useTranslation } from '@jrs/client-core';
import { UserRole } from '@jrs/shared';
import type React from 'react';
import { CustomSelect } from '../../../components';
import {
  ChoiceButtons,
  LanguageChoice,
} from '../../../components/ChoiceButtons';
import { DatePicker } from '../../../components/date-picker';
import { Input } from '../../../components/Input';
import { PhoneInput } from '../../../components/PhoneInput';
import { calculateAge } from '../../../shared/dates';
import type {
  MemberFormValues,
  PersonFormValues,
} from '../utils/member-form.utils';

interface PersonFieldsProps {
  values: PersonFormValues;
  onChange: (change: Partial<PersonFormValues>) => void;
}

/** What we ask about any person. Place inside a grid of two columns. */
export function PersonFields({
  values,
  onChange,
}: PersonFieldsProps): React.ReactElement {
  const { t } = useTranslation();
  const age = calculateAge(values.dateOfBirth);

  return (
    <>
      <FormField
        label={t('members:modal.fullName')}
        htmlFor="member-fullName"
        required
      >
        <Input
          id="member-fullName"
          required
          value={values.fullName}
          onChange={(e) => onChange({ fullName: e.target.value })}
          placeholder={t('members:modal.fullNamePlaceholder')}
        />
      </FormField>

      <FormField label={t('members:modal.gender')} required>
        <ChoiceButtons
          label={t('members:modal.gender')}
          value={values.gender}
          onChange={(gender) => onChange({ gender })}
          options={[
            { value: 'MALE', label: t('members:modal.male') },
            { value: 'FEMALE', label: t('members:modal.female') },
          ]}
        />
      </FormField>

      <FormField
        label={t('members:modal.dob')}
        htmlFor="member-dob"
        required
        hint={
          age !== null && (
            <span className="text-[10px] font-bold text-primary-container bg-on-primary-container px-2 py-0.5 rounded-sm border border-peach-container">
              {t('members:detail.yearsOld', { age })}
            </span>
          )
        }
      >
        <DatePicker
          id="member-dob"
          value={values.dateOfBirth}
          onChange={(dateOfBirth) => onChange({ dateOfBirth })}
          maxDate={new Date().toISOString().slice(0, 10)}
          placeholder={t('members:modal.selectDob')}
        />
      </FormField>

      <FormField
        label={t('members:modal.phoneNumber')}
        htmlFor="member-phone"
        required
      >
        <PhoneInput
          id="member-phone"
          value={values.phone}
          onChange={(phone) => onChange({ phone })}
        />
      </FormField>

      <FormField
        label={t('members:modal.emailAddressOptional')}
        htmlFor="member-email"
      >
        <Input
          id="member-email"
          type="email"
          value={values.email}
          onChange={(e) => onChange({ email: e.target.value })}
          placeholder={t('members:modal.emailPlaceholder')}
        />
      </FormField>
    </>
  );
}

interface MemberFormFieldsProps {
  values: MemberFormValues;
  onChange: (change: Partial<MemberFormValues>) => void;
  canEditRole: boolean;
}

export function MemberFormFields({
  values,
  onChange,
  canEditRole,
}: MemberFormFieldsProps): React.ReactElement {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-2 gap-4 items-start">
      <PersonFields values={values} onChange={onChange} />

      <FormField
        label={t('members:modal.integrationDateOptional')}
        htmlFor="member-integrationDate"
      >
        <DatePicker
          id="member-integrationDate"
          value={values.integrationDate}
          onChange={(integrationDate) => onChange({ integrationDate })}
          placeholder={t('members:modal.selectIntegrationDate')}
        />
      </FormField>

      {canEditRole && (
        <FormField label={t('members:modal.role')} required>
          <CustomSelect<UserRole>
            options={[
              {
                value: UserRole.MEMBER,
                label: t('roles:member'),
                description: t('members:modal.jrMemberDesc'),
              },
              {
                value: UserRole.PC,
                label: t('roles:pc'),
                description: t('members:modal.pcDesc'),
              },
              {
                value: UserRole.AP,
                label: t('roles:ap'),
                description: t('members:modal.apDesc'),
              },
            ]}
            value={values.role}
            onChange={(role) => onChange({ role })}
            variant="form"
            size="md"
            className="w-full"
          />
        </FormField>
      )}

      <FormField label={t('members:modal.preferredLanguage')}>
        <LanguageChoice
          label={t('members:modal.preferredLanguage')}
          value={values.preferredLanguage}
          onChange={(preferredLanguage) => onChange({ preferredLanguage })}
        />
      </FormField>
    </div>
  );
}

interface FormFieldProps {
  label: string;
  /** Leave out for button groups: a label can't point at them. */
  htmlFor?: string;
  required?: boolean;
  hint?: React.ReactNode;
  children: React.ReactNode;
}

export function FormField({
  label,
  htmlFor,
  required,
  hint,
  children,
}: FormFieldProps): React.ReactElement {
  const text = (
    <>
      {label}
      {required && <span className="text-primary-container"> *</span>}
    </>
  );
  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      <div className="flex items-center justify-between h-5 text-xs font-bold text-on-surface">
        {htmlFor ? (
          <label htmlFor={htmlFor}>{text}</label>
        ) : (
          <span>{text}</span>
        )}
        {hint}
      </div>
      {children}
    </div>
  );
}
