import { ExternalLink, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type {
  CustomFieldDefinition,
  CustomFieldsMap,
  CustomFieldValue,
} from '../../../domain/index.ts';
import { formatDuration, parseDuration } from './customFields.ts';
import { sanitizeUrl } from './markdown.ts';

const inputClass =
  'w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-sm text-card-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring';

interface DurationInputProps {
  id: string;
  value: CustomFieldValue | undefined;
  onChange: (minutes: number | null) => void;
}

function DurationInput({ id, value, onChange }: DurationInputProps) {
  const formatted = typeof value === 'number' ? formatDuration(value) : '';
  const [draft, setDraft] = useState(formatted);
  const [focused, setFocused] = useState(false);
  const [invalid, setInvalid] = useState(false);

  const displayedValue = focused ? draft : formatted;

  const commit = () => {
    setFocused(false);
    const trimmed = draft.trim();
    if (!trimmed) {
      setInvalid(false);
      onChange(null);
      return;
    }
    const parsed = parseDuration(trimmed);
    if (parsed === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setDraft(formatDuration(parsed));
    onChange(parsed);
  };

  return (
    <div>
      <input
        id={id}
        type="text"
        value={displayedValue}
        placeholder="e.g. 1h 30m, 45m, 90"
        onFocus={() => {
          setDraft(formatted);
          setFocused(true);
          setInvalid(false);
        }}
        onChange={(event) => {
          setDraft(event.target.value);
          setInvalid(false);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
        className={inputClass}
      />
      {invalid && (
        <p className="mt-0.5 text-[11px] text-destructive">
          Use formats like 45m, 1.5h, 1h 30m, or 1d 2h.
        </p>
      )}
    </div>
  );
}

export interface CustomFieldsSectionProps {
  definitions: CustomFieldDefinition[];
  values: CustomFieldsMap;
  onChangeValue: (fieldId: string, value: CustomFieldValue) => void;
  onDeleteDefinition: (fieldId: string) => void;
}

export function CustomFieldsSection({
  definitions,
  values,
  onChangeValue,
  onDeleteDefinition,
}: CustomFieldsSectionProps) {
  if (definitions.length === 0) {
    return null;
  }

  return (
    <div className="border-t border-border/60 pt-3">
      <span className="mb-2 block text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
        Custom Fields
      </span>

      <div className="space-y-3">
        {definitions.map((field) => {
          const inputId = `cf-${field.id}`;
          const value = values[field.id];

          return (
            <div key={field.id} className="group">
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor={inputId}
                  className="truncate text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
                >
                  {field.name}
                </label>
                <button
                  type="button"
                  onClick={() => onDeleteDefinition(field.id)}
                  aria-label={`Delete field ${field.name}`}
                  title={`Remove "${field.name}" from board`}
                  className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/15 hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>

              {field.type === 'text' && (
                <input
                  id={inputId}
                  type="text"
                  value={typeof value === 'string' ? value : ''}
                  onChange={(event) =>
                    onChangeValue(field.id, event.target.value || null)
                  }
                  placeholder="Empty"
                  className={inputClass}
                />
              )}

              {field.type === 'number' && (
                <input
                  id={inputId}
                  type="number"
                  value={typeof value === 'number' ? value : ''}
                  onChange={(event) => {
                    const raw = event.target.value;
                    if (raw === '') {
                      onChangeValue(field.id, null);
                      return;
                    }
                    const parsed = Number(raw);
                    onChangeValue(
                      field.id,
                      Number.isFinite(parsed) ? parsed : null,
                    );
                  }}
                  placeholder="0"
                  className={inputClass}
                />
              )}

              {field.type === 'date' && (
                <input
                  id={inputId}
                  type="date"
                  value={typeof value === 'string' ? value : ''}
                  onChange={(event) =>
                    onChangeValue(field.id, event.target.value || null)
                  }
                  className={inputClass}
                />
              )}

              {field.type === 'checkbox' && (
                <label
                  htmlFor={inputId}
                  className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground"
                >
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={Boolean(value)}
                    onChange={(event) =>
                      onChangeValue(field.id, event.target.checked)
                    }
                    className="h-4 w-4 rounded accent-[var(--primary)]"
                  />
                  <span>{value ? 'Yes' : 'No'}</span>
                </label>
              )}

              {field.type === 'select' && (
                <select
                  id={inputId}
                  value={typeof value === 'string' ? value : ''}
                  onChange={(event) =>
                    onChangeValue(field.id, event.target.value || null)
                  }
                  className={inputClass}
                >
                  <option value="">—</option>
                  {(field.options ?? []).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              )}

              {field.type === 'url' && (
                <div className="flex items-center gap-1">
                  <input
                    id={inputId}
                    type="url"
                    value={typeof value === 'string' ? value : ''}
                    onChange={(event) =>
                      onChangeValue(field.id, event.target.value || null)
                    }
                    placeholder="https://…"
                    className={inputClass}
                  />
                  {typeof value === 'string' && sanitizeUrl(value) && (
                    <button
                      type="button"
                      aria-label={`Open ${field.name}`}
                      title="Open link in new tab"
                      onClick={() => {
                        const safe = sanitizeUrl(value);
                        if (safe) {
                          window.open(safe, '_blank', 'noopener,noreferrer');
                        }
                      }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-input bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}

              {field.type === 'duration' && (
                <DurationInput
                  id={inputId}
                  value={value}
                  onChange={(minutes) => onChangeValue(field.id, minutes)}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
