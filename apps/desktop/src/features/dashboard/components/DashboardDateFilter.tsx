import { useTranslation } from '@jrs/client-core';
import {
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Check,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../../components/Button';

export type DashboardPeriod = 'month' | 'quarter' | 'year';

export interface DashboardDateSelection {
  period: DashboardPeriod;
  year: number;
  month: number;
}

interface DashboardDateFilterProps {
  value: DashboardDateSelection;
  onChange: (value: DashboardDateSelection) => void;
}

const PERIODS: DashboardPeriod[] = ['month', 'quarter', 'year'];

export const DashboardDateFilter: React.FC<DashboardDateFilterProps> = ({
  value,
  onChange,
}) => {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('fr') ? 'fr-FR' : 'en-US';
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => setDraft(value), [value]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const months = useMemo(
    () =>
      Array.from({ length: 12 }, (_, index) => ({
        value: index + 1,
        short: new Intl.DateTimeFormat(locale, { month: 'short' }).format(
          new Date(Date.UTC(2024, index, 1)),
        ),
        long: new Intl.DateTimeFormat(locale, { month: 'long' }).format(
          new Date(Date.UTC(2024, index, 1)),
        ),
      })),
    [locale],
  );

  const label = useMemo(() => {
    if (value.period === 'year') return String(value.year);
    if (value.period === 'quarter') {
      const quarter = Math.floor((value.month - 1) / 3) + 1;
      return t('dashboard:dateFilter.quarterLabel', {
        quarter,
        year: value.year,
        defaultValue: 'Q{{quarter}} {{year}}',
      });
    }
    const month = months[value.month - 1]?.long ?? '';
    return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${value.year}`;
  }, [months, t, value]);

  const selectCurrentPeriod = () => {
    const now = new Date();
    setDraft((current) => ({
      ...current,
      year: now.getFullYear(),
      month: now.getMonth() + 1,
    }));
  };

  return (
    <div ref={rootRef} className="relative">
      <Button
        variant="custom"
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        className="flex h-10 min-w-52 cursor-pointer items-center justify-between gap-3 rounded-sm border border-surface-container-highest bg-white px-3.5 text-left shadow-xs transition hover:border-peach-border hover:shadow-sm"
      >
        <span className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-on-primary-container text-primary-container">
            <CalendarBlank size={16} weight="bold" />
          </span>
          <span>
            <span className="block text-[9px] font-extrabold uppercase tracking-[0.14em] text-outline">
              {t('dashboard:dateFilter.label', 'Reporting period')}
            </span>
            <span className="block text-xs font-bold capitalize text-on-surface">
              {label}
            </span>
          </span>
        </span>
        <CaretRight
          size={14}
          weight="bold"
          className={`text-outline transition-transform ${isOpen ? 'rotate-90' : ''}`}
        />
      </Button>

      {isOpen && (
        <div className="absolute right-0 top-12 z-40 w-[340px] rounded-sm border border-surface-container-highest bg-white p-4 shadow-[0_18px_45px_rgba(62,42,34,0.16)]">
          <div className="grid grid-cols-3 gap-1 rounded-sm bg-surface-container-low p-1">
            {PERIODS.map((period) => (
              <Button
                key={period}
                variant="custom"
                type="button"
                onClick={() => setDraft((current) => ({ ...current, period }))}
                className={`cursor-pointer rounded-sm px-2 py-1.5 text-[11px] font-bold transition ${
                  draft.period === period
                    ? 'bg-white text-primary-container shadow-xs'
                    : 'text-outline hover:text-on-surface'
                }`}
              >
                {t(`dashboard:dateFilter.${period}`, period)}
              </Button>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between">
            <Button
              variant="custom"
              type="button"
              onClick={() =>
                setDraft((current) => ({ ...current, year: current.year - 1 }))
              }
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-surface-container-highest text-outline hover:text-on-surface"
              aria-label={t(
                'dashboard:dateFilter.previousYear',
                'Previous year',
              )}
            >
              <CaretLeft size={15} weight="bold" />
            </Button>
            <span className="font-mono text-sm font-black text-on-surface">
              {draft.year}
            </span>
            <Button
              variant="custom"
              type="button"
              onClick={() =>
                setDraft((current) => ({ ...current, year: current.year + 1 }))
              }
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-surface-container-highest text-outline hover:text-on-surface"
              aria-label={t('dashboard:dateFilter.nextYear', 'Next year')}
            >
              <CaretRight size={15} weight="bold" />
            </Button>
          </div>

          {draft.period !== 'year' && (
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {months.map((month) => {
                const isSelected = month.value === draft.month;
                const isQuarterMonth =
                  draft.period === 'quarter' &&
                  Math.floor((month.value - 1) / 3) ===
                    Math.floor((draft.month - 1) / 3);
                return (
                  <Button
                    key={month.value}
                    variant="custom"
                    type="button"
                    onClick={() =>
                      setDraft((current) => ({
                        ...current,
                        month: month.value,
                      }))
                    }
                    className={`cursor-pointer rounded-sm border px-2 py-2 text-[11px] font-bold capitalize transition ${
                      isSelected
                        ? 'border-primary-container bg-primary-container text-white'
                        : isQuarterMonth
                          ? 'border-peach-border bg-peach-container text-on-peach-container'
                          : 'border-transparent text-outline hover:border-surface-container-highest hover:bg-surface-container-low'
                    }`}
                  >
                    {month.short.replace('.', '')}
                  </Button>
                );
              })}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-surface-container pt-3">
            <Button
              variant="custom"
              type="button"
              onClick={selectCurrentPeriod}
              className="cursor-pointer text-[11px] font-bold text-primary-container hover:underline"
            >
              {t('dashboard:dateFilter.current', 'Current period')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="button"
              onClick={() => {
                onChange(draft);
                setIsOpen(false);
              }}
            >
              <Check size={14} weight="bold" />
              {t('dashboard:dateFilter.apply', 'Apply')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
