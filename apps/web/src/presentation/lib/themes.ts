export type ThemeMode =
  | 'light'
  | 'ocean'
  | 'forest'
  | 'dark'
  | 'nord'
  | 'dracula';

export type ThemeColorScheme = 'light' | 'dark';

export interface ThemeDefinition {
  id: ThemeMode;
  label: string;
  colorScheme: ThemeColorScheme;
  swatches: readonly [string, string, string];
}

const DEFAULT_THEME: ThemeDefinition = {
  id: 'light',
  label: 'Warm Paper',
  colorScheme: 'light',
  swatches: ['#ede7dd', '#fefdf9', '#3b73b9'],
};

export const THEMES: readonly ThemeDefinition[] = [
  DEFAULT_THEME,
  {
    id: 'ocean',
    label: 'Ocean Breeze',
    colorScheme: 'light',
    swatches: ['#e4eef5', '#f9fcff', '#0284c7'],
  },
  {
    id: 'forest',
    label: 'Sage Forest',
    colorScheme: 'light',
    swatches: ['#e5ede7', '#fafcfa', '#2f7a57'],
  },
  {
    id: 'dark',
    label: 'One Dark',
    colorScheme: 'dark',
    swatches: ['#282c34', '#333842', '#61afef'],
  },
  {
    id: 'nord',
    label: 'Nord',
    colorScheme: 'dark',
    swatches: ['#2e3440', '#3b4252', '#88c0d0'],
  },
  {
    id: 'dracula',
    label: 'Dracula',
    colorScheme: 'dark',
    swatches: ['#282a36', '#343746', '#bd93f9'],
  },
];

const THEME_MAP = new Map<ThemeMode, ThemeDefinition>(
  THEMES.map((theme) => [theme.id, theme]),
);

export function isThemeMode(value: string | null): value is ThemeMode {
  return value !== null && THEME_MAP.has(value as ThemeMode);
}

export function getThemeDefinition(theme: ThemeMode): ThemeDefinition {
  return THEME_MAP.get(theme) ?? DEFAULT_THEME;
}
