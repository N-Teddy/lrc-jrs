import { useTranslation } from '@jrs/client-core';
import { CaretDown, CaretLeft, CaretRight } from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/use-click-outside';
import { Button } from '../Button';
import {
  formatDateString,
  formatDisplayDate,
  getDayNamesShort,
  getDaysInMonth,
  getFirstDayOfWeek,
  getMonthNames,
  getMonthNamesShort,
} from './date-utils';
import { PickerTrigger } from './PickerTrigger';

// ==========================================
// 1. DATE PICKER
// ==========================================

export interface DatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  placeholder?: string;
  minDate?: string;
  maxDate?: string;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  className?: string;
  ariaLabel?: string;
}

export const DatePicker: React.FC<DatePickerProps> = ({
  value,
  onChange,
  placeholder = 'Select date',
  minDate,
  maxDate,
  disabled = false,
  id,
  className = '',
  ariaLabel,
}) => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language?.startsWith('fr');
  const monthNames = getMonthNames(isFrench);
  const monthNamesShort = getMonthNamesShort(isFrench);
  const dayNamesShort = getDayNamesShort(isFrench);
  const effectivePlaceholder =
    placeholder !== 'Select date'
      ? placeholder
      : isFrench
        ? 'Sélectionner une date'
        : 'Select date';

  const generatedId = useId();
  const inputId = id || generatedId;
  const [isOpen, setIsOpen] = useState(false);
  const [openUpwards, setOpenUpwards] = useState(false);
  const [viewMode, setViewMode] = useState<'days' | 'months' | 'years'>('days');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    if (spaceBelow < 320 && spaceAbove > spaceBelow) {
      setOpenUpwards(true);
    } else {
      setOpenUpwards(false);
    }
  }, [isOpen]);

  // Parse initial view
  const initialDate = value ? new Date(value) : new Date();
  const validInitial = !Number.isNaN(initialDate.getTime());
  const [viewYear, setViewYear] = useState(
    validInitial ? initialDate.getFullYear() : new Date().getFullYear(),
  );
  const [viewMonth, setViewMonth] = useState(
    validInitial ? initialDate.getMonth() : new Date().getMonth(),
  );

  // Sync view when value changes
  useEffect(() => {
    if (value) {
      const parts = value.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        if (!Number.isNaN(y) && !Number.isNaN(m)) {
          setViewYear(y);
          setViewMonth(m);
        }
      }
    }
  }, [value]);

  // Click outside to close
  useClickOutside(
    containerRef,
    () => {
      setIsOpen(false);
      setViewMode('days');
    },
    isOpen,
  );

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((prev) => prev - 1);
    } else {
      setViewMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((prev) => prev + 1);
    } else {
      setViewMonth((prev) => prev + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    const formatted = formatDateString(viewYear, viewMonth, day);
    onChange(formatted);
    setIsOpen(false);
    setViewMode('days');
  };

  const daysInCurrentMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDayOffset = getFirstDayOfWeek(viewYear, viewMonth);
  const daysInPrevMonth = getDaysInMonth(
    viewMonth === 0 ? viewYear - 1 : viewYear,
    viewMonth === 0 ? 11 : viewMonth - 1,
  );

  const todayStr = formatDateString(
    new Date().getFullYear(),
    new Date().getMonth(),
    new Date().getDate(),
  );

  // Year range for quick selector (e.g., past 80 years to 5 years in future)
  const currentYear = new Date().getFullYear();
  const yearOptions: number[] = [];
  for (let y = currentYear + 5; y >= currentYear - 80; y--) {
    yearOptions.push(y);
  }

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Input Trigger */}
      <PickerTrigger
        inputId={inputId}
        disabled={disabled}
        isOpen={isOpen}
        onToggle={() => setIsOpen(!isOpen)}
        ariaLabel={ariaLabel}
        placeholder={effectivePlaceholder}
        displayText={
          value ? formatDisplayDate(value, isFrench) : effectivePlaceholder
        }
        hasValue={Boolean(value)}
        onClear={() => onChange('')}
      />

      {/* Popover Calendar */}
      {isOpen && (
        <div
          className={`absolute ${
            openUpwards
              ? 'bottom-[calc(100%+6px)] origin-bottom-left'
              : 'top-[calc(100%+6px)] origin-top-left'
          } left-0 z-50 w-72 bg-white rounded-md border border-surface-container-highest shadow-xl p-3.5 animate-in fade-in zoom-in-95 duration-150`}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-surface-container">
            <div className="flex items-center gap-1">
              <Button
                variant="custom"
                type="button"
                onClick={() =>
                  setViewMode(viewMode === 'months' ? 'days' : 'months')
                }
                className="px-2 py-1 rounded-sm text-xs font-bold text-on-surface hover:bg-surface-container-low hover:text-primary-container transition-colors flex items-center gap-1"
              >
                <span>{monthNames[viewMonth]}</span>
                <CaretDown size={11} weight="bold" />
              </Button>
              <Button
                variant="custom"
                type="button"
                onClick={() =>
                  setViewMode(viewMode === 'years' ? 'days' : 'years')
                }
                className="px-2 py-1 rounded-sm text-xs font-bold text-on-surface hover:bg-surface-container-low hover:text-primary-container transition-colors flex items-center gap-1"
              >
                <span>{viewYear}</span>
                <CaretDown size={11} weight="bold" />
              </Button>
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="custom"
                type="button"
                onClick={handlePrevMonth}
                className="w-7 h-7 rounded-sm hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
                title={isFrench ? 'Mois précédent' : 'Previous month'}
              >
                <CaretLeft size={14} weight="bold" />
              </Button>
              <Button
                variant="custom"
                type="button"
                onClick={handleNextMonth}
                className="w-7 h-7 rounded-sm hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
                title={isFrench ? 'Mois suivant' : 'Next month'}
              >
                <CaretRight size={14} weight="bold" />
              </Button>
            </div>
          </div>

          {/* VIEW: Month selector grid */}
          {viewMode === 'months' && (
            <div className="grid grid-cols-3 gap-1.5 py-1">
              {monthNamesShort.map((mName, idx) => {
                const isSelected = viewMonth === idx;
                return (
                  <Button
                    variant="custom"
                    key={mName}
                    type="button"
                    onClick={() => {
                      setViewMonth(idx);
                      setViewMode('days');
                    }}
                    className={`h-9 rounded-sm text-xs font-bold transition-all ${
                      isSelected
                        ? 'bg-primary-container text-white shadow-xs'
                        : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                    }`}
                  >
                    {mName}
                  </Button>
                );
              })}
            </div>
          )}

          {/* VIEW: Year selector scroll list */}
          {viewMode === 'years' && (
            <div className="grid grid-cols-4 gap-1.5 max-h-48 overflow-y-auto py-1 pr-1">
              {yearOptions.map((y) => {
                const isSelected = viewYear === y;
                return (
                  <Button
                    variant="custom"
                    key={y}
                    type="button"
                    onClick={() => {
                      setViewYear(y);
                      setViewMode('days');
                    }}
                    className={`h-8 rounded-sm text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-primary-container text-white font-bold shadow-xs'
                        : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                    }`}
                  >
                    {y}
                  </Button>
                );
              })}
            </div>
          )}

          {/* VIEW: Days grid */}
          {viewMode === 'days' && (
            <>
              {/* Day of Week Headers */}
              <div className="grid grid-cols-7 gap-1 text-center mb-1">
                {dayNamesShort.map((d) => (
                  <div
                    key={d}
                    className="h-6 flex items-center justify-center text-[10px] font-bold text-outline uppercase"
                  >
                    {d}
                  </div>
                ))}
              </div>

              {/* Day Cells */}
              <div className="grid grid-cols-7 gap-1 text-center">
                {/* Previous month filler days */}
                {Array.from({ length: firstDayOffset }).map((_, idx) => {
                  const dayNum = daysInPrevMonth - firstDayOffset + idx + 1;
                  return (
                    <div
                      key={`prev-${idx}`}
                      className="h-8 flex items-center justify-center text-xs text-[#c4b5af] select-none"
                    >
                      {dayNum}
                    </div>
                  );
                })}

                {/* Current month days */}
                {Array.from({ length: daysInCurrentMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const dateStr = formatDateString(viewYear, viewMonth, day);
                  const isSelected = value === dateStr;
                  const isToday = todayStr === dateStr;
                  const isDisabled = Boolean(
                    (minDate && dateStr < minDate) ||
                      (maxDate && dateStr > maxDate),
                  );

                  return (
                    <Button
                      variant="custom"
                      key={`curr-${day}`}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => handleSelectDay(day)}
                      className={`h-8 rounded-sm text-xs font-medium transition-all flex items-center justify-center relative ${
                        isSelected
                          ? 'bg-primary-container text-white font-bold shadow-xs'
                          : isToday
                            ? 'text-primary-container font-bold bg-on-primary-container border border-peach-container'
                            : isDisabled
                              ? 'text-[#c4b5af] cursor-not-allowed opacity-40'
                              : 'text-on-surface hover:bg-surface-container-low hover:text-primary-container'
                      }`}
                    >
                      {day}
                      {isToday && !isSelected && (
                        <span className="absolute bottom-1 w-1 h-1 rounded-full bg-primary-container" />
                      )}
                    </Button>
                  );
                })}
              </div>

              {/* Bottom Quick Bar */}
              <div className="mt-3 pt-2 border-t border-surface-container flex items-center justify-between text-[11px]">
                <Button
                  variant="custom"
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setViewYear(now.getFullYear());
                    setViewMonth(now.getMonth());
                    handleSelectDay(now.getDate());
                  }}
                  className="font-bold text-primary-container hover:underline cursor-pointer"
                >
                  {isFrench ? "Aujourd'hui" : 'Today'}
                </Button>
                {value && (
                  <Button
                    variant="custom"
                    type="button"
                    onClick={() => {
                      onChange('');
                      setIsOpen(false);
                    }}
                    className="font-medium text-outline hover:text-on-surface cursor-pointer"
                  >
                    {isFrench ? 'Effacer' : 'Clear'}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
