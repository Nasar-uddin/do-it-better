import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Plus, X } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import type { Column, NoteCard } from '../../../domain/index.ts';
import { Button } from '../../components/ui/button.tsx';
import { cn } from '../../lib/utils.ts';
import { ColorPickerButton } from './ColorPickerButton.tsx';
import { KanbanCard } from './KanbanCard.tsx';
import {
  getColumnSurfaceClass,
  getColumnSurfaceStyle,
} from './kanbanHelpers.ts';

export interface KanbanColumnProps {
  column: Column;
  notes: NoteCard[];
  isOverlay?: boolean;
  onAddCard?: (columnId: string, title: string) => void;
  onSelectCard?: (noteId: string) => void;
  onRenameColumn?: (columnId: string, title: string) => void;
  onChangeColumnColor?: (columnId: string, color: string | null) => void;
  onChangeCardColor?: (noteId: string, color: string | null) => void;
  onFloatCard?: (note: NoteCard) => void;
  canAddCard?: boolean;
}

export function KanbanColumn({
  column,
  notes,
  isOverlay = false,
  onAddCard,
  onSelectCard,
  onRenameColumn,
  onChangeColumnColor,
  onChangeCardColor,
  onFloatCard,
  canAddCard = true,
}: KanbanColumnProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(column.title);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
  } = useSortable({
    id: column.id,
    data: {
      type: 'column',
      column,
    },
    disabled: isOverlay,
  });

  useEffect(() => {
    if (isAdding) {
      inputRef.current?.focus();
    }
  }, [isAdding]);

  useEffect(() => {
    if (isEditingTitle) {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    }
  }, [isEditingTitle]);

  const surfaceStyle = getColumnSurfaceStyle(column.color);
  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    ...surfaceStyle,
  };

  const cardIds = notes.map((note) => note.id);
  const isOverWipLimit =
    column.wipLimit !== undefined && notes.length > column.wipLimit;

  const commitColumnTitle = () => {
    const trimmed = titleDraft.trim();
    setIsEditingTitle(false);
    if (trimmed && trimmed !== column.title) {
      onRenameColumn?.(column.id, trimmed);
    } else {
      setTitleDraft(column.title);
    }
  };

  const submitDraft = () => {
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      return;
    }
    onAddCard?.(column.id, trimmed);
    setDraftTitle('');
    setIsAdding(false);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    submitDraft();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitDraft();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setDraftTitle('');
      setIsAdding(false);
    }
  };

  return (
    <section
      ref={isOverlay ? undefined : setNodeRef}
      style={isOverlay ? surfaceStyle : style}
      aria-label={column.title}
      className={cn(
        'group/col flex max-h-full w-72 shrink-0 flex-col rounded-xl p-2.5 shadow-sm ring-1 ring-border/60 transition-colors',
        getColumnSurfaceClass(column.color),
        isDragging && 'opacity-40',
        isOver && !isDragging && 'ring-primary/40',
        isOverlay && 'rotate-1 shadow-xl ring-2 ring-primary/50',
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-1.5 px-1 pt-0.5">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <button
            type="button"
            {...(isOverlay ? {} : attributes)}
            {...(isOverlay ? {} : listeners)}
            aria-label={`Drag ${column.title} column`}
            title={`Reorder ${column.title}`}
            className="flex h-6 w-5 shrink-0 cursor-grab items-center justify-center rounded text-muted-foreground/70 hover:bg-accent hover:text-foreground active:cursor-grabbing"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>

          {isEditingTitle ? (
            <input
              ref={titleInputRef}
              type="text"
              value={titleDraft}
              aria-label="Edit column name"
              onChange={(event) => setTitleDraft(event.target.value)}
              onBlur={commitColumnTitle}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  commitColumnTitle();
                } else if (event.key === 'Escape') {
                  event.preventDefault();
                  setTitleDraft(column.title);
                  setIsEditingTitle(false);
                }
              }}
              className="min-w-0 flex-1 rounded border border-input bg-card px-1.5 py-0.5 text-[13px] font-semibold tracking-tight text-foreground outline-none focus:ring-2 focus:ring-ring"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                if (!isOverlay && onRenameColumn) {
                  setTitleDraft(column.title);
                  setIsEditingTitle(true);
                }
              }}
              title="Click to rename column"
              className="min-w-0 flex-1 truncate rounded px-1 py-0.5 text-left text-[13px] font-semibold tracking-tight text-foreground hover:bg-accent/70"
            >
              {column.title}
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {!isOverlay && onChangeColumnColor && (
            <ColorPickerButton
              value={column.color}
              label={`Change color for ${column.title} column`}
              onChange={(color) => onChangeColumnColor(column.id, color)}
            />
          )}

          <span
            className={cn(
              'shrink-0 rounded-full px-1.5 py-0.5 text-xs font-medium',
              isOverWipLimit
                ? 'bg-rose-500/15 text-rose-700 dark:bg-rose-400/20 dark:text-rose-200'
                : 'text-muted-foreground',
            )}
            title={
              column.wipLimit !== undefined
                ? `${notes.length} of ${column.wipLimit} limit`
                : `${notes.length} cards`
            }
          >
            {column.wipLimit !== undefined
              ? `${notes.length}/${column.wipLimit}`
              : notes.length}
          </span>
        </div>
      </div>

      <SortableContext items={cardIds} strategy={verticalListSortingStrategy}>
        <div className="flex min-h-12 flex-col gap-2 overflow-y-auto px-0.5 pb-0.5">
          {notes.map((note) => (
            <KanbanCard
              key={note.id}
              note={note}
              onSelect={onSelectCard}
              onChangeColor={onChangeCardColor}
              onFloatCard={onFloatCard}
            />
          ))}

          {notes.length === 0 && !isAdding && (
            <div className="rounded-lg border border-dashed border-border/80 px-2.5 py-5 text-center text-xs text-muted-foreground">
              Drop a card here
            </div>
          )}
        </div>
      </SortableContext>

      {isAdding ? (
        <form onSubmit={handleSubmit} className="mt-2 space-y-1.5 px-0.5">
          <textarea
            ref={inputRef}
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            placeholder="Enter a title for this card..."
            aria-label="New card title"
            className="w-full resize-none rounded-lg border border-input bg-card px-2.5 py-2 text-sm text-card-foreground shadow-xs outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
          />
          <div className="flex items-center gap-1.5">
            <Button type="submit" size="sm" disabled={!draftTitle.trim()}>
              Add card
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Cancel adding card"
              onClick={() => {
                setDraftTitle('');
                setIsAdding(false);
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          disabled={!canAddCard}
          onClick={() => setIsAdding(true)}
          className="mt-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Add a card
        </button>
      )}
    </section>
  );
}
