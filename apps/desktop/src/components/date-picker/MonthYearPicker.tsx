import { useTranslation } from '@jrs/client-core';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/use-click-outside';
import { Button } from '../Button';
import {
  formatDisplayMonthYear,
  getMonthNamesShort,
  padZero,
} from './date-utils';
import { PickerTrigger } from './PickerTrigger';

// ==========================================
// 2. MONTH & YEAR PICKER (For Integration Date)
// ==========================================

export interface MonthYearPickerProps {
  value: string; // YYYY-MM
  onChange: (value: string) => void;
  placeholder?: string;
  minDate?: string;
  maxDate?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  ariaLabel?: string;
}

export const MonthYearPicker: React.FC<MonthYearPickerProps> = ({
  value,
  onChange,
  placeholder = 'Select month & year',
  minDate,
  maxDate,
  disabled = false,
  id,
  className = '',
  ariaLabel,
}) => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language?.startsWith('fr');
  const monthNamesShort = getMonthNamesShort(isFrench);
  const effectivePlaceholder =
    placeholder !== 'Select month & year'
      ? placeholder
      : isFrench
        ? 'Sélectionner mois et année'
        : 'Select month & year';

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

  const initialYear = value
    ? parseInt(value.split('-')[0], 10) || new Date().getFullYear()
    : new Date().getFullYear();

  const [viewYear, setViewYear] = useState(initialYear);

  useEffect(() => {
    if (value) {
      const parts = value.split('-');
      if (parts.length >= 2) {
        const y = parseInt(parts[0], 10);
        if (!Number.isNaN(y)) setViewYear(y);
      }
    }
  }, [value]);

  useClickOutside(containerRef, () => setIsOpen(false), isOpen);

  const handleSelectMonth = (monthIndex: number) => {
    const formatted = `${viewYear}-${padZero(monthIndex + 1)}`;
    onChange(formatted);
    setIsOpen(false);
  };

  const selectedYear = value ? parseInt(value.split('-')[0], 10) : null;
  const selectedMonth = value ? parseInt(value.split('-')[1], 10) - 1 : null;
  const currentNow = new Date();
  const currentNowStr = `${currentNow.getFullYear()}-${padZero(currentNow.getMonth() + 1)}`;
  const monthValue = (year: number, monthIndex: number) =>
    year * 12 + monthIndex;
  const parseMonthValue = (date?: string) => {
    if (!date) return undefined;
    const [year, month] = date.split('-').map(Number);
    if (!year || !month || month < 1 || month > 12) return undefined;
    return monthValue(year, month - 1);
  };
  const minMonth = parseMonthValue(minDate);
  const maxMonth = parseMonthValue(maxDate);
  const isMonthDisabled = (year: number, monthIndex: number) => {
    const month = monthValue(year, monthIndex);
    return (
      (minMonth !== undefined && month < minMonth) ||
      (maxMonth !== undefined && month > maxMonth)
    );
  };
  const currentMonthDisabled = isMonthDisabled(
    currentNow.getFullYear(),
    currentNow.getMonth(),
  );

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
        displayText={
          value ? formatDisplayMonthYear(value, isFrench) : effectivePlaceholder
        }
        hasValue={Boolean(value)}
        onClear={() => onChange('')}
      />

      {/* Popover Card */}
      {isOpen && (
        <div
          className={`absolute ${
            openUpwards
              ? 'bottom-[calc(100%+6px)] origin-bottom-left'
              : 'top-[calc(100%+6px)] origin-top-left'
          } left-0 z-50 w-64 bg-white rounded-md border border-surface-container-highest shadow-xl p-3.5 animate-in fade-in zoom-in-95 duration-150`}
        >
          {/* Year Navigation */}
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-surface-container">
            <Button
              variant="custom"
              type="button"
              onClick={() => setViewYear((y) => y - 1)}
              disabled={
                minMonth !== undefined &&
                monthValue(viewYear - 1, 11) < minMonth
              }
              className="w-7 h-7 rounded-sm hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
              title={isFrench ? 'Année précédente' : 'Previous Year'}
            >
              <CaretLeft size={14} weight="bold" />
            </Button>
            <span className="text-sm font-bold text-on-surface">
              {viewYear}
            </span>
            <Button
              variant="custom"
              type="button"
              onClick={() => setViewYear((y) => y + 1)}
              disabled={
                maxMonth !== undefined && monthValue(viewYear + 1, 0) > maxMonth
              }
              className="w-7 h-7 rounded-sm hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
              title={isFrench ? 'Année suivante' : 'Next Year'}
            >
              <CaretRight size={14} weight="bold" />
            </Button>
          </div>

          {/* 12 Months Grid */}
          <div className="grid grid-cols-3 gap-2">
            {monthNamesShort.map((mShort, idx) => {
              const isSelected =
                selectedYear === viewYear && selectedMonth === idx;
              const isCurrent =
                currentNow.getFullYear() === viewYear &&
                currentNow.getMonth() === idx;
              const isOutOfRange = isMonthDisabled(viewYear, idx);

              return (
                <Button
                  variant="custom"
                  key={mShort}
                  type="button"
                  onClick={() => handleSelectMonth(idx)}
                  disabled={isOutOfRange}
                  className={`h-9 rounded-sm text-xs font-bold transition-all relative ${
                    isOutOfRange
                      ? 'cursor-not-allowed text-outline/40'
                      : isSelected
                        ? 'bg-primary-container text-white shadow-xs'
                        : isCurrent
                          ? 'text-primary-container bg-on-primary-container border border-peach-container'
                          : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                  }`}
                >
                  {mShort}
                </Button>
              );
            })}
          </div>

          {/* Quick bar */}
          <div className="mt-3 pt-2 border-t border-surface-container flex items-center justify-between text-[11px]">
            <Button
              variant="custom"
              type="button"
              disabled={currentMonthDisabled}
              onClick={() => {
                onChange(currentNowStr);
                setIsOpen(false);
              }}
              className="font-bold text-primary-container hover:underline cursor-pointer"
            >
              {isFrench ? 'Ce mois-ci' : 'This Month'}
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
        </div>
      )}
    </div>
  );
};
