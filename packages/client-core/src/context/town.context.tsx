import {
  canSeeApplicants,
  DEFAULT_TOWNS,
  evaluateTownPermissions,
  type ITown,
} from '@jrs/shared';
import { useQueryClient } from '@tanstack/react-query';
import type React from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { IStorageAdapter } from '../storage/storage.interface';
import { useAuth } from './auth.context';
import { useHttp } from './http.context';

export interface TownContextValue {
  activeTownId: string | null;
  activeTown: ITown | null;
  availableTowns: ITown[];
  accessibleTowns: ITown[];
  isLoadingTowns: boolean;
  canRead: boolean;
  canWrite: boolean;
  isReadOnly: boolean;
  canSeeApplicants: boolean;
  isViewingHomeTown: boolean;
  setActiveTownId: (townId: string) => Promise<void>;
  refreshTowns: () => Promise<void>;
}

const TownContext = createContext<TownContextValue | null>(null);

export interface TownProviderProps {
  children: React.ReactNode;
  storage: IStorageAdapter;
}

const STORAGE_ACTIVE_TOWN_KEY = 'jrs_active_town_id';

const FALLBACK_TOWNS: ITown[] = DEFAULT_TOWNS.map((dt) => ({
  id: dt.code.toLowerCase(),
  name: dt.name,
  code: dt.code,
  activePcCount: 1,
}));

export function TownProvider({ children, storage }: TownProviderProps) {
  const { user, isAuthenticated } = useAuth();
  const http = useHttp();
  const queryClient = useQueryClient();

  const [activeTownId, setActiveTownIdState] = useState<string | null>(null);
  const [availableTowns, setAvailableTowns] = useState<ITown[]>(FALLBACK_TOWNS);
  const [isLoadingTowns, setIsLoadingTowns] = useState<boolean>(true);

  // Fetch list of towns
  const refreshTowns = useCallback(async () => {
    try {
      setIsLoadingTowns(true);
      const towns = await http.get<ITown[]>('/towns');
      if (Array.isArray(towns) && towns.length > 0) {
        setAvailableTowns(towns);
        await storage.setItem('jrs_cached_towns', JSON.stringify(towns));
      }
    } catch {
      // keep fallback towns
    } finally {
      setIsLoadingTowns(false);
    }
  }, [http, storage]);

  // Initial load of towns and active town ID
  useEffect(() => {
    let isMounted = true;

    async function initTown() {
      try {
        if (!isAuthenticated || !user) {
          if (isMounted) {
            setActiveTownIdState(null);
            http.setActiveTownId(null);
            setIsLoadingTowns(false);
          }
          return;
        }

        setIsLoadingTowns(true);

        const savedTownId = await storage.getItem(STORAGE_ACTIVE_TOWN_KEY);

        // Fetch towns from backend, or fallback to cached towns if offline
        const fetchedTowns = await http
          .get<ITown[]>('/towns')
          .catch(() => [] as ITown[]);
        let currentTowns: ITown[] = [];

        if (isMounted) {
          if (Array.isArray(fetchedTowns) && fetchedTowns.length > 0) {
            currentTowns = fetchedTowns;
            setAvailableTowns(fetchedTowns);
            await storage.setItem(
              'jrs_cached_towns',
              JSON.stringify(fetchedTowns),
            );
          } else {
            // Offline fallback: restore cached towns from persistent storage
            const cachedTownsJson = await storage.getItem('jrs_cached_towns');
            if (cachedTownsJson) {
              try {
                const parsed = JSON.parse(cachedTownsJson);
                if (Array.isArray(parsed) && parsed.length > 0) {
                  currentTowns = parsed;
                  setAvailableTowns(parsed);
                }
              } catch {
                // Keep fallback towns
              }
            }
          }
        }

        // Restore the saved town only when the current user can read it.
        const savedMatch = currentTowns.find(
          (t) =>
            t.id === savedTownId ||
            (savedTownId &&
              t.code?.toUpperCase() === savedTownId.toUpperCase()),
        );
        const homeMatch = currentTowns.find(
          (t) =>
            t.id === user.homeTownId ||
            (user.homeTownId &&
              t.code?.toUpperCase() === user.homeTownId.toUpperCase()),
        );

        const readableTowns = currentTowns.filter(
          (town) => evaluateTownPermissions(user, town.id).canRead,
        );
        const resolvedTownId = [savedMatch, homeMatch, ...readableTowns].find(
          (town) => town && evaluateTownPermissions(user, town.id).canRead,
        )?.id;

        if (isMounted && resolvedTownId) {
          setActiveTownIdState(resolvedTownId);
          http.setActiveTownId(resolvedTownId);
          await storage.setItem(STORAGE_ACTIVE_TOWN_KEY, resolvedTownId);
        } else if (isMounted) {
          setActiveTownIdState(null);
          http.setActiveTownId(null);
        }
      } catch {
        // Ignore initialization errors
      } finally {
        if (isMounted) {
          setIsLoadingTowns(false);
        }
      }
    }

    initTown();

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, user, http, storage]);

  // Handle town switch
  const setActiveTownId = useCallback(
    async (newTownId: string) => {
      const match = availableTowns.find(
        (t) =>
          t.id === newTownId ||
          t.code?.toUpperCase() === newTownId.toUpperCase(),
      );
      if (!match || !user || !evaluateTownPermissions(user, match.id).canRead)
        return;
      const canonicalId = match.id;
      http.setActiveTownId(canonicalId);
      setActiveTownIdState(canonicalId);
      // Forget the previous town's data, then load again what is on screen.
      // Cancelling and removing the queries instead left a page opened at the
      // same moment (from a notification) waiting forever on a cancelled load.
      void queryClient.resetQueries();
      await storage.setItem(STORAGE_ACTIVE_TOWN_KEY, canonicalId);
    },
    [http, storage, queryClient, availableTowns, user],
  );

  const activeTown = useMemo(() => {
    if (!activeTownId) return null;
    return (
      availableTowns.find(
        (t) =>
          t.id === activeTownId ||
          t.code?.toUpperCase() === activeTownId.toUpperCase(),
      ) || null
    );
  }, [activeTownId, availableTowns]);

  const accessibleTowns = useMemo(
    () =>
      availableTowns.filter(
        (town) => user && evaluateTownPermissions(user, town.id).canRead,
      ),
    [availableTowns, user],
  );

  const permissions = useMemo(() => {
    if (!user || !activeTownId) {
      return { canRead: false, canWrite: false, isReadOnly: true };
    }
    return evaluateTownPermissions(user, activeTownId);
  }, [user, activeTownId]);

  const seesApplicants = Boolean(
    user && activeTownId && canSeeApplicants(user, activeTownId),
  );

  const isViewingHomeTown = useMemo(() => {
    if (!user?.homeTownId || !activeTownId) return false;
    return String(user.homeTownId) === String(activeTownId);
  }, [user?.homeTownId, activeTownId]);

  const value: TownContextValue = {
    activeTownId,
    activeTown,
    availableTowns,
    accessibleTowns,
    isLoadingTowns,
    canRead: permissions.canRead,
    canWrite: permissions.canWrite,
    isReadOnly: permissions.isReadOnly,
    canSeeApplicants: seesApplicants,
    isViewingHomeTown,
    setActiveTownId,
    refreshTowns,
  };

  return <TownContext.Provider value={value}>{children}</TownContext.Provider>;
}

export function useTownContext(): TownContextValue {
  const context = useContext(TownContext);
  if (!context) {
    throw new Error('useTownContext must be used within a TownProvider');
  }
  return context;
}
