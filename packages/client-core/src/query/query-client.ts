import { QueryClient } from '@tanstack/react-query';

export { useQueryClient } from '@tanstack/react-query';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5, // 5 minutes cache freshness
        gcTime: 1000 * 60 * 60 * 24, // 24 hours garbage collection (persist in memory/offline)
        networkMode: 'offlineFirst', // Return cached data even when offline or disconnected
        retry: (failureCount, error: unknown) => {
          // A refused request (400-499: bad input, no access, not found...)
          // gets the same answer again. Only network and server errors retry.
          const status = (error as { statusCode?: number } | undefined)
            ?.statusCode;
          if (status !== undefined && status >= 400 && status < 500) {
            return false;
          }
          return failureCount < 2;
        },
        refetchOnWindowFocus: false,
      },
      mutations: {
        networkMode: 'offlineFirst',
        retry: false,
      },
    },
  });
}
