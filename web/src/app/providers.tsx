import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@/api/errors';
import { AuthProvider } from '@/auth/AuthContext';
import { ActiveAnalysisProvider } from '@/hooks/useActiveAnalysis';

/** Retry only transient failures (network/5xx), never 4xx answers like 401/404/422. */
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && !['network', 'server'].includes(error.kind)) return false;
  return failureCount < 2;
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry, staleTime: 30_000, refetchOnWindowFocus: false },
    },
  });
}

/** Global providers: server-state cache → auth session → active analysis selection. */
export function AppProviders({ children, queryClient }: { children: ReactNode; queryClient?: QueryClient }) {
  const [client] = useState(() => queryClient ?? createQueryClient());
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <ActiveAnalysisProvider>{children}</ActiveAnalysisProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
