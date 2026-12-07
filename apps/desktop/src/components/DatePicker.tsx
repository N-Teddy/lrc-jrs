import { useTranslation } from '@jrs/client-core';
import {
  CalendarBlank,
  CaretDown,
  CaretLeft,
  CaretRight,
  Clock,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { useClickOutside } from '../hooks/use-click-outside';
import { CustomSelect, type SelectOption } from './CustomSelect';

// ==========================================
// CONSTANTS & HELPERS
// ==========================================

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_NAMES_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

const MONTH_NAMES_SHORT_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTH_NAMES_SHORT_FR = [
  'Janv.',
  'Févr.',
  'Mars',
  'Avr.',
  'Mai',
  'Juin',
  'Juil.',
  'Août',
  'Sept.',
  'Oct.',
  'Nov.',
  'Déc.',
];

const DAY_NAMES_SHORT_EN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const DAY_NAMES_SHORT_FR = ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'];

function getMonthNames(isFrench: boolean) {
  return isFrench ? MONTH_NAMES_FR : MONTH_NAMES_EN;
}

function getMonthNamesShort(isFrench: boolean) {
  return isFrench ? MONTH_NAMES_SHORT_FR : MONTH_NAMES_SHORT_EN;
}

function getDayNamesShort(isFrench: boolean) {
  return isFrench ? DAY_NAMES_SHORT_FR : DAY_NAMES_SHORT_EN;
}

function padZero(n: number): string {
  return n.toString().padStart(2, '0');
}

const HOUR_OPTIONS: SelectOption<string>[] = Array.from({ length: 24 }).map(
  (_, i) => {
    const h = padZero(i);
    return { value: h, label: `${h} h` };
  },
);

const MINUTE_OPTIONS: SelectOption<string>[] = [
  '00',
  '05',
  '10',
  '15',
  '20',
  '25',
  '30',
  '35',
  '40',
  '45',
  '50',
  '55',
].map((m) => ({ value: m, label: `${m} min` }));

function formatDateString(
  year: number,
  monthIndex: number,
  day: number,
): string {
  return `${year}-${padZero(monthIndex + 1)}-${padZero(day)}`;
}

function formatDisplayDate(isoDateStr?: string, isFrench = false): string {
  if (!isoDateStr) return '';
  const parts = isoDateStr.split('-');
  if (parts.length < 3) return isoDateStr;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day))
    return isoDateStr;
  const monthNamesShort = getMonthNamesShort(isFrench);
  return `${day} ${monthNamesShort[month]} ${year}`;
}

function formatDisplayMonthYear(val?: string, isFrench = false): string {
  if (!val) return '';
  const parts = val.split('-');
  if (parts.length < 2) return val;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  if (Number.isNaN(year) || Number.isNaN(month)) return val;
  const monthNames = getMonthNames(isFrench);
  return `${monthNames[month]} ${year}`;
}

function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function getFirstDayOfWeek(year: number, monthIndex: number): number {
  // Monday = 0, Sunday = 6
  const day = new Date(year, monthIndex, 1).getDay();
  return (day + 6) % 7;
}

interface PickerTriggerProps {
  inputId?: string;
  disabled?: boolean;
  isOpen: boolean;
  onToggle: () => void;
  ariaLabel?: string;
  placeholder?: string;
  displayText: string;
  hasValue: boolean;
  onClear: () => void;
  icon?: React.ReactNode;
}

