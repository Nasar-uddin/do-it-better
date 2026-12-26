import { create } from 'zustand';
import {
  getThemeDefinition,
  isThemeMode,
  type ThemeMode,
} from '../lib/themes.ts';

export type { ThemeMode };

export type SidebarFilter = 'all' | 'in_review' | 'assigned';

const THEME_STORAGE_KEY = 'noteboard.theme';

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') {
    return 'light';
  }
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isThemeMode(stored)) {
      return stored;
    }
  } catch {
    // Ignore storage access errors (e.g. restricted browser contexts).
  }
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  return 'light';
}

export function persistTheme(theme: ThemeMode): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage access errors.
  }
}

export interface UiState {
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  activeWorkspaceId: string | null;
  activeBoardId: string | null;
  activeFilter: SidebarFilter;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setActiveWorkspaceId: (workspaceId: string | null) => void;
  setActiveBoardId: (boardId: string | null) => void;
  setActiveFilter: (filter: SidebarFilter) => void;
}

export const useUiStore = create<UiState>((set) => ({
  theme: readInitialTheme(),
  sidebarCollapsed: false,
  activeWorkspaceId: null,
  activeBoardId: null,
  activeFilter: 'all',
  setTheme: (theme) => set({ theme }),
  toggleTheme: () =>
    set((state) => ({
      theme:
        getThemeDefinition(state.theme).colorScheme === 'dark'
          ? 'light'
          : 'dark',
    })),
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  toggleSidebar: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setActiveWorkspaceId: (activeWorkspaceId) =>
    set({ activeWorkspaceId, activeBoardId: null }),
  setActiveBoardId: (activeBoardId) => set({ activeBoardId }),
  setActiveFilter: (activeFilter) => set({ activeFilter }),
}));
