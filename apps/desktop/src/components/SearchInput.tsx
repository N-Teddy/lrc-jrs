import { useTranslation } from '@jrs/client-core';
import { MagnifyingGlass, X } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from './Button';
import { Input } from './Input';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Takes the free space of its row instead of a fixed width. */
  grow?: boolean;
  /** The longest search the server accepts. */
  maxLength?: number;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChange,
  placeholder,
  grow = false,
  maxLength,
}) => {
  const { t } = useTranslation();

  return (
    <div
      className={`relative flex items-center gap-2.5 px-3.5 h-10 rounded-sm bg-surface-container-low border border-surface-container-highest focus-within:ring-2 focus-within:ring-primary-container/20 focus-within:border-primary-container focus-within:bg-white transition-all ${
        grow
          ? 'flex-1 min-w-[240px] max-w-md'
          : 'w-full sm:w-80 md:w-96 flex-initial'
      }`}
    >
      <MagnifyingGlass
        size={16}
        className="text-outline shrink-0"
        weight="bold"
      />
      <Input
        variant="custom"
        type="text"
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="bg-transparent text-xs text-on-surface placeholder:text-outline outline-none w-full pr-6"
      />
      {value && (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onChange('')}
          className="absolute right-1"
          title={t('common:clearSearch')}
          aria-label={t('common:clearSearch')}
        >
          <X size={14} weight="bold" />
        </Button>
      )}
    </div>
  );
};