const PickerTrigger: React.FC<PickerTriggerProps> = ({
  inputId,
  disabled,
  isOpen,
  onToggle,
  ariaLabel,
  placeholder,
  displayText,
  hasValue,
  onClear,
  icon,
}) => (
  <div
    id={inputId}
    role="combobox"
    tabIndex={disabled ? -1 : 0}
    aria-label={ariaLabel || placeholder}
    aria-expanded={isOpen}
    onClick={() => !disabled && onToggle()}
    onKeyDown={(e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
        e.preventDefault();
        onToggle();
      }
    }}
    className={`w-full flex items-center justify-between h-10 px-3.5 rounded-sm border text-xs transition-all cursor-pointer select-none ${
      disabled
        ? 'opacity-60 bg-surface-container border-surface-container-highest cursor-not-allowed'
        : isOpen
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
      {hasValue && !disabled && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClear();
          }}
          className="p-1 rounded hover:bg-surface-container-highest text-outline hover:text-on-surface transition-colors"
          title="Clear"
        >
          <X size={12} />
        </button>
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
              <button
                type="button"
                onClick={() =>
                  setViewMode(viewMode === 'months' ? 'days' : 'months')
                }
                className="px-2 py-1 rounded-sm text-xs font-bold text-on-surface hover:bg-surface-container-low hover:text-primary-container transition-colors flex items-center gap-1"
              >
                <span>{monthNames[viewMonth]}</span>
                <CaretDown size={11} weight="bold" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setViewMode(viewMode === 'years' ? 'days' : 'years')
                }
                className="px-2 py-1 rounded-sm text-xs font-bold text-on-surface hover:bg-surface-container-low hover:text-primary-container transition-colors flex items-center gap-1"
              >
                <span>{viewYear}</span>
                <CaretDown size={11} weight="bold" />
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="w-7 h-7 rounded-sm hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
                title={isFrench ? 'Mois précédent' : 'Previous month'}
              >
                <CaretLeft size={14} weight="bold" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="w-7 h-7 rounded-sm hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
                title={isFrench ? 'Mois suivant' : 'Next month'}
              >
                <CaretRight size={14} weight="bold" />
              </button>
            </div>
          </div>

          {/* VIEW: Month selector grid */}
          {viewMode === 'months' && (
            <div className="grid grid-cols-3 gap-1.5 py-1">
              {monthNamesShort.map((mName, idx) => {
                const isSelected = viewMonth === idx;
                return (
                  <button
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
                  </button>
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
                  <button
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
                  </button>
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
                    <button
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
                    </button>
                  );
                })}
              </div>

              {/* Bottom Quick Bar */}
              <div className="mt-3 pt-2 border-t border-surface-container flex items-center justify-between text-[11px]">
                <button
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
                </button>
                {value && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange('');
                      setIsOpen(false);
                    }}
                    className="font-medium text-outline hover:text-on-surface cursor-pointer"
                  >
                    {isFrench ? 'Effacer' : 'Clear'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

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
            <button
              type="button"
              onClick={() => setViewYear((y) => y - 1)}
              className="w-7 h-7 rounded-sm hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
              title={isFrench ? 'Année précédente' : 'Previous Year'}
            >
              <CaretLeft size={14} weight="bold" />
            </button>
            <span className="text-sm font-bold text-on-surface">
              {viewYear}
            </span>
            <button
              type="button"
              onClick={() => setViewYear((y) => y + 1)}
              className="w-7 h-7 rounded-sm hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
              title={isFrench ? 'Année suivante' : 'Next Year'}
            >
              <CaretRight size={14} weight="bold" />
            </button>
          </div>

          {/* 12 Months Grid */}
          <div className="grid grid-cols-3 gap-2">
            {monthNamesShort.map((mShort, idx) => {
              const isSelected =
                selectedYear === viewYear && selectedMonth === idx;
              const isCurrent =
                currentNow.getFullYear() === viewYear &&
                currentNow.getMonth() === idx;

              return (
                <button
                  key={mShort}
                  type="button"
                  onClick={() => handleSelectMonth(idx)}
                  className={`h-9 rounded-sm text-xs font-bold transition-all relative ${
                    isSelected
                      ? 'bg-primary-container text-white shadow-xs'
                      : isCurrent
                        ? 'text-primary-container bg-on-primary-container border border-peach-container'
                        : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                  }`}
                >
                  {mShort}
                </button>
              );
            })}
          </div>

          {/* Quick bar */}
          <div className="mt-3 pt-2 border-t border-surface-container flex items-center justify-between text-[11px]">
            <button
              type="button"
              onClick={() => {
                onChange(currentNowStr);
                setIsOpen(false);
              }}
              className="font-bold text-primary-container hover:underline cursor-pointer"
            >
              {isFrench ? 'Ce mois-ci' : 'This Month'}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setIsOpen(false);
                }}
                className="font-medium text-outline hover:text-on-surface cursor-pointer"
              >
                {isFrench ? 'Effacer' : 'Clear'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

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
              />
            </div>
          </div>

          <div className="mt-3 flex items-center justify-end">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-3.5 py-1.5 bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold rounded-sm shadow-xs cursor-pointer"
            >
              {isFrench ? 'Terminé' : 'Done'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
