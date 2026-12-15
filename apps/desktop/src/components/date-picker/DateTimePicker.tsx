import { useTranslation } from '@jrs/client-core';
import { Clock } from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/use-click-outside';
import { Button } from '../Button';
import { CustomSelect } from '../CustomSelect';
import { DatePicker } from './DatePicker';
import {
  formatDateString,
  formatDisplayDate,
  HOUR_OPTIONS,
  MINUTE_OPTIONS,
} from './date-utils';
import { PickerTrigger } from './PickerTrigger';

// ==========================================
// 3. DATE-TIME PICKER (For Activities)
// ==========================================

export interface DateTimePickerProps {
  value: string; // YYYY-MM-DDTHH:mm
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  ariaLabel?: string;
  minDate?: string;
  maxDate?: string;
}

export const DateTimePicker: React.FC<DateTimePickerProps> = ({
  value,
  onChange,
  placeholder = 'Select date & time',
  disabled = false,
  id,
  className = '',
  ariaLabel,
  minDate,
  maxDate,
}) => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language?.startsWith('fr');
  const effectivePlaceholder =
    placeholder !== 'Select date & time'
      ? placeholder
      : isFrench
        ? 'Sélectionner date et heure'
        : 'Select date & time';

  const generatedId = useId();
  const inputId = id || generatedId;
  const [isOpen, setIsOpen] = useState(false);
  const [openUpwards, setOpenUpwards] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    if (spaceBelow < 380 && spaceAbove > spaceBelow) {
      setOpenUpwards(true);
    } else {
      setOpenUpwards(false);
    }
  }, [isOpen]);

  // Split date and time
  const [datePart, timePart] = value ? value.split('T') : ['', ''];
  const [hour, setHour] = useState(timePart ? timePart.split(':')[0] : '09');
  const [minute, setMinute] = useState(
    timePart ? timePart.split(':')[1] : '00',
  );

  useEffect(() => {
    if (value?.includes('T')) {
      const [, t] = value.split('T');
      if (t) {
        const [h, m] = t.split(':');
        if (h) setHour(h);
        if (m) setMinute(m);
      }
    }
  }, [value]);

  useClickOutside(containerRef, () => setIsOpen(false), isOpen);

  const handleDateChange = (newDate: string) => {
    if (!newDate) {
      onChange('');
      return;
    }
    const finalTime = `${hour || '09'}:${minute || '00'}`;
    onChange(`${newDate}T${finalTime}`);
  };

  const handleTimeChange = (newHour: string, newMin: string) => {
    setHour(newHour);
    setMinute(newMin);
    const dateToUse =
      datePart ||
      formatDateString(
        new Date().getFullYear(),
        new Date().getMonth(),
        new Date().getDate(),
      );
    onChange(`${dateToUse}T${newHour}:${newMin}`);
  };

  const displayFormatted = () => {
    if (!value) return '';
    const [d, t] = value.split('T');
    return `${formatDisplayDate(d, isFrench)}${t ? (isFrench ? ` à ${t}` : ` at ${t}`) : ''}`;
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Trigger */}
      <PickerTrigger
        inputId={inputId}
        disabled={disabled}
        isOpen={isOpen}
        onToggle={() => setIsOpen(!isOpen)}
        ariaLabel={ariaLabel}
        placeholder={effectivePlaceholder}
        displayText={value ? displayFormatted() : effectivePlaceholder}
        hasValue={Boolean(value)}
        onClear={() => onChange('')}
        icon={
          <Clock size={16} weight="bold" className="text-primary-container" />
        }
      />

      {/* Popover */}
      {isOpen && (
        <div
          className={`absolute ${
            openUpwards
              ? 'bottom-[calc(100%+6px)] origin-bottom-left'
              : 'top-[calc(100%+6px)] origin-top-left'
          } left-0 z-50 w-80 bg-white rounded-md border border-surface-container-highest shadow-xl p-3.5 animate-in fade-in zoom-in-95 duration-150`}
        >
          <DatePicker
            value={datePart}
            onChange={handleDateChange}
            placeholder={isFrench ? 'Sélectionner une date' : 'Select date'}
            className="mb-3"
            minDate={minDate}
            maxDate={maxDate}
          />

          {/* Time Picker Bar */}
          <div className="p-3 bg-surface-container-low rounded-sm border border-surface-container-highest flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-on-surface-variant">
              <Clock
                size={16}
                weight="duotone"
                className="text-primary-container"
              />
              <span>{isFrench ? 'Heure :' : 'Time:'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CustomSelect<string>
                value={hour}
                onChange={(val) => handleTimeChange(val, minute)}
                options={HOUR_OPTIONS}
                size="sm"
                className="w-20"
                menuClassName="min-w-[85px] w-auto max-h-44"
                menuPlacement="top"
                disablePortal
              />
              <span className="font-bold text-outline">:</span>
              <CustomSelect<string>
                value={minute}
                onChange={(val) => handleTimeChange(hour, val)}
                options={MINUTE_OPTIONS}
                size="sm"
                className="w-24"
                menuClassName="min-w-[95px] w-auto max-h-44"
                menuPlacement="top"
                disablePortal
              />
            </div>
          </div>

          <div className="mt-3 flex items-center justify-end">
            <Button
              variant="custom"
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-3.5 py-1.5 bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold rounded-sm shadow-xs cursor-pointer"
            >
              {isFrench ? 'Terminé' : 'Done'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
