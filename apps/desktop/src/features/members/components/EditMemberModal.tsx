import { useAuth, useTranslation } from '@jrs/client-core';
import {
  type IUpdateMemberDto,
  type IUpdateMemberRoleDto,
  type IUser,
  UserRole,
} from '@jrs/shared';
import { PencilSimple, Warning, X } from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SelectOption } from '../../../components';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { formatCameroonPhoneInput } from '../../../shared/formatting';
import { canManageMemberRole } from '../utils/member-permissions.utils';
import {
  type MemberModalFormData,
  MemberModalFormFields,
} from './MemberModalFormFields';

interface EditMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  member: IUser | null;
  onSubmit: (id: string, dto: IUpdateMemberDto | FormData) => Promise<void>;
  onUpdateRole: (id: string, dto: IUpdateMemberRoleDto) => Promise<void>;
  canManageRoles: boolean;
  isSubmitting: boolean;
}

export const EditMemberModal: React.FC<EditMemberModalProps> = ({
  isOpen,
  onClose,
  member,
  onSubmit,
  onUpdateRole,
  canManageRoles,
  isSubmitting,
}) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [formData, setFormData] = useState<MemberModalFormData>({
    fullName: '',
    gender: 'MALE',
    dateOfBirth: '',
    integrationDate: '',
    phoneDigits: '',
    email: '',
    role: UserRole.MEMBER,
    avatarFile: null,
    avatarPreview: null,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const roleOptions: SelectOption<UserRole>[] = [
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
  ];

  const initialValues = useMemo(() => {
    if (!member) return null;
    const digits = (member.phoneNumber || '').replace(/\D/g, '');
    const localDigits = digits.startsWith('237') ? digits.slice(3) : digits;
    const formattedDigits = formatCameroonPhoneInput(localDigits);
    const dob = member.dateOfBirth
      ? new Date(member.dateOfBirth).toISOString().split('T')[0]
      : '';
    return {
      fullName: member.fullName || '',
      gender: (member.gender as 'MALE' | 'FEMALE') || 'MALE',
      dateOfBirth: dob,
      integrationDate: member.integrationDate || '',
      phoneDigits: formattedDigits,
      email: member.email || '',
      role: (member.role as UserRole) || UserRole.MEMBER,
      avatarUrl: member.avatarUrl || null,
      preferredLanguage: member.preferredLanguage || 'fr',
    };
  }, [member]);

  const canEditRole = canManageRoles && canManageMemberRole(user, member);

  useEffect(() => {
    if (initialValues) {
      setFormData({
        fullName: initialValues.fullName,
        gender: initialValues.gender,
        dateOfBirth: initialValues.dateOfBirth,
        integrationDate: initialValues.integrationDate,
        phoneDigits: initialValues.phoneDigits,
        email: initialValues.email,
        role: initialValues.role,
        avatarFile: null,
        avatarPreview: initialValues.avatarUrl,
        preferredLanguage: initialValues.preferredLanguage,
      });
      setErrorMsg(null);
    }
  }, [initialValues]);

  const isDirty = useMemo(() => {
    if (!initialValues) return false;
    return (
      formData.fullName.trim() !== initialValues.fullName ||
      formData.gender !== initialValues.gender ||
      formData.dateOfBirth !== initialValues.dateOfBirth ||
      formData.integrationDate !== initialValues.integrationDate ||
      (member?.id === user?.id &&
        (formData.phoneDigits !== initialValues.phoneDigits ||
          formData.email.trim() !== initialValues.email)) ||
      (canEditRole && formData.role !== initialValues.role) ||
      formData.preferredLanguage !== initialValues.preferredLanguage ||
      Boolean(formData.avatarFile)
    );
  }, [initialValues, formData, canEditRole, member?.id, user?.id]);

  if (!isOpen || !member) return null;

  const canEditContactFields =
    member.id === user?.id ||
    user?.role === UserRole.AP ||
    (user?.role === UserRole.PC && member.homeTownId === user.homeTownId);

  const handleFieldChange = <K extends keyof MemberModalFormData>(
    field: K,
    val: MemberModalFormData[K],
  ) => {
    setFormData((prev) => ({ ...prev, [field]: val }));
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setErrorMsg(
          t('members:modal.errorImageSize', 'Image size must be less than 5MB'),
        );
        return;
      }
      const url = URL.createObjectURL(file);
      setFormData((prev) => ({
        ...prev,
        avatarFile: file,
        avatarPreview: url,
      }));
    }
  };

  const handleRemoveAvatar = () => {
    setFormData((prev) => ({
      ...prev,
      avatarFile: null,
      avatarPreview: member.avatarUrl || null,
    }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDirty) return;
    setErrorMsg(null);

    if (!formData.fullName.trim()) {
      setErrorMsg(
        t('members:modal.errorFullNameRequired', 'Full name is required.'),
      );
      return;
    }
    if (!formData.dateOfBirth) {
      setErrorMsg(
        t('members:modal.errorDobRequired', 'Date of birth is required.'),
      );
      return;
    }
    if (canEditContactFields && formData.phoneDigits.length < 9) {
      setErrorMsg(
        t(
          'members:modal.errorInvalidPhone',
          'Please enter a valid 9-digit Cameroonian telephone number.',
        ),
      );
      return;
    }

    try {
      if (canEditRole && formData.role !== member.role) {
        await onUpdateRole(member.id, { role: formData.role });
      }
      const dto: IUpdateMemberDto = {};
      if (formData.fullName.trim() !== initialValues?.fullName) {
        dto.fullName = formData.fullName.trim();
      }
      if (formData.gender !== initialValues?.gender) {
        dto.gender = formData.gender;
      }
      if (formData.dateOfBirth !== initialValues?.dateOfBirth) {
        dto.dateOfBirth = formData.dateOfBirth;
      }
      if (formData.integrationDate !== initialValues?.integrationDate) {
        dto.integrationDate = formData.integrationDate;
      }
      if (canEditContactFields) {
        if (formData.phoneDigits !== initialValues?.phoneDigits) {
          dto.phoneNumber = `+237${formData.phoneDigits.replace(/\D/g, '')}`;
        }
        if (formData.email.trim() !== initialValues?.email) {
          dto.email = formData.email.trim();
        }
      }
      if (formData.preferredLanguage !== initialValues?.preferredLanguage) {
        dto.preferredLanguage = formData.preferredLanguage;
      }

      const hasProfileChanges =
        Object.keys(dto).length > 0 || Boolean(formData.avatarFile);
      if (hasProfileChanges && formData.avatarFile) {
        const payload = new FormData();
        for (const [key, value] of Object.entries(dto)) {
          if (value !== undefined) payload.append(key, value);
        }
        payload.append('avatar', formData.avatarFile);
        await onSubmit(member.id, payload);
      } else if (hasProfileChanges) {
        await onSubmit(member.id, dto);
      }
      onClose();
    } catch {
      // HttpService displays the localized API error.
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      overlayClassName="fixed inset-0 z-50 bg-text-primary/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
      panelClassName="relative w-full max-w-[680px] my-auto bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="p-6 pb-4 flex items-start justify-between border-b border-surface-container">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-on-primary-container border border-peach-container flex items-center justify-center text-primary-container shrink-0">
            <PencilSimple size={24} weight="duotone" />
          </div>
          <div className="flex flex-col">
            <h2 className="text-lg font-bold text-on-surface">
              {t('members:modal.editTitle')}
            </h2>
            <p className="text-xs text-outline">
              {t('members:modal.editSubtitle')}
            </p>
          </div>
        </div>
        <Button
          variant="custom"
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface transition-colors cursor-pointer"
        >
          <X size={18} />
        </Button>
      </div>

      {/* Form Body */}
      <form
        onSubmit={handleSubmit}
        className="p-6 flex flex-col gap-4 max-h-[calc(88vh-110px)] overflow-y-auto"
      >
        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-error-container border border-peach-border text-error text-xs font-semibold flex items-center gap-2">
            <Warning size={18} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <MemberModalFormFields
          formData={formData}
          onChange={handleFieldChange}
          onAvatarChange={handleAvatarChange}
          onRemoveAvatar={handleRemoveAvatar}
          fileInputRef={fileInputRef}
          roleOptions={canEditRole ? roleOptions : undefined}
          hideRoleSelect={!canEditRole}
          isCreate={false}
          contactsDisabled={!canEditContactFields}
          defaultAvatarUrl={member.avatarUrl}
        />

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-container">
          <Button
            variant="outline"
            size="md"
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
          >
            {t('common:cancel')}
          </Button>
          <Button
            variant="primary"
            size="md"
            type="submit"
            disabled={isSubmitting || !isDirty}
          >
            {isSubmitting ? (
              <span>{t('members:modal.saving')}</span>
            ) : (
              <span>{t('members:modal.saveChanges')}</span>
            )}
          </Button>
        </div>
      </form>
    </AppModal>
  );
};
