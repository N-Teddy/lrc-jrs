import { useTranslation } from '@jrs/client-core';
import { CalendarBlank, X } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../Button';

export interface PickerTriggerProps {
  inputId?: string;
  isOpen: boolean;
  onToggle: () => void;
  placeholder?: string;
  displayText: string;
  hasValue: boolean;
  onClear: () => void;
  icon?: React.ReactNode;
}

export const PickerTrigger: React.FC<PickerTriggerProps> = ({
  inputId,
  isOpen,
  onToggle,
  placeholder,
  displayText,
  hasValue,
  onClear,
  icon,
}) => {
  const { t } = useTranslation();

  return (
    <div
      id={inputId}
      role="combobox"
      tabIndex={0}
      aria-label={placeholder}
      aria-expanded={isOpen}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggle();
        }
      }}
      className={`w-full flex items-center justify-between h-10 px-3.5 rounded-sm border text-xs transition-all cursor-pointer select-none ${
        isOpen
          ? 'bg-white border-primary-container ring-2 ring-primary-container/20 shadow-xs'
          : 'bg-surface-container-low hover:bg-surface-container border-surface-container-highest focus:bg-white focus:border-primary-container'
      }`}
    >
      <span
        className={`truncate font-medium ${
          hasValue ? 'text-on-surface' : 'text-outline'
        }`}
      >
        {displayText}
      </span>
      <div className="flex items-center gap-1.5 text-outline shrink-0">
        {hasValue && (
          <Button
            variant="custom"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClear();
            }}
            className="p-1 rounded hover:bg-surface-container-highest text-outline hover:text-on-surface transition-colors"
            title={t('common:clear')}
          >
            <X size={12} />
          </Button>
        )}
        {icon ?? (
          <CalendarBlank
            size={16}
            weight="bold"
            className="text-primary-container"
          />
        )}
      </div>
    </div>
  );
};
