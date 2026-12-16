import { useState } from 'react';
import { validatePasswordRules } from '../utils/password.utils';

/** A new password typed twice. Used by first setup, change and reset. */
export function useNewPassword() {
  const [value, setValue] = useState('');
  const [confirmation, setConfirmation] = useState('');

  const rules = validatePasswordRules(value);
  const isConfirmed = value.length > 0 && value === confirmation;

  return {
    value,
    setValue,
    confirmation,
    setConfirmation,
    rules,
    isConfirmed,
    isValid: isConfirmed && rules.every((rule) => rule.met),
  };
}

export type NewPassword = ReturnType<typeof useNewPassword>;
