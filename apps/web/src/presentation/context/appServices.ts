import { createContext, useContext } from 'react';
import type { NoteboardService } from '../../application/index.ts';

export interface AppServices {
  noteboard: NoteboardService;
}

export const AppServicesContext = createContext<AppServices | null>(null);

export function useNoteboardService(): NoteboardService {
  const ctx = useContext(AppServicesContext);
  if (!ctx) {
    throw new Error('useNoteboardService must be used inside <AppServicesProvider>.');
  }
  return ctx.noteboard;
}
