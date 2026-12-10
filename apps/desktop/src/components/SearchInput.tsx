import { useTranslation } from '@jrs/client-core';
import { MagnifyingGlass, X } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from './Button';
import { Input } from './Input';

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** 'box' = icon inside the field row (default); 'overlay' = icon floated inside input. */
  variant?: 'box' | 'overlay';
  /** 'md' = h-10 (default); 'sm' = h-9. */
  size?: 'md' | 'sm';
  className?: string;
  inputClassName?: string;
  'aria-label'?: string;
}

const BOX_SHELL =
  'relative flex items-center gap-2.5 px-3.5 rounded-sm bg-surface-container-low border border-surface-container-highest focus-within:ring-2 focus-within:ring-primary-container/20 focus-within:border-primary-container focus-within:bg-white transition-all w-full sm:w-80 md:w-96 flex-initial';
const BOX_INPUT =
  'bg-transparent text-xs text-on-surface placeholder:text-outline outline-none w-full pr-6';
const BOX_CLEAR =
  'absolute text-outline hover:text-on-surface p-0.5 cursor-pointer';

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChange,
  placeholder,
  variant = 'box',
  size = 'md',
  className = '',
  inputClassName = '',
  'aria-label': ariaLabel,
}) => {
  const { t } = useTranslation();

  if (variant === 'overlay') {
    return (
      <div className={`relative flex-1 min-w-[240px] max-w-md ${className}`}>
        <MagnifyingGlass
          size={16}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-outline"
          weight="bold"
        />
        <Input
          variant="custom"
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className={`w-full h-10 pl-9 pr-8 rounded-sm bg-surface-container-low border border-surface-container-highest text-xs text-on-surface placeholder:text-outline outline-none transition focus:bg-white focus:border-primary-container ${inputClassName}`}
        />
        {value && (
          <Button
            variant="custom"
            type="button"
            onClick={() => onChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-outline hover:text-on-surface rounded cursor-pointer"
          >
            <X size={12} weight="bold" />
          </Button>
        )}
      </div>
    );
  }

  const height = size === 'sm' ? 'h-9' : 'h-10';

  return (
    <div className={`${BOX_SHELL} ${height} ${className}`}>
      <MagnifyingGlass
        size={16}
        className="text-outline shrink-0"
        weight="bold"
      />
      <Input
        variant="custom"
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={`${BOX_INPUT} ${inputClassName}`}
      />
      {value && (
        <Button
          variant="custom"
          type="button"
          onClick={() => onChange('')}
          className={`${BOX_CLEAR} ${size === 'sm' ? 'right-2' : 'right-2.5'}`}
          title={t('common:clearSearch')}
        >
          <X size={14} weight="bold" />
        </Button>
      )}
    </div>
  );
};
