import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type {
  CustomFieldDefinition,
  CustomFieldType,
} from '../../../domain/index.ts';
import { Button } from '../../components/ui/button.tsx';
import {
  CUSTOM_FIELD_TYPE_OPTIONS,
  createCustomFieldId,
  parseSelectOptions,
} from './customFields.ts';

const inputClass =
  'w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-sm text-card-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring';

const labelClass =
  'mb-1 block text-[11px] font-semibold tracking-wider text-muted-foreground uppercase';

export interface AddCustomFieldModalProps {
  boardTitle: string;
  onAdd: (definition: CustomFieldDefinition) => void;
  onClose: () => void;
}

export function AddCustomFieldModal({
  boardTitle,
  onAdd,
  onClose,
}: AddCustomFieldModalProps) {
  const [fieldName, setFieldName] = useState('');
  const [fieldType, setFieldType] = useState<CustomFieldType>('text');
  const [optionsText, setOptionsText] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const name = fieldName.trim();
    if (!name) return;

    const options =
      fieldType === 'select' ? parseSelectOptions(optionsText) : undefined;

    onAdd({
      id: createCustomFieldId(name),
      name,
      type: fieldType,
      ...(options && options.length > 0 ? { options } : {}),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add custom field"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-background text-foreground shadow-2xl">
        <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">
              Add Custom Field
            </h2>
            <p className="text-xs text-muted-foreground">{boardTitle}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close add custom field dialog"
            title="Close"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-4">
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
                setFieldType(event.target.value as CustomFieldType)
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

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={!fieldName.trim()}>
              Add Custom Field
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
