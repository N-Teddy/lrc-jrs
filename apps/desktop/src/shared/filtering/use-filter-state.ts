import { useCallback, useMemo, useState } from 'react';
import { type TableGridViewMode, ViewMode } from '../../constants/enums';
import { useDebouncedValue } from '../../hooks/use-debounced-value';

export interface UseFilterStateOptions<
  F extends Record<string, unknown>,
  M extends ViewMode = TableGridViewMode,
> {
  /** Initial values for the feature-owned filter record. */
  filters: F;
  /** Initial search text. Defaults to ''. */
  search?: string;
  /** Initial view mode. Defaults to ViewMode.Table. */
  viewMode?: M;
  /** Initial page. Defaults to 1. */
  page?: number;
}

export interface FilterState<
  F extends Record<string, unknown>,
  M extends ViewMode = TableGridViewMode,
> {
  search: string;
  /** The trimmed search, once typing stops. `undefined` when empty: send this. */
  searchQuery: string | undefined;
  filters: F;
  viewMode: M;
  page: number;
  setSearch: (value: string) => void;
  /** Update a single filter key; resets page to 1. */
  setFilter: <K extends keyof F>(key: K, value: F[K]) => void;
  /** Merge several filter keys at once; resets page to 1. */
  setFilters: (patch: Partial<F>) => void;
  /** Restore initial filters + empty search + page 1. View mode is preserved. */
  reset: () => void;
  /** True when `key` differs from its initial value. */
  isFilterActive: <K extends keyof F>(key: K) => boolean;
  setViewMode: (mode: M) => void;
  setPage: (page: number) => void;
}

/**
 * Centralized filter state for desktop screens.
 *
 * Codifies the pattern repeated across Members/Activities/Transfers/Access:
 * search + a feature-owned filter record + view mode + page, where every
 * filter/search/view-mode mutation resets pagination to page 1.
 *
 * Feature-specific predicates (query param mapping, client-side matching)
 * stay in the feature — this hook only owns state, resets, and page resets.
 */
export function useFilterState<
  F extends Record<string, unknown>,
  M extends ViewMode = TableGridViewMode,
>(options: UseFilterStateOptions<F, M>): FilterState<F, M> {
  const { filters: initialFilters, search: initialSearch = '' } = options;

  const [search, setSearchState] = useState(initialSearch);
  const [filters, setFiltersState] = useState<F>(initialFilters);
  const [viewMode, setViewModeState] = useState<M>(
    options.viewMode ?? (ViewMode.Table as M),
  );
  const [page, setPage] = useState(options.page ?? 1);

  const searchQuery = useDebouncedValue(search.trim()) || undefined;

  const setSearch = useCallback((value: string) => {
    setSearchState(value);
    setPage(1);
  }, []);

  const setFilter = useCallback(<K extends keyof F>(key: K, value: F[K]) => {
    setFiltersState((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }, []);

  const setFilters = useCallback((patch: Partial<F>) => {
    setFiltersState((prev) => ({ ...prev, ...patch }));
    setPage(1);
  }, []);

  const reset = useCallback(() => {
    setSearchState('');
    setFiltersState(initialFilters);
    setPage(1);
  }, [initialFilters]);

  const isFilterActive = useCallback(
    <K extends keyof F>(key: K) => filters[key] !== initialFilters[key],
    [filters, initialFilters],
  );

  const setViewMode = useCallback((mode: M) => {
    setViewModeState(mode);
    setPage(1);
  }, []);

  return useMemo(
    () => ({
      search,
      searchQuery,
      filters,
      viewMode,
      page,
      setSearch,
      setFilter,
      setFilters,
      reset,
      isFilterActive,
      setViewMode,
      setPage,
    }),
    [
      search,
      searchQuery,
      filters,
      viewMode,
      page,
      setSearch,
      setFilter,
      setFilters,
      reset,
      isFilterActive,
      setViewMode,
    ],
  );
}
