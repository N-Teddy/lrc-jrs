import { useTranslation } from '@jrs/client-core';
import { CaretDown, Check } from '@phosphor-icons/react';
import type React from 'react';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useDismiss } from '../hooks/use-dismiss';
import { Button } from './Button';

export interface SelectOption<T = string> {
  value: T;
  label: string;
  selectedLabel?: string;
  description?: string;
  badge?: React.ReactNode;
  icon?: React.ElementType;
  disabled?: boolean;
  level?: number; // Tree indentation level (0 = root, 1 = subfolder, 2 = child, etc.)
}

export interface CustomSelectProps<T = string> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  variant?: 'toolbar' | 'form';
  size?: 'sm' | 'md' | 'lg';
  menuPlacement?: 'bottom' | 'top';
  menuClassName?: string;
  id?: string;
  ariaLabel?: string;
  disablePortal?: boolean;
  /** Keep menus inside a modal's accessible dialog subtree when provided. */
  portalContainer?: Element | null;
  /** Show a text field above the options that filters them by label. */
  searchable?: boolean;
  searchPlaceholder?: string;
}

/** Lowercase and without accents, so "edea" finds "Edéa". */
const simplify = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');

export function CustomSelect<T extends string = string>({
  value,
  onChange,
  options: allOptions,
  placeholder,
  disabled = false,
  className = '',
  menuPlacement = 'bottom',
  menuClassName = '',
  variant = 'toolbar',
  size = 'md',
  id,
  ariaLabel,
  disablePortal = false,
  portalContainer,
  searchable = false,
  searchPlaceholder,
}: CustomSelectProps<T>) {
  const { t } = useTranslation('common');
  const generatedId = useId();
  const selectId = id || generatedId;
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const simplifiedQuery = simplify(query.trim());
  // The menu only lists what matches the search.
  const options = useMemo(
    () =>
      simplifiedQuery
        ? allOptions.filter((option) =>
            simplify(option.label).includes(simplifiedQuery),
          )
        : allOptions,
    [allOptions, simplifiedQuery],
  );

  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    placement: 'bottom' | 'top';
  } | null>(null);

  const selectedOption = allOptions.find((opt) => opt.value === value);
  const focusOption = useCallback(
    (startIndex: number, direction: 1 | -1 = 1) => {
      if (!options.length) return;
      for (let offset = 0; offset < options.length; offset += 1) {
        const index =
          (startIndex + direction * offset + options.length) % options.length;
        if (!options[index].disabled) {
          popoverRef.current
            ?.querySelectorAll<HTMLButtonElement>('[role="option"]')
            .item(index)
            ?.focus();
          return;
        }
      }
    },
    [options],
  );

  const updatePosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const popoverEstimatedHeight = 240;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    let effectivePlacement = menuPlacement;
    if (
      menuPlacement === 'bottom' &&
      spaceBelow < popoverEstimatedHeight &&
      spaceAbove > spaceBelow
    ) {
      effectivePlacement = 'top';
    }

    const width = Math.max(rect.width, 210);
    // Keep popover inside horizontal window boundaries
    let left = rect.left;
    if (left + width > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - width - 8);
    }

    if (effectivePlacement === 'top') {
      setCoords({
        bottom: window.innerHeight - rect.top + 4,
        left,
        width,
        placement: 'top',
      });
    } else {
      setCoords({
        top: rect.bottom + 4,
        left,
        width,
        placement: 'bottom',
      });
    }
  }, [menuPlacement]);

  useEffect(() => {
    if (!isOpen) {
      setCoords(null);
      setQuery('');
      return;
    }

    updatePosition();

    function handleScrollOrResize() {
      updatePosition();
    }

    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, updatePosition]);

  useDismiss(
    [containerRef, popoverRef],
    (event) => {
      setIsOpen(false);
      if (event.type === 'keydown') {
        containerRef.current?.querySelector('button')?.focus();
      }
    },
    isOpen,
  );

  useEffect(() => {
    // A searchable menu keeps the focus in its search field.
    if (!isOpen || searchable) return;
    const selectedIndex = options.findIndex((option) => option.value === value);
    focusOption(Math.max(selectedIndex, 0));
  }, [focusOption, isOpen, options, value, searchable]);

  // Stable, so the field is focused once when the menu opens.
  const focusSearchField = useCallback((input: HTMLInputElement | null) => {
    searchRef.current = input;
    input?.focus();
  }, []);

  const handleSelect = (option: SelectOption<T>) => {
    if (option.disabled) return;
    onChange(option.value);
    setIsOpen(false);
  };

  const handleOptionKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const isInSearchField = event.target === searchRef.current;
    if (isInSearchField && event.key === 'Enter') {
      // Enter picks the first match instead of submitting the form.
      event.preventDefault();
      const firstMatch = options.find((option) => !option.disabled);
      if (firstMatch) handleSelect(firstMatch);
      return;
    }
    const currentIndex = Array.from(
      popoverRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="option"]',
      ) ?? [],
    ).indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const isDown = event.key === 'ArrowDown';
      focusOption(
        currentIndex === -1 && !isDown
          ? options.length - 1
          : currentIndex + (isDown ? 1 : -1),
        isDown ? 1 : -1,
      );
    } else if (isInSearchField) {
      // Home and End move the caret in the search field.
      return;
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      focusOption(
        event.key === 'Home' ? 0 : options.length - 1,
        event.key === 'Home' ? 1 : -1,
      );
    }
  };

  // Variant styling
  const variantStyles =
    variant === 'form'
      ? 'bg-surface-container-low focus-within:bg-white border-surface-container-highest hover:border-outline-variant focus-within:border-primary-container focus-within:ring-2 focus-within:ring-primary-container/20'
      : 'bg-surface-container-low hover:bg-surface-container border-surface-container-highest hover:border-outline-variant';

  const sizeStyles = {
    sm: 'h-8 px-2.5 text-xs rounded-sm',
    md: 'h-10 px-3.5 text-xs rounded-sm',
    lg: 'h-11 px-4 text-sm rounded-sm',
  }[size];

  const renderDropdownContent = () => (
    <div
      ref={popoverRef}
      role="listbox"
      aria-label={ariaLabel || placeholder}
      tabIndex={-1}
      onKeyDown={handleOptionKeyDown}
      style={
        !disablePortal && coords
          ? {
              position: 'fixed',
              left: `${coords.left}px`,
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom:
                coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              width: `${coords.width}px`,
              zIndex: 9999,
            }
          : undefined
      }
      className={`${
        disablePortal
          ? `absolute z-50 ${
              menuPlacement === 'top'
                ? 'bottom-[calc(100%+4px)]'
                : 'top-[calc(100%+4px)]'
            } min-w-[210px] w-full`
          : ''
      } max-h-64 overflow-y-auto bg-white rounded-sm border border-surface-container-highest shadow-2xl p-1 animate-in fade-in zoom-in-95 duration-100 focus:outline-none ${menuClassName}`}
    >
      {searchable && (
        <div className="sticky -top-1 -mx-1 -mt-1 mb-1 p-1.5 bg-white border-b border-surface-container">
          <input
            ref={focusSearchField}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchPlaceholder ?? t('common:search')}
            aria-label={searchPlaceholder ?? t('common:search')}
            maxLength={100}
            className="w-full h-8 px-2.5 rounded-sm border border-surface-container-highest bg-surface-container-low text-xs text-on-surface placeholder:text-outline focus:outline-none focus:bg-white focus:border-primary-container"
          />
        </div>
      )}
      {searchable && options.length === 0 && (
        <p className="px-2.5 py-3 text-xs text-outline text-center">
          {t('common:noOptionMatch')}
        </p>
      )}
      {options.map((option) => {
        const isSelected = option.value === value;
        const level = option.level || 0;
        return (
          <Button
            variant="custom"
            key={option.value}
            role="option"
            aria-selected={isSelected}
            disabled={option.disabled}
            onClick={() => handleSelect(option)}
            style={{
              paddingLeft: level > 0 ? `${level * 16 + 10}px` : undefined,
            }}
            className={`w-full text-left flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-sm text-xs font-semibold cursor-pointer transition-all ${
              option.disabled
                ? 'opacity-40 cursor-not-allowed text-outline'
                : isSelected
                  ? 'bg-on-primary-container text-primary-container font-bold'
                  : 'text-on-surface hover:bg-surface-container-low hover:text-primary-container'
            }`}
          >
            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                {/* Visual tree branch connector for nested levels */}
                {level > 0 && (
                  <span className="inline-flex items-center justify-center shrink-0 w-3 h-3 text-[#b09e97] -ml-0.5 mr-0.5">
                    <span className="w-2.5 h-2.5 border-b-2 border-l-2 border-[#cfbeba] rounded-bl-xs" />
                  </span>
                )}

                {option.icon && (
                  <option.icon
                    size={15}
                    weight={isSelected ? 'fill' : 'regular'}
                    className={`shrink-0 ${
                      isSelected ? 'text-primary-container' : 'text-outline'
                    }`}
                  />
                )}
                <span className="truncate">{option.label}</span>
                {option.badge && (
                  <span className="shrink-0">{option.badge}</span>
                )}
              </div>
              {option.description && level === 0 && (
                <span className="text-[10px] font-normal text-outline mt-0.5 truncate">
                  {option.description}
                </span>
              )}
            </div>
            {isSelected && (
              <Check
                size={14}
                weight="bold"
                className="text-primary-container shrink-0"
              />
            )}
          </Button>
        );
      })}
    </div>
  );

  return (
    <div
      ref={containerRef}
      className={`relative inline-block text-left select-none ${className}`}
    >
      {/* Trigger Button */}
      <Button
        variant="custom"
        id={selectId}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel || selectedOption?.label || placeholder}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!isOpen) setIsOpen(true);
            else focusOption(0, event.key === 'ArrowDown' ? 1 : -1);
          }
        }}
        className={`w-full flex items-center justify-between gap-2.5 border font-semibold text-on-surface transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs ${variantStyles} ${sizeStyles} ${
          isOpen
            ? 'ring-2 ring-primary-container/20 border-primary-container'
            : ''
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          {selectedOption?.icon && (
            <selectedOption.icon size={16} className="text-outline shrink-0" />
          )}
          <span className="truncate">
            {selectedOption
              ? selectedOption.selectedLabel || selectedOption.label
              : (placeholder ?? t('common:selectOption'))}
          </span>
          {selectedOption?.badge && (
            <span className="shrink-0">{selectedOption.badge}</span>
          )}
        </div>
        <CaretDown
          size={14}
          weight="bold"
          className={`text-outline shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-primary-container' : ''
          }`}
        />
      </Button>

      {/* Dropdown Popover */}
      {isOpen &&
        (!disablePortal && typeof document !== 'undefined'
          ? coords &&
            createPortal(
              renderDropdownContent(),
              portalContainer ?? document.body,
            )
          : renderDropdownContent())}
    </div>
  );
}
