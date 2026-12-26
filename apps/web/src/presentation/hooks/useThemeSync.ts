import { useEffect } from 'react';
import { getThemeDefinition } from '../lib/themes.ts';
import { persistTheme, useUiStore } from '../stores/uiStore.ts';

export function useThemeSync(): void {
  const theme = useUiStore((state) => state.theme);

  useEffect(() => {
    const root = document.documentElement;
    const definition = getThemeDefinition(theme);
    root.dataset.theme = definition.id;
    root.classList.toggle('dark', definition.colorScheme === 'dark');
    root.style.colorScheme = definition.colorScheme;
    persistTheme(definition.id);
  }, [theme]);
}
