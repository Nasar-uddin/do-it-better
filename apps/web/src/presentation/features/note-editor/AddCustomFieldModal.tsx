import { Pencil, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type {
  CustomFieldDefinition,
  CustomFieldType,
  CustomFieldValue,
} from '../../../domain/index.ts';
import { Badge } from '../../components/ui/badge.tsx';
import { Button } from '../../components/ui/button.tsx';
import {
  CUSTOM_FIELD_TYPE_OPTIONS,
  createCustomFieldId,
  formatDefaultValueSummary,
  formatDuration,
  parseDuration,
  parseSelectOptions,
} from './customFields.ts';

const inputClass =
  'w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-sm text-card-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring';

const labelClass =
  'mb-1 block text-[11px] font-semibold tracking-wider text-muted-foreground uppercase';

const TYPE_LABEL_MAP = new Map<CustomFieldType, string>(
  CUSTOM_FIELD_TYPE_OPTIONS.map((opt) => [opt.value, opt.label]),
);

export interface AddCustomFieldModalProps {
  boardTitle: string;
  customFields: CustomFieldDefinition[];
  onAdd: (definition: CustomFieldDefinition) => void;
  onUpdate: (definition: CustomFieldDefinition) => void;
  onDelete: (fieldId: string) => void;
  onClose: () => void;
}

export function AddCustomFieldModal({
  boardTitle,
  customFields,
  onAdd,
  onUpdate,
  onDelete,
  onClose,
}: AddCustomFieldModalProps) {
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [fieldName, setFieldName] = useState('');
  const [fieldType, setFieldType] = useState<CustomFieldType>('text');
  const [optionsText, setOptionsText] = useState('');
  const [defaultText, setDefaultText] = useState('');
  const [defaultChecked, setDefaultChecked] = useState(false);
  const [defaultError, setDefaultError] = useState<string | null>(null);

  const selectOptions =
    fieldType === 'select' ? parseSelectOptions(optionsText) : [];

  const resetForm = () => {
    setEditingFieldId(null);
    setFieldName('');
    setFieldType('text');
    setOptionsText('');
    setDefaultText('');
    setDefaultChecked(false);
    setDefaultError(null);
  };

  const startEditing = (field: CustomFieldDefinition) => {
    setEditingFieldId(field.id);
    setFieldName(field.name);
    setFieldType(field.type);
    setOptionsText(field.options?.join(', ') ?? '');
    setDefaultError(null);
    if (field.type === 'checkbox') {
      setDefaultChecked(Boolean(field.defaultValue));
      setDefaultText('');
    } else if (field.type === 'duration') {
      setDefaultChecked(false);
      setDefaultText(
        typeof field.defaultValue === 'number'
          ? formatDuration(field.defaultValue)
          : '',
      );
    } else {
      setDefaultChecked(false);
      setDefaultText(
        field.defaultValue !== undefined && field.defaultValue !== null
          ? String(field.defaultValue)
          : '',
      );
    }
  };

  const handleTypeChange = (nextType: CustomFieldType) => {
    setFieldType(nextType);
    setDefaultText('');
    setDefaultChecked(false);
    setDefaultError(null);
  };

  const resolveDefaultValue = (): CustomFieldValue | undefined | null => {
    if (fieldType === 'checkbox') {
      return defaultChecked ? true : undefined;
    }

    const trimmed = defaultText.trim();
    if (!trimmed) return undefined;

    if (fieldType === 'number') {
      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed)) {
        setDefaultError('Enter a valid number.');
        return null;
      }
      return parsed;
    }

    if (fieldType === 'duration') {
      const parsed = parseDuration(trimmed);
      if (parsed === null) {
        setDefaultError('Use formats like 45m, 1.5h, 1h 30m, or 1d 2h.');
        return null;
      }
      return parsed;
    }

    if (fieldType === 'select') {
      return selectOptions.includes(trimmed) ? trimmed : undefined;
    }

    return trimmed;
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const name = fieldName.trim();
    if (!name) return;

    const defaultValue = resolveDefaultValue();
    if (defaultValue === null) return;

    const options = fieldType === 'select' ? selectOptions : undefined;

    const definition: CustomFieldDefinition = {
      id: editingFieldId ?? createCustomFieldId(name),
      name,
      type: fieldType,
      ...(options && options.length > 0 ? { options } : {}),
      ...(defaultValue !== undefined ? { defaultValue } : {}),
    };

    if (editingFieldId) {
      onUpdate(definition);
    } else {
      onAdd(definition);
    }
    resetForm();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manage custom fields"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-background text-foreground shadow-2xl">
        <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">
              Manage Custom Fields
            </h2>
            <p className="text-xs text-muted-foreground">{boardTitle}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close custom fields dialog"
            title="Close"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-4">
          <section aria-label="Existing custom fields">
            <span className={labelClass}>
              Board Fields ({customFields.length})
            </span>
            {customFields.length === 0 ? (
              <p className="rounded-md border border-dashed border-border/80 px-3 py-2.5 text-xs text-muted-foreground">
                No custom fields added to this board yet.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {customFields.map((field) => {
                  const defaultSummary = formatDefaultValueSummary(field);
                  return (
                    <li
                      key={field.id}
                      className={
                        field.id === editingFieldId
                          ? 'flex items-center justify-between gap-2 rounded-md border border-primary/60 bg-primary/5 px-2.5 py-1.5'
                          : 'flex items-center justify-between gap-2 rounded-md border border-border/70 bg-card px-2.5 py-1.5'
                      }
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-card-foreground">
                            {field.name}
                          </span>
                          <Badge
                            variant="secondary"
                            className="shrink-0 px-1.5 py-0 text-[10px]"
                          >
                            {TYPE_LABEL_MAP.get(field.type) ?? field.type}
                          </Badge>
                        </div>
                        {(defaultSummary ||
                          (field.type === 'select' &&
                            field.options &&
                            field.options.length > 0)) && (
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {defaultSummary && (
                              <span>Default: {defaultSummary}</span>
                            )}
                            {defaultSummary &&
                              field.type === 'select' &&
                              field.options &&
                              field.options.length > 0 && <span> · </span>}
                            {field.type === 'select' &&
                              field.options &&
                              field.options.length > 0 && (
                                <span>{field.options.join(', ')}</span>
                              )}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => startEditing(field)}
                          aria-label={`Edit field ${field.name}`}
                          title={`Edit "${field.name}"`}
                          className="h-7 w-7 text-muted-foreground hover:bg-accent hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (editingFieldId === field.id) {
                              resetForm();
                            }
                            onDelete(field.id);
                          }}
                          aria-label={`Delete field ${field.name}`}
                          title={`Remove "${field.name}" from board`}
                          className="h-7 w-7 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <form
            onSubmit={handleSubmit}
            className="space-y-3 border-t border-border/70 pt-3.5"
          >
            <span className={labelClass}>
              {editingFieldId ? 'Edit Field' : 'Add New Field'}
            </span>

            <div>
              <label htmlFor="modal-cf-name" className={labelClass}>
                Field Name
              </label>
              <input
                id="modal-cf-name"
                type="text"
                value={fieldName}
                onChange={(event) => setFieldName(event.target.value)}
                placeholder="e.g. Estimate, Due Date, Reviewer"
                className={inputClass}
                autoFocus
              />
            </div>

            <div>
              <label htmlFor="modal-cf-type" className={labelClass}>
                Type
              </label>
              <select
                id="modal-cf-type"
                value={fieldType}
                onChange={(event) =>
                  handleTypeChange(event.target.value as CustomFieldType)
                }
                className={inputClass}
              >
                {CUSTOM_FIELD_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {fieldType === 'select' && (
              <div>
                <label htmlFor="modal-cf-options" className={labelClass}>
                  Options (comma-separated)
                </label>
                <input
                  id="modal-cf-options"
                  type="text"
                  value={optionsText}
                  onChange={(event) => setOptionsText(event.target.value)}
                  placeholder="Small, Medium, Large"
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label htmlFor="modal-cf-default" className={labelClass}>
                Default Value (optional)
              </label>

              {fieldType === 'text' && (
                <input
                  id="modal-cf-default"
                  type="text"
                  value={defaultText}
                  onChange={(event) => {
                    setDefaultText(event.target.value);
                    setDefaultError(null);
                  }}
                  placeholder="Optional default text"
                  className={inputClass}
                />
              )}

              {fieldType === 'number' && (
                <input
                  id="modal-cf-default"
                  type="number"
                  value={defaultText}
                  onChange={(event) => {
                    setDefaultText(event.target.value);
                    setDefaultError(null);
                  }}
                  placeholder="Optional default number"
                  className={inputClass}
                />
              )}

              {fieldType === 'date' && (
                <input
                  id="modal-cf-default"
                  type="date"
                  value={defaultText}
                  onChange={(event) => {
                    setDefaultText(event.target.value);
                    setDefaultError(null);
                  }}
                  className={inputClass}
                />
              )}

              {fieldType === 'checkbox' && (
                <label
                  htmlFor="modal-cf-default"
                  className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground"
                >
                  <input
                    id="modal-cf-default"
                    type="checkbox"
                    checked={defaultChecked}
                    onChange={(event) =>
                      setDefaultChecked(event.target.checked)
                    }
                    className="h-4 w-4 rounded accent-[var(--primary)]"
                  />
                  <span>Checked by default</span>
                </label>
              )}

              {fieldType === 'select' && (
                <select
                  id="modal-cf-default"
                  value={
                    selectOptions.includes(defaultText) ? defaultText : ''
                  }
                  onChange={(event) => setDefaultText(event.target.value)}
                  className={inputClass}
                >
                  <option value="">No default</option>
                  {selectOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              )}

              {fieldType === 'url' && (
                <input
                  id="modal-cf-default"
                  type="url"
                  value={defaultText}
                  onChange={(event) => {
                    setDefaultText(event.target.value);
                    setDefaultError(null);
                  }}
                  placeholder="https://…"
                  className={inputClass}
                />
              )}

              {fieldType === 'duration' && (
                <input
                  id="modal-cf-default"
                  type="text"
                  value={defaultText}
                  onChange={(event) => {
                    setDefaultText(event.target.value);
                    setDefaultError(null);
                  }}
                  placeholder="e.g. 1h 30m, 45m, 90"
                  className={inputClass}
                />
              )}

              {defaultError && (
                <p className="mt-0.5 text-[11px] text-destructive">
                  {defaultError}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              {editingFieldId ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetForm}
                >
                  Cancel
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onClose}
                >
                  Done
                </Button>
              )}
              <Button type="submit" size="sm" disabled={!fieldName.trim()}>
                {editingFieldId ? 'Save Changes' : 'Add Field'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
