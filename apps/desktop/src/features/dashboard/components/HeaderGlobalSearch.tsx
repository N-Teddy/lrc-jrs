import {
  useAuth,
  useGlobalSearchQuery,
  useTownContext,
  useTranslation,
} from '@jrs/client-core';
import type {
  GlobalSearchResultType,
  IGlobalSearchResult,
  NotificationResource,
} from '@jrs/shared';
import {
  ArrowsLeftRight,
  CalendarBlank,
  ChartBar,
  ClockCounterClockwise,
  FileText,
  MagnifyingGlass,
  SpinnerGap,
  UserCheck,
  Users,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';
import type { DashboardTabId } from '../hooks/use-dashboard-layout';

interface HeaderGlobalSearchProps {
  onNavigateToResource?: (resource: NotificationResource) => void;
  onNavigateToSection?: (tab: DashboardTabId) => void;
}

interface PageShortcut {
  id: DashboardTabId;
  label: string;
  keywords: string;
  icon: React.ElementType;
}

const resultIcons: Record<GlobalSearchResultType, React.ElementType> = {
  MEMBER: Users,
  ACTIVITY: CalendarBlank,
  INTAKE: UserCheck,
  ATTENDANCE: ClockCounterClockwise,
  REPORT: FileText,
  TOWN_TRANSFER: ArrowsLeftRight,
};

const resourceTypes: Record<
  GlobalSearchResultType,
  NotificationResource['entityType']
> = {
  MEMBER: 'MEMBER',
  ACTIVITY: 'ACTIVITY',
  INTAKE: 'INTAKE',
  ATTENDANCE: 'ATTENDANCE',
  REPORT: 'REPORT',
  TOWN_TRANSFER: 'TOWN_TRANSFER',
};

export const HeaderGlobalSearch: React.FC<HeaderGlobalSearchProps> = ({
  onNavigateToResource,
  onNavigateToSection,
}) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { activeTown } = useTownContext();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const handleGlobalKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
    };
    const handleOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('keydown', handleGlobalKey);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      document.removeEventListener('keydown', handleGlobalKey);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, []);

  const search = useGlobalSearchQuery(
    { q: debouncedQuery, townId: activeTown?.id ?? '', limit: 8 },
    { enabled: isOpen },
  );
  const isWaiting = query.trim().length >= 2 && debouncedQuery !== query.trim();

  const pageShortcuts = useMemo<PageShortcut[]>(() => {
    const shortcuts: PageShortcut[] = [
      {
        id: 'members',
        label: t('navigation:members'),
        keywords: 'members directory people users',
        icon: Users,
      },
      {
        id: 'activities',
        label: t('navigation:activities'),
        keywords: 'activities calendar gatherings attendance',
        icon: CalendarBlank,
      },
    ];
    if (user?.role === 'AP' || user?.role === 'PC') {
      shortcuts.push(
        {
          id: 'reports',
          label: t('navigation:reports'),
          keywords: 'reports files drive analytics',
          icon: ChartBar,
        },
        {
          id: 'transfers',
          label: t('navigation:transfers'),
          keywords: 'transfers relocation history',
          icon: ArrowsLeftRight,
        },
      );
    }
    const normalized = query.trim().toLowerCase();
    return normalized
      ? shortcuts.filter((item) =>
          `${item.label} ${item.keywords}`.toLowerCase().includes(normalized),
        )
      : shortcuts;
  }, [query, t, user?.role]);

  const backendResults = useMemo(
    () =>
      isWaiting || search.isLoading || search.isError
        ? []
        : (search.data?.groups.flatMap((group) => group.results) ?? []),
    [isWaiting, search.data, search.isError, search.isLoading],
  );
  const options = useMemo(
    () => [
      ...pageShortcuts.map((item) => ({ kind: 'page' as const, item })),
      ...backendResults.map((item) => ({ kind: 'result' as const, item })),
    ],
    [pageShortcuts, backendResults],
  );

  const closeAndClear = () => {
    setQuery('');
    setDebouncedQuery('');
    setIsOpen(false);
  };

  const openResult = (result: IGlobalSearchResult) => {
    onNavigateToResource?.({
      entityType: resourceTypes[result.type],
      entityId: result.entityId,
      townId: result.townId,
      subTab: result.subTab,
      metadata: { ...result.metadata, searchTerm: result.title },
    });
    closeAndClear();
  };

  const activateOption = (index: number) => {
    const option = options[index];
    if (!option) return;
    if (option.kind === 'page') onNavigateToSection?.(option.item.id);
    else openResult(option.item);
    if (option.kind === 'page') closeAndClear();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.blur();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) => {
        if (options.length === 0) return 0;
        return event.key === 'ArrowDown'
          ? (current + 1) % options.length
          : (current - 1 + options.length) % options.length;
      });
    } else if (event.key === 'Enter' && isOpen) {
      event.preventDefault();
      activateOption(activeIndex);
    }
  };

  let optionIndex = pageShortcuts.length;
  return (
    <div ref={rootRef} className="relative flex items-center w-full max-w-lg">
      <MagnifyingGlass
        size={18}
        className="absolute left-3.5 z-10 text-outline"
        weight="bold"
      />
      <Input
        ref={inputRef}
        variant="default"
        size="md"
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveIndex(0);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder={t('dashboard:searchPlaceholder')}
        aria-label={t('dashboard:searchPlaceholder')}
        aria-expanded={isOpen}
        aria-controls="header-global-search-results"
        className="pl-10 pr-20 rounded-sm"
      />
      {query ? (
        <Button
          variant="custom"
          type="button"
          onClick={closeAndClear}
          className="absolute right-3 p-1 rounded-sm text-outline hover:text-on-surface hover:bg-surface-container-low cursor-pointer"
          title={t('common:clearSearch')}
        >
          <X size={14} weight="bold" />
        </Button>
      ) : (
        <kbd className="absolute right-3 px-1.5 py-0.5 rounded-sm bg-white text-[10px] font-mono text-outline border border-surface-container-highest shadow-2xs pointer-events-none">
          Ctrl K
        </kbd>
      )}

      {isOpen && (
        <div
          id="header-global-search-results"
          role="listbox"
          className="absolute left-1/2 top-12 z-50 w-[min(1040px,calc(100vw-96px))] max-h-[calc(100vh-88px)] -translate-x-1/2 overflow-y-auto rounded-sm border border-surface-container-highest bg-white p-3 shadow-xl"
        >
          {pageShortcuts.length > 0 && (
            <SearchSectionLabel label={t('common:navigation', 'Navigation')} />
          )}
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {pageShortcuts.map((page, index) => {
              const Icon = page.icon;
              return (
                <SearchRow
                  key={page.id}
                  active={activeIndex === index}
                  icon={<Icon size={17} weight="duotone" />}
                  title={page.label}
                  subtitle={t('common:openPage', 'Open page')}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => {
                    onNavigateToSection?.(page.id);
                    closeAndClear();
                  }}
                />
              );
            })}
          </div>

          {query.trim().length === 1 && (
            <p className="px-3 py-4 text-center text-xs text-outline">
              {t(
                'dashboard:searchMinChars',
                'Type at least 2 characters to search records.',
              )}
            </p>
          )}
          {(search.isLoading || isWaiting) && query.trim().length >= 2 && (
            <div className="flex items-center justify-center gap-2 px-3 py-5 text-xs text-outline">
              <SpinnerGap size={16} className="animate-spin" />
              {t('common:searching', 'Searching...')}
            </div>
          )}
          {search.isError && !isWaiting && (
            <div className="px-3 py-4 text-center">
              <p className="text-xs text-error">
                {t('dashboard:searchError', 'Search could not be completed.')}
              </p>
              <Button
                variant="custom"
                type="button"
                onClick={() => void search.refetch()}
                className="mt-2 rounded-sm px-3 py-1.5 text-xs font-semibold text-primary-container hover:bg-peach-container cursor-pointer"
              >
                {t('common:retry', 'Retry')}
              </Button>
            </div>
          )}

          {!isWaiting && !search.isLoading && !search.isError && (
            <div className="mt-2 grid grid-cols-1 items-start gap-2 lg:grid-cols-2 xl:grid-cols-3">
              {search.data?.groups.map((group) => (
                <div
                  key={group.type}
                  className="rounded-sm border border-surface-container-highest bg-surface-container-low/35 p-1"
                >
                  <SearchSectionLabel
                    label={t(
                      `dashboard:searchGroups.${group.type}`,
                      group.type.replace('_', ' '),
                    )}
                    count={group.total}
                  />
                  {group.results.map((result) => {
                    const index = optionIndex++;
                    const Icon = resultIcons[result.type];
                    return (
                      <SearchRow
                        key={`${result.type}:${result.id}`}
                        active={activeIndex === index}
                        icon={<Icon size={17} weight="duotone" />}
                        title={result.title}
                        subtitle={result.subtitle}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => openResult(result)}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          )}

          {query.trim().length >= 2 &&
            !isWaiting &&
            !search.isLoading &&
            !search.isError &&
            options.length === 0 && (
              <div className="px-3 py-6 text-center">
                <MagnifyingGlass
                  size={22}
                  className="mx-auto mb-2 text-outline"
                />
                <p className="text-xs font-semibold text-on-surface">
                  {t('dashboard:noSearchResults', 'No matching records found')}
                </p>
                <p className="mt-1 text-[11px] text-outline">
                  {activeTown?.name}
                </p>
              </div>
            )}
        </div>
      )}
    </div>
  );
};

const SearchSectionLabel: React.FC<{ label: string; count?: number }> = ({
  label,
  count,
}) => (
  <div className="flex items-center justify-between px-2.5 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-outline">
    <span>{label}</span>
    {count !== undefined && <span>{count}</span>}
  </div>
);

const SearchRow: React.FC<{
  active: boolean;
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  onMouseEnter: () => void;
  onClick: () => void;
}> = ({ active, icon, title, subtitle, onMouseEnter, onClick }) => (
  <Button
    variant="custom"
    type="button"
    role="option"
    aria-selected={active}
    onMouseEnter={onMouseEnter}
    onClick={onClick}
    className={`flex w-full items-center gap-3 rounded-sm px-3 py-2 text-left cursor-pointer transition ${active ? 'bg-peach-container text-primary' : 'hover:bg-surface-container-low'}`}
  >
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-surface-container-highest bg-white text-primary-container">
      {icon}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-xs font-bold text-on-surface">
        {title}
      </span>
      {subtitle && (
        <span className="mt-0.5 block truncate text-[11px] text-outline">
          {subtitle}
        </span>
      )}
    </span>
  </Button>
);
