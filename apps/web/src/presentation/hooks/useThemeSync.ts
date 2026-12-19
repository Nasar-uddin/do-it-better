import { useEffect } from 'react';
import { persistTheme, useUiStore } from '../stores/uiStore.ts';

export function useThemeSync(): void {
  const theme = useUiStore((state) => state.theme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    persistTheme(theme);
  }, [theme]);
}
