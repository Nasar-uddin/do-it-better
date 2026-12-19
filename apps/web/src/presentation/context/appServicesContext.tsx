import { useMemo, type ReactNode } from 'react';
import { NoteboardService } from '../../application/index.ts';
import {
  InMemoryStorageAdapter,
  createSeedDataset,
} from '../../infrastructure/index.ts';
import { AppServicesContext, type AppServices } from './appServices.ts';

export interface AppServicesProviderProps {
  children: ReactNode;
  service?: NoteboardService;
}

/**
 * Composition root for the React app.
 * Replace InMemoryStorageAdapter here with IndexedDbAdapter, GoogleDriveAdapter,
 * or FirebaseAdapter as each backend is implemented.
 */
export function AppServicesProvider({
  children,
  service,
}: AppServicesProviderProps) {
  const value = useMemo<AppServices>(() => {
    if (service) {
      return { noteboard: service };
    }
    const storage = new InMemoryStorageAdapter(createSeedDataset());
    return { noteboard: new NoteboardService(storage) };
  }, [service]);

  return (
    <AppServicesContext.Provider value={value}>
      {children}
    </AppServicesContext.Provider>
  );
}
