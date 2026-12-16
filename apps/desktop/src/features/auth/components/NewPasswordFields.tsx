import { useTranslation } from '@jrs/client-core';
import type React from 'react';
import type { NewPassword } from '../hooks/use-new-password';
import { PasswordField } from './PasswordField';
import { PasswordRequirements } from './PasswordRequirements';

interface NewPasswordFieldsProps {
  password: NewPassword;
  disabled?: boolean;
  /** A problem with the new password that its rules don't cover. */
  error?: string | false;
}

/** The new password, its rules, and the same password typed again. */
export function NewPasswordFields({
  password,
  disabled,
  error,
}: NewPasswordFieldsProps): React.ReactElement {
  const { t } = useTranslation();
  const matches =
    password.confirmation.length > 0 ? password.isConfirmed : undefined;

  return (
    <>
      <PasswordField
        id="new-password"
        label={t('auth:password.new')}
        value={password.value}
        onChange={password.setValue}
        placeholder={t('auth:password.newPlaceholder')}
        autoComplete="new-password"
        disabled={disabled}
        error={error}
      />
      <PasswordRequirements password={password.value} rules={password.rules} />
      <PasswordField
        id="confirm-password"
        label={t('auth:password.confirm')}
        value={password.confirmation}
        onChange={password.setConfirmation}
        placeholder={t('auth:password.confirmPlaceholder')}
        autoComplete="new-password"
        disabled={disabled}
        matches={matches}
        error={matches === false && t('auth:password.mismatch')}
      />
    </>
  );
}
