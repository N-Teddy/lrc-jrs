import { useTranslation } from '@jrs/client-core';
import { Check, Key } from '@phosphor-icons/react';
import type React from 'react';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { FormErrorNotice } from '../../../components/FormErrorNotice';
import { ModalHeader } from '../../../components/ModalHeader';
import { useChangePassword } from '../hooks/use-change-password';
import { NewPasswordFields } from './NewPasswordFields';
import { PasswordField } from './PasswordField';

interface ChangePasswordModalProps {
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  onClose,
}) => {
  const { t } = useTranslation();
  const {
    currentPassword,
    handleCurrentPasswordChange,
    password,
    isReused,
    isPending,
    errorMessage,
    isSubmitDisabled,
    handleSubmit,
  } = useChangePassword({ onClose });

  return (
    <AppModal
      isOpen
      onClose={isPending ? undefined : onClose}
      closeOnEscape={!isPending}
      panelClassName="relative w-full max-w-xl my-auto max-h-[92vh] bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden"
      aria-labelledby="change-pw-title"
    >
      <ModalHeader
        icon={Key}
        title={t('auth:changePassword.title')}
        subtitle={t('auth:changePassword.subtitle')}
        titleId="change-pw-title"
        onClose={onClose}
      />

      <form onSubmit={handleSubmit} className="flex flex-col min-h-0">
        <div className="p-6 space-y-4 overflow-y-auto">
          <FormErrorNotice message={errorMessage} />
          <PasswordField
            id="current-password"
            label={t('auth:changePassword.currentPasswordLabel')}
            value={currentPassword}
            onChange={handleCurrentPasswordChange}
            placeholder={t('auth:changePassword.currentPasswordPlaceholder')}
            autoComplete="current-password"
          />
          <NewPasswordFields
            password={password}
            error={isReused && t('auth:changePassword.reusedWarning')}
          />
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-surface-container shrink-0">
          <Button variant="outline" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button type="submit" disabled={isSubmitDisabled} loading={isPending}>
            {!isPending && <Check size={16} weight="bold" />}
            <span>
              {isPending
                ? t('auth:changePassword.updating')
                : t('auth:changePassword.updatePassword')}
            </span>
          </Button>
        </div>
      </form>
    </AppModal>
  );
};
