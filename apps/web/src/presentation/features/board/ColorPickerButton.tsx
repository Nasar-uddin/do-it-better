import { Palette, Pipette, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '../../lib/utils.ts';
import { isCustomHexColor, SURFACE_COLOR_OPTIONS } from './kanbanHelpers.ts';

export interface ColorPickerButtonProps {
  value?: string;
  label: string;
  onChange: (color: string | null) => void;
  className?: string;
  align?: 'left' | 'right';
}

export function ColorPickerButton({
  value,
  label,
  onChange,
  className,
  align = 'right',
}: ColorPickerButtonProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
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

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={containerRef}
      className={cn('relative inline-flex', className)}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        title={label}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-opacity hover:bg-accent hover:text-foreground',
          open
            ? 'bg-accent text-foreground opacity-100'
            : 'opacity-0 group-hover/col:opacity-100 group-hover:opacity-100 focus-visible:opacity-100',
        )}
      >
        <Palette className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Choose color"
          className={cn(
            'absolute top-7 z-30 flex items-center gap-1.5 rounded-lg border border-border bg-popover p-1.5 shadow-md',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          <button
            type="button"
            title="Default color"
            aria-label="Reset to default color"
            onClick={() => {
              onChange(null);
              setOpen(false);
            }}
            className={cn(
              'flex h-5 w-5 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-transform hover:scale-110',
              !value && 'ring-2 ring-primary ring-offset-1 ring-offset-popover',
            )}
          >
            <RotateCcw className="h-2.5 w-2.5" />
          </button>

          {SURFACE_COLOR_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              title={option.label}
              aria-label={`Set color to ${option.label}`}
              onClick={() => {
                onChange(option.id);
                setOpen(false);
              }}
              className={cn(
                'h-5 w-5 rounded-full transition-transform hover:scale-110',
                option.swatchClass,
                value === option.id &&
                  'ring-2 ring-primary ring-offset-1 ring-offset-popover',
              )}
            />
          ))}

          <label
            title="Custom color"
            aria-label="Pick custom color"
            className={cn(
              'relative flex h-5 w-5 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-border transition-transform hover:scale-110',
              isCustomHexColor(value) &&
                'ring-2 ring-primary ring-offset-1 ring-offset-popover',
            )}
            style={
              isCustomHexColor(value)
                ? { backgroundColor: value }
                : {
                    background:
                      'conic-gradient(from 0deg, #f43f5e, #f59e0b, #10b981, #0ea5e9, #8b5cf6, #f43f5e)',
                  }
            }
          >
            <Pipette className="h-2.5 w-2.5 text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]" />
            <input
              type="color"
              aria-label="Custom color picker"
              value={isCustomHexColor(value) ? value : '#6366f1'}
              onChange={(event) => onChange(event.target.value)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
        </div>
      )}
    </div>
  );
}
