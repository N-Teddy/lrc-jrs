import { useTranslation } from '@jrs/client-core';
import { type ICreateMemberDto, UserRole } from '@jrs/shared';
import { IdentificationBadge, Warning, X } from '@phosphor-icons/react';
import type React from 'react';
import { useRef, useState } from 'react';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import {
  type MemberModalFormData,
  MemberModalFormFields,
} from './MemberModalFormFields';

interface RegisterMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (dto: ICreateMemberDto | FormData) => Promise<void>;
  activeTownName: string;
  isSubmitting: boolean;
}

export const RegisterMemberModal: React.FC<RegisterMemberModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  activeTownName,
  isSubmitting,
}) => {
  const { t } = useTranslation();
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

  if (!isOpen) return null;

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
        setErrorMsg('Image size must be less than 5MB');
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
    if (formData.avatarPreview) {
      URL.revokeObjectURL(formData.avatarPreview);
    }
    setFormData((prev) => ({
      ...prev,
      avatarFile: null,
      avatarPreview: null,
    }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!formData.fullName.trim()) {
      setErrorMsg('Full name is required.');
      return;
    }
    if (!formData.dateOfBirth) {
      setErrorMsg('Date of birth is required.');
      return;
    }
    if (formData.phoneDigits.length < 9) {
      setErrorMsg('Please enter a valid 9-digit Cameroonian telephone number.');
      return;
    }

    try {
      if (formData.avatarFile) {
        const payload = new FormData();
        payload.append('fullName', formData.fullName.trim());
        payload.append('gender', formData.gender);
        payload.append('dateOfBirth', formData.dateOfBirth);
        const cleanDigits = formData.phoneDigits.replace(/\D/g, '');
        if (formData.integrationDate)
          payload.append('integrationDate', formData.integrationDate);
        payload.append('phoneNumber', `+237${cleanDigits}`);
        if (formData.email.trim())
          payload.append('email', formData.email.trim());
        if (formData.preferredLanguage)
          payload.append('preferredLanguage', formData.preferredLanguage);
        payload.append('avatar', formData.avatarFile);
        await onSubmit(payload);
      } else {
        const cleanDigits = formData.phoneDigits.replace(/\D/g, '');
        await onSubmit({
          fullName: formData.fullName.trim(),
          gender: formData.gender,
          dateOfBirth: formData.dateOfBirth,
          integrationDate: formData.integrationDate || undefined,
          phoneNumber: `+237${cleanDigits}`,
          email: formData.email.trim() ? formData.email.trim() : undefined,
          preferredLanguage: formData.preferredLanguage,
        });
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
            <IdentificationBadge size={24} weight="duotone" />
          </div>
          <div className="flex flex-col">
            <h2 className="text-lg font-bold text-on-surface">
              {t('members:modal.registerTitle')}
            </h2>
            <p className="text-xs text-outline">
              {t('members:modal.registerSubtitle', { hub: activeTownName })}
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
          hideRoleSelect={true}
          isCreate={true}
        />

        {/* Submit / Cancel Actions */}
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
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <span>{t('members:modal.submitting')}</span>
            ) : (
              <span>{t('members:registerMember')}</span>
            )}
          </Button>
        </div>
      </form>
    </AppModal>
  );
};
