import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/api/problem'

/**
 * Server-state cache. Retries only failures that can fix themselves (network, 5xx);
 * a 4xx will fail the same way again, so retrying it just delays the error message.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false
        return failureCount < 2
      },
    },
    mutations: { retry: false },
  },
})
