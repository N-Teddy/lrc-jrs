import { useTranslation } from '@jrs/client-core';
import {
  CalendarBlank,
  CaretDown,
  CaretLeft,
  CaretRight,
  Check,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PeriodMode } from '../constants/enums';
import { formatDate, getRecentYears } from '../shared/dates';
import { Button } from './Button';

export interface DatePeriodFilterProps {
  year: number | undefined;
  month: number | undefined; // 1 to 12
  onPeriodChange: (year: number | undefined, month: number | undefined) => void;
  availableYears?: number[];
  size?: 'sm' | 'md';
  className?: string;
  placeholder?: string;
  align?: 'left' | 'right';
}

export const DatePeriodFilter: React.FC<DatePeriodFilterProps> = ({
  year,
  month,
  onPeriodChange,
  availableYears = getRecentYears(),
  size = 'md',
  className = '',
  placeholder,
  align,
}) => {
  const { t, i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const [computedAlign, setComputedAlign] = useState<'left' | 'right'>(
    align || 'left',
  );

  const determineAlignment = useCallback((): 'left' | 'right' => {
    if (align) return align;
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const popoverWidth = 288;
      const spaceRight = window.innerWidth - rect.left;
      if (spaceRight < popoverWidth + 24 || rect.left > window.innerWidth / 2) {
        return 'right';
      }
    }
    return 'left';
  }, [align]);

  // Synchronize alignment on open and resize
  useEffect(() => {
    if (align) {
      setComputedAlign(align);
      return;
    }
    if (isOpen) {
      setComputedAlign(determineAlignment());
    }
  }, [isOpen, align, determineAlignment]);

  useEffect(() => {
    if (!isOpen || align) return;
    const handleResize = () => {
      setComputedAlign(determineAlignment());
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isOpen, align, determineAlignment]);

  // Default active year in popover view
  const currentDefaultYear = availableYears[0] || new Date().getFullYear();
  const [viewYear, setViewYear] = useState<number>(year || currentDefaultYear);

  // Sync view year when external year prop changes
  useEffect(() => {
    if (year) {
      setViewYear(year);
    }
  }, [year]);

  // Determine current active mode
  const currentMode: PeriodMode = useMemo(() => {
    if (month !== undefined && year !== undefined) return PeriodMode.Month;
    if (year !== undefined) return PeriodMode.Year;
    return PeriodMode.All;
  }, [year, month]);

  const [activeTab, setActiveTab] = useState<PeriodMode>(
    currentMode === PeriodMode.All ? PeriodMode.Month : currentMode,
  );

  // Close on outside click
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen]);

  // Close on escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Formatted months based on current language
  const months = useMemo(() => {
    const lang = i18n.language || 'en';
    return Array.from({ length: 12 }, (_, i) => {
      const date = new Date(new Date().getFullYear(), i, 1);
      const shortName = formatDate(date, { locale: lang, month: 'short' });
      const fullName = formatDate(date, { locale: lang, month: 'long' });
      return {
        monthNum: i + 1,
        short:
          shortName.charAt(0).toUpperCase() +
          shortName.slice(1).replace('.', ''),
        full: fullName.charAt(0).toUpperCase() + fullName.slice(1),
      };
    });
  }, [i18n.language]);

  // Trigger label text
  const label = useMemo(() => {
    if (year === undefined && month === undefined) {
      return placeholder || t('activities:filters.allDates', 'All Dates');
    }
    if (year !== undefined && month === undefined) {
      return size === 'sm'
        ? `${year}`
        : `${year} (${t('activities:filters.fullYearShort', 'Full Year')})`;
    }
    if (year !== undefined && month !== undefined) {
      const monthObj = months[month - 1];
      return `${monthObj?.short || month} ${year}`;
    }
    return placeholder || t('common:selectPeriod');
  }, [year, month, months, placeholder, size, t]);

  const isFiltered = year !== undefined || month !== undefined;

  const handleToggle = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        setComputedAlign(determineAlignment());
      }
      return next;
    });
  };

  const handleClear = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    onPeriodChange(undefined, undefined);
    setActiveTab(PeriodMode.Month);
    setIsOpen(false);
  };

  const handleSelectYearOnly = (y: number) => {
    onPeriodChange(y, undefined);
    setIsOpen(false);
  };

  const handleSelectMonth = (mNum: number) => {
    onPeriodChange(viewYear, mNum);
    setIsOpen(false);
  };

  const handlePrevYear = () => {
    const idx = availableYears.indexOf(viewYear);
    if (idx !== -1 && idx < availableYears.length - 1) {
      setViewYear(availableYears[idx + 1]);
    } else {
      setViewYear((prev) => prev - 1);
    }
  };

  const handleNextYear = () => {
    const idx = availableYears.indexOf(viewYear);
    if (idx > 0) {
      setViewYear(availableYears[idx - 1]);
    } else {
      setViewYear((prev) => prev + 1);
    }
  };

  const sizeClasses =
    size === 'sm' ? 'h-9 px-3 text-xs gap-1.5' : 'h-10 px-3.5 text-xs gap-2';

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      {/* Trigger Capsule */}
      <div
        className={`flex items-center justify-between rounded-sm border transition-all select-none font-medium ${sizeClasses} ${
          isFiltered
            ? 'bg-[#fff5f2] border-primary-container/40 text-primary-container shadow-2xs font-semibold'
            : 'bg-surface-container-low hover:bg-surface-container border-surface-container-highest text-on-surface'
        }`}
      >
        <Button
          variant="custom"
          type="button"
          onClick={handleToggle}
          className="flex items-center gap-2 min-w-0 flex-1 h-full cursor-pointer focus:outline-hidden text-left"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
        >
          <CalendarBlank
            size={16}
            weight={isFiltered ? 'fill' : 'bold'}
            className={
              isFiltered
                ? 'text-primary-container shrink-0'
                : 'text-outline shrink-0'
            }
          />
          <span className="truncate max-w-[125px] sm:max-w-[170px]">
            {label}
          </span>
        </Button>

        <div className="flex items-center gap-1 ml-1.5 shrink-0">
          {isFiltered && (
            <Button
              variant="custom"
              type="button"
              onClick={handleClear}
              title={t('common:clearPeriodFilter')}
              className="w-4 h-4 rounded-full hover:bg-primary-container/15 flex items-center justify-center text-primary-container cursor-pointer"
            >
              <X size={11} weight="bold" />
            </Button>
          )}
          <Button
            variant="custom"
            type="button"
            onClick={handleToggle}
            tabIndex={-1}
            aria-hidden="true"
            className="flex items-center justify-center cursor-pointer text-outline focus:outline-hidden"
          >
            <CaretDown
              size={13}
              weight="bold"
              className={`transition-transform duration-150 ${
                isOpen ? 'rotate-180' : ''
              }`}
            />
          </Button>
        </div>
      </div>

      {/* Popover Card */}
      {isOpen && (
        <div
          className={`absolute ${
            computedAlign === 'right'
              ? 'right-0 left-auto'
              : 'left-0 right-auto'
          } top-full mt-1.5 z-50 w-72 max-w-[calc(100vw-2rem)] bg-white rounded-md border border-surface-container-highest shadow-xl p-3.5 flex flex-col gap-3 animate-in fade-in zoom-in-95 duration-100`}
        >
          {/* Header Segmented Control */}
          <div className="grid grid-cols-3 p-1 bg-surface-container-low rounded-sm border border-surface-container-highest/80 text-[11px] font-bold">
            <Button
              variant="custom"
              type="button"
              onClick={() => setActiveTab(PeriodMode.Month)}
              className={`py-1.5 px-2 rounded-sm transition-all cursor-pointer text-center ${
                activeTab === PeriodMode.Month
                  ? 'bg-white text-primary-container shadow-2xs font-extrabold'
                  : 'text-outline hover:text-on-surface'
              }`}
            >
              {t('common:month')}
            </Button>
            <Button
              variant="custom"
              type="button"
              onClick={() => setActiveTab(PeriodMode.Year)}
              className={`py-1.5 px-2 rounded-sm transition-all cursor-pointer text-center ${
                activeTab === PeriodMode.Year
                  ? 'bg-white text-primary-container shadow-2xs font-extrabold'
                  : 'text-outline hover:text-on-surface'
              }`}
            >
              {t('common:year')}
            </Button>
            <Button
              variant="custom"
              type="button"
              onClick={handleClear}
              className={`py-1.5 px-2 rounded-sm transition-all cursor-pointer text-center ${
                !isFiltered
                  ? 'bg-white text-primary-container shadow-2xs font-extrabold'
                  : 'text-outline hover:text-on-surface'
              }`}
            >
              {t('common:allTime', 'All Time')}
            </Button>
          </div>

          {/* TAB 1: Month Selection with Year Stepper */}
          {activeTab === PeriodMode.Month && (
            <div className="flex flex-col gap-2.5">
              {/* Year Navigator */}
              <div className="flex items-center justify-between px-1 py-1 rounded-md bg-[#fdfbf9] border border-surface-container-highest/60">
                <Button
                  variant="custom"
                  type="button"
                  onClick={handlePrevYear}
                  className="w-7 h-7 rounded-md hover:bg-surface-container-low text-outline hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
                  title={t('common:previousYear')}
                >
                  <CaretLeft size={14} weight="bold" />
                </Button>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-extrabold text-on-surface">
                    {viewYear}
                  </span>
                  {year === viewYear && month !== undefined && (
                    <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />
                  )}
                </div>
                <Button
                  variant="custom"
                  type="button"
                  onClick={handleNextYear}
                  className="w-7 h-7 rounded-md hover:bg-surface-container-low text-outline hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
                  title={t('common:nextYear')}
                >
                  <CaretRight size={14} weight="bold" />
                </Button>
              </div>

              {/* 12 Months Grid (4 columns x 3 rows) */}
              <div className="grid grid-cols-4 gap-1.5">
                {months.map((m) => {
                  const isSelected = year === viewYear && month === m.monthNum;
                  return (
                    <Button
                      variant="custom"
                      key={m.monthNum}
                      type="button"
                      onClick={() => handleSelectMonth(m.monthNum)}
                      className={`h-8 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center justify-center ${
                        isSelected
                          ? 'bg-primary-container text-white shadow-xs font-bold'
                          : 'bg-surface-container-low/70 hover:bg-surface-container-low text-on-surface-variant hover:text-on-surface border border-transparent hover:border-surface-container-highest'
                      }`}
                    >
                      {m.short}
                    </Button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: Full Year Selection */}
          {activeTab === PeriodMode.Year && (
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-outline px-1">
                {t('activities:filters.selectProgramYear', {
                  defaultValue: 'Select an entire program year:',
                })}
              </span>
              <div className="grid grid-cols-2 gap-2">
                {availableYears.map((y) => {
                  const isSelected = year === y && month === undefined;
                  return (
                    <Button
                      variant="custom"
                      key={y}
                      type="button"
                      onClick={() => handleSelectYearOnly(y)}
                      className={`py-2 px-3 rounded-md border text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                        isSelected
                          ? 'bg-[#fff5f2] border-primary-container text-primary-container shadow-2xs'
                          : 'bg-surface-container-low hover:bg-surface-container border-surface-container-highest text-on-surface'
                      }`}
                    >
                      <span>{y}</span>
                      {isSelected ? (
                        <Check
                          size={14}
                          weight="bold"
                          className="text-primary-container"
                        />
                      ) : (
                        <span className="text-[10px] font-normal text-outline">
                          {t('activities:filters.fullYearShort', 'Full Year')}
                        </span>
                      )}
                    </Button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Footer / Reset */}
          <div className="flex items-center justify-between pt-2 border-t border-surface-container text-[11px]">
            <Button
              variant="custom"
              type="button"
              onClick={handleClear}
              className="text-outline hover:text-primary-container font-semibold transition-colors cursor-pointer"
            >
              {t('common:resetToAll', 'Reset to All')}
            </Button>
            <span className="text-outline text-[10px]">
              {isFiltered
                ? t('common:filterActive', 'Filter active')
                : t('common:showingAllTime', 'Showing all time')}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
