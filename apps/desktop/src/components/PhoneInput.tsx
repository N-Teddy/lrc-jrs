import { useTranslation } from '@jrs/client-core';
import type React from 'react';
import { colors } from '../constants/colors';
import { formatCameroonPhoneInput } from '../shared/formatting';
import { Input } from './Input';

interface PhoneInputProps {
  id: string;
  /** The local number, spaced: "677 12 34 56". */
  value: string;
  onChange: (value: string) => void;
}

/** A Cameroon phone number. The +237 is fixed and shown in front. */
export function PhoneInput({
  id,
  value,
  onChange,
}: PhoneInputProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="flex items-center h-10 w-full bg-surface-container-low rounded-md border border-surface-container-highest focus-within:border-primary-container focus-within:bg-white transition-all overflow-hidden">
      <div className="px-3 border-r border-surface-container-highest bg-surface-container h-full flex items-center gap-2 shrink-0 select-none">
        <svg
          width="18"
          height="12"
          viewBox="0 0 18 12"
          className="rounded-sm shrink-0 shadow-2xs"
          aria-label={t('members:form.cameroonFlag')}
        >
          <rect width="6" height="12" fill={colors.flagGreen} />
          <rect x="6" width="6" height="12" fill={colors.flagRed} />
          <rect x="12" width="6" height="12" fill={colors.flagYellow} />
          <polygon
            points="9,4.2 9.5,5.6 11,5.6 9.8,6.5 10.2,7.9 9,7 7.8,7.9 8.2,6.5 7,5.6 8.5,5.6"
            fill={colors.flagYellow}
          />
        </svg>
        <span className="text-xs font-bold text-on-surface-variant">+237</span>
      </div>
      <Input
        variant="custom"
        id={id}
        type="tel"
        required
        value={value}
        onChange={(e) => onChange(formatCameroonPhoneInput(e.target.value))}
        placeholder={t('members:form.phonePlaceholder')}
        className="flex-1 h-full min-w-0 px-3 bg-transparent text-xs text-on-surface placeholder:text-outline outline-none"
      />
    </div>
  );
}
