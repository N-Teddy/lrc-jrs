import { useTranslation } from '@jrs/client-core';
import {
  CheckCircle,
  Eye,
  EyeSlash,
  Lock,
  XCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: 'current-password' | 'new-password';
  disabled?: boolean;
  /** Shows a tick or a cross. Leave it out while there is nothing to compare. */
  matches?: boolean;
  /** Small text under the field. */
  error?: string | false;
  /** Shown on the right of the label. */
  labelAction?: React.ReactNode;
}

export function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  disabled,
  matches,
  error,
  labelAction,
}: PasswordFieldProps): React.ReactElement {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div>
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="block text-xs font-bold text-on-surface">
          {label} <span className="text-primary-container">*</span>
        </label>
        {labelAction}
      </div>
      <div className="relative mt-1.5">
        <Lock
          size={18}
          weight="bold"
          className="pointer-events-none absolute inset-y-0 left-3.5 my-auto text-outline"
        />
        <Input
          size="lg"
          id={id}
          type={isVisible ? 'text' : 'password'}
          required
          autoComplete={autoComplete}
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`pl-10 ${matches === undefined ? 'pr-11' : 'pr-18'} disabled:cursor-not-allowed disabled:opacity-60`}
        />
        <div className="absolute inset-y-0 right-3.5 flex items-center gap-2">
          {matches === true && (
            <CheckCircle
              size={18}
              weight="fill"
              className="text-brand-secondary"
            />
          )}
          {matches === false && (
            <XCircle size={18} weight="fill" className="text-error" />
          )}
          <Button
            variant="custom"
            onClick={() => setIsVisible((visible) => !visible)}
            aria-label={t(
              isVisible ? 'auth:password.hide' : 'auth:password.show',
            )}
            className="text-outline hover:text-on-surface transition cursor-pointer"
          >
            {isVisible ? (
              <EyeSlash size={18} weight="bold" />
            ) : (
              <Eye size={18} weight="bold" />
            )}
          </Button>
        </div>
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}
