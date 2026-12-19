import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useMemo, useState, type ReactNode } from 'react';
import { NoteboardService } from '../../application/index.ts';
import {
  IndexedDbAdapter,
  createSeedDataset,
} from '../../infrastructure/index.ts';
import { AppServicesContext, type AppServices } from './appServices.ts';

export interface AppServicesProviderProps {
  children: ReactNode;
  service?: NoteboardService;
  queryClient?: QueryClient;
}

/**
 * Composition root for the React app.
 * Defaults to IndexedDbAdapter for zero-config local persistence with cross-tab sync.
 * Swap with GoogleDriveAdapter, FirebaseAdapter, or another StorageAdapter as needed.
 */
export function AppServicesProvider({
  children,
  service,
  queryClient: externalQueryClient,
}: AppServicesProviderProps) {
  const [defaultQueryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  const value = useMemo<AppServices>(() => {
    if (service) {
      return { noteboard: service };
    }
    const storage = new IndexedDbAdapter({ seed: createSeedDataset() });
    return { noteboard: new NoteboardService(storage) };
  }, [service]);

  return (
    <QueryClientProvider client={externalQueryClient ?? defaultQueryClient}>
      <AppServicesContext.Provider value={value}>
        {children}
      </AppServicesContext.Provider>
    </QueryClientProvider>
  );
}
