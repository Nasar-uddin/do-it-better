import { ArrowUpRight, Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type {
  ActorRef,
  Audience,
  Column,
  CustomFieldDefinition,
  CustomFieldsMap,
  CustomFieldValue,
  HandoffState,
  NoteCard,
  Priority,
} from '../../../domain/index.ts';
import { cn } from '../../lib/utils.ts';
import { CustomFieldsSection } from './CustomFieldsSection.tsx';

const AUDIENCE_OPTIONS: { value: Audience; label: string }[] = [
  { value: 'shared', label: 'Shared' },
  { value: 'human', label: 'Private' },
  { value: 'agent', label: 'Automated' },
];

const HANDOFF_OPTIONS: { value: HandoffState; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'needs_agent', label: 'Queued' },
  { value: 'agent_working', label: 'In Progress' },
  { value: 'needs_human_review', label: 'In Review' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'approved', label: 'Approved' },
];

const PRIORITY_OPTIONS: { value: Priority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

export interface NoteMetadataPanelProps {
  note: NoteCard;
  columns: Column[];
  availableActors: ActorRef[];
  columnId: string;
  assignee: ActorRef | undefined;
  audience: Audience;
  handoffState: HandoffState;
  priority: Priority;
  tags: string[];
  customFieldDefinitions: CustomFieldDefinition[];
  customFieldValues: CustomFieldsMap;
  backlinks: string[];
  boardNotes: NoteCard[];
  onChangeColumn: (columnId: string) => void;
  onChangeAssignee: (actor: ActorRef | undefined) => void;
  onChangeAudience: (audience: Audience) => void;
  onChangeHandoffState: (state: HandoffState) => void;
  onChangePriority: (priority: Priority) => void;
  onChangeTags: (tags: string[]) => void;
  onChangeCustomFieldValue: (fieldId: string, value: CustomFieldValue) => void;
  onDeleteCustomFieldDefinition: (fieldId: string) => void;
  onOpenLinkedNote: (titleOrId: string) => void;
}

const selectClass =
  'w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-sm text-card-foreground outline-none focus:ring-2 focus:ring-ring';

const labelClass =
  'mb-1 block text-[11px] font-semibold tracking-wider text-muted-foreground uppercase';

export function NoteMetadataPanel({
  note,
  columns,
  availableActors,
  columnId,
  assignee,
  audience,
  handoffState,
  priority,
  tags,
  customFieldDefinitions,
  customFieldValues,
  backlinks,
  boardNotes,
  onChangeColumn,
  onChangeAssignee,
  onChangeAudience,
  onChangeHandoffState,
  onChangePriority,
  onChangeTags,
  onChangeCustomFieldValue,
  onDeleteCustomFieldDefinition,
  onOpenLinkedNote,
}: NoteMetadataPanelProps) {
  const [newTag, setNewTag] = useState('');

  const handleAddTag = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = newTag.trim().toLowerCase();
    if (!cleaned || tags.includes(cleaned)) {
      setNewTag('');
      return;
    }
    onChangeTags([...tags, cleaned]);
    setNewTag('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    onChangeTags(tags.filter((t) => t !== tagToRemove));
  };

  return (
    <aside className="flex w-full shrink-0 flex-col gap-4 border-t border-border/70 bg-muted/25 p-4 md:w-72 md:border-t-0 md:border-l">
      <div>
        <label htmlFor="meta-column" className={labelClass}>
          Column
        </label>
        <select
          id="meta-column"
          value={columnId}
          onChange={(event) => onChangeColumn(event.target.value)}
          className={selectClass}
        >
          {columns.map((col) => (
            <option key={col.id} value={col.id}>
              {col.title}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="meta-assignee" className={labelClass}>
          Assignee
        </label>
        <select
          id="meta-assignee"
          value={assignee?.id ?? ''}
          onChange={(event) => {
            const id = event.target.value;
            if (!id) {
              onChangeAssignee(undefined);
              return;
            }
            const actor = availableActors.find((a) => a.id === id);
            onChangeAssignee(actor);
          }}
          className={selectClass}
        >
          <option value="">Unassigned</option>
          {availableActors.map((actor) => (
            <option key={actor.id} value={actor.id}>
              {actor.displayName} ({actor.handle})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="meta-audience" className={labelClass}>
          Audience
        </label>
        <select
          id="meta-audience"
          value={audience}
          onChange={(event) =>
            onChangeAudience(event.target.value as Audience)
          }
          className={selectClass}
        >
          {AUDIENCE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="meta-handoff" className={labelClass}>
          Status
        </label>
        <select
          id="meta-handoff"
          value={handoffState}
          onChange={(event) =>
            onChangeHandoffState(event.target.value as HandoffState)
          }
          className={selectClass}
        >
          {HANDOFF_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="meta-priority" className={labelClass}>
          Priority
        </label>
        <select
          id="meta-priority"
          value={priority}
          onChange={(event) =>
            onChangePriority(event.target.value as Priority)
          }
          className={selectClass}
        >
          {PRIORITY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <span className={labelClass}>Tags</span>
        {tags.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  aria-label={`Remove tag ${tag}`}
                  className="rounded-sm opacity-70 hover:opacity-100"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        <form onSubmit={handleAddTag} className="flex items-center gap-1.5">
          <input
            type="text"
            value={newTag}
            onChange={(event) => setNewTag(event.target.value)}
            placeholder="Add tag…"
            aria-label="Add tag"
            className="min-w-0 flex-1 rounded-md border border-input bg-card px-2 py-1 text-xs text-card-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
          />
          <button
            type="submit"
            aria-label="Confirm add tag"
            disabled={!newTag.trim()}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-input bg-card text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>

      <CustomFieldsSection
        definitions={customFieldDefinitions}
        values={customFieldValues}
        onChangeValue={onChangeCustomFieldValue}
        onDeleteDefinition={onDeleteCustomFieldDefinition}
      />

      {backlinks.length > 0 && (
        <div>
          <span className={labelClass}>Linked Notes</span>
          <ul className="space-y-1">
            {backlinks.map((target) => {
              const matched = boardNotes.find(
                (n) =>
                  n.title.toLowerCase() === target.toLowerCase() ||
                  n.id === target,
              );
              return (
                <li key={target}>
                  <button
                    type="button"
                    disabled={!matched}
                    onClick={() => onOpenLinkedNote(target)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-xs transition-colors',
                      matched
                        ? 'bg-primary/10 font-medium text-primary hover:bg-primary/15'
                        : 'bg-muted/60 text-muted-foreground',
                    )}
                  >
                    <span className="truncate">[[{target}]]</span>
                    {matched && <ArrowUpRight className="h-3 w-3 shrink-0" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="mt-auto border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
        <div className="flex items-center justify-between">
          <span>Version</span>
          <span className="font-mono font-medium">v{note.version}</span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span>Author</span>
          <span className="truncate">{note.author.displayName}</span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span>Updated</span>
          <span>{new Date(note.updatedAt).toLocaleDateString()}</span>
        </div>
      </div>
    </aside>
  );
}
