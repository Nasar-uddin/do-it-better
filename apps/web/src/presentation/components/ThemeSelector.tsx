import { Check, Palette } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  getThemeDefinition,
  THEMES,
  type ThemeDefinition,
  type ThemeMode,
} from '../lib/themes.ts';
import { cn } from '../lib/utils.ts';
import { Button } from './ui/button.tsx';

export interface ThemeSelectorProps {
  theme: ThemeMode;
  onSelectTheme: (theme: ThemeMode) => void;
}

const LIGHT_THEMES = THEMES.filter((item) => item.colorScheme === 'light');
const DARK_THEMES = THEMES.filter((item) => item.colorScheme === 'dark');

function ThemeOption({
  definition,
  selected,
  onSelect,
}: {
  definition: ThemeDefinition;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent hover:text-accent-foreground',
        selected && 'bg-accent/80 font-medium text-accent-foreground',
      )}
    >
      <span
        aria-hidden="true"
        className="flex shrink-0 items-center overflow-hidden rounded-sm border border-border/80"
      >
        {definition.swatches.map((color, index) => (
          <span
            key={`${definition.id}-${index}`}
            className="h-3.5 w-2.5"
            style={{ backgroundColor: color }}
          />
        ))}
      </span>
      <span className="min-w-0 flex-1 truncate">{definition.label}</span>
      {selected && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
    </button>
  );
}

export function ThemeSelector({ theme, onSelectTheme }: ThemeSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const active = getThemeDefinition(theme);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (nextTheme: ThemeMode) => {
    onSelectTheme(nextTheme);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Change theme (current: ${active.label})`}
        aria-haspopup="menu"
        aria-expanded={open}
        title={`Theme: ${active.label}`}
      >
        <Palette className="h-4 w-4" />
      </Button>

      {open && (
        <div
          role="menu"
          aria-label="Theme selector"
          className="absolute right-0 z-50 mt-1.5 w-48 rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
        >
          <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Light
          </p>
          <div className="space-y-0.5">
            {LIGHT_THEMES.map((item) => (
              <ThemeOption
                key={item.id}
                definition={item}
                selected={item.id === active.id}
                onSelect={() => handleSelect(item.id)}
              />
            ))}
          </div>

          <div className="my-1.5 h-px bg-border" />

          <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Dark
          </p>
          <div className="space-y-0.5">
            {DARK_THEMES.map((item) => (
              <ThemeOption
                key={item.id}
                definition={item}
                selected={item.id === active.id}
                onSelect={() => handleSelect(item.id)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
