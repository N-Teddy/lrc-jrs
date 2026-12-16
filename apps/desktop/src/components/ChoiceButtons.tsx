import type React from 'react';
import { Button } from './Button';

interface ChoiceButtonsProps<T extends string> {
  options: { value: T; label: React.ReactNode; icon?: React.ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

/** A small set of options shown side by side, one of them selected. */
export function ChoiceButtons<T extends string>({
  options,
  value,
  onChange,
  label,
}: ChoiceButtonsProps<T>): React.ReactElement {
  return (
    <fieldset aria-label={label}>
      <div className="flex items-center gap-2 h-10">
        {options.map((option) => (
          <Button
            key={option.value}
            variant="custom"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className={`flex-1 h-full flex items-center justify-center gap-2 rounded-md text-xs font-bold border transition-all cursor-pointer ${
              option.value === value
                ? 'bg-on-primary-container text-primary-container border-primary-container shadow-2xs'
                : 'bg-surface-container-low text-outline border-surface-container-highest hover:bg-surface-container'
            }`}
          >
            {option.icon}
            <span>{option.label}</span>
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

interface LanguageChoiceProps {
  value: 'fr' | 'en';
  onChange: (value: 'fr' | 'en') => void;
  label: string;
}

/** The language a person reads their messages in. Names stay in their own language. */
export function LanguageChoice(props: LanguageChoiceProps): React.ReactElement {
  return (
    <ChoiceButtons
      {...props}
      options={[
        { value: 'fr', label: 'Français', icon: '🇫🇷' },
        { value: 'en', label: 'English', icon: '🇬🇧' },
      ]}
    />
  );
}
