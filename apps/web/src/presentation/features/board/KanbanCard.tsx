import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { PictureInPicture2 } from 'lucide-react';
import type { ActorRef, NoteCard } from '../../../domain/index.ts';
import { cn } from '../../lib/utils.ts';
import { ColorPickerButton } from './ColorPickerButton.tsx';
import {
  getCardSurfaceClass,
  getCardSurfaceStyle,
  getInitials,
  getStatusPill,
  getTagClass,
} from './kanbanHelpers.ts';

function ActorChip({ actor }: { actor: ActorRef }) {
  const isAutomated = actor.type === 'agent';
  return (
    <span
      title={actor.displayName}
      className="inline-flex items-center gap-1.5 rounded-full bg-muted/80 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
    >
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-white',
          isAutomated ? 'bg-indigo-500' : 'bg-slate-600 dark:bg-slate-500',
        )}
      >
        {getInitials(actor.displayName)}
      </span>
      <span className="max-w-20 truncate">{actor.displayName}</span>
    </span>
  );
}

export interface KanbanCardProps {
  note: NoteCard;
  isOverlay?: boolean;
  onSelect?: (noteId: string) => void;
  onChangeColor?: (noteId: string, color: string | null) => void;
  onFloatCard?: (note: NoteCard) => void;
}

export function KanbanCard({
  note,
  isOverlay = false,
  onSelect,
  onChangeColor,
  onFloatCard,
}: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: note.id,
    data: {
      type: 'card',
      note,
    },
    disabled: isOverlay,
  });

  const surfaceStyle = getCardSurfaceStyle(note.color);
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    ...surfaceStyle,
  };

  const status = getStatusPill(note.handoffState);
  const owner = note.assignee ?? note.author;

  return (
    <article
      ref={isOverlay ? undefined : setNodeRef}
      style={isOverlay ? surfaceStyle : style}
      {...(isOverlay ? {} : attributes)}
      {...(isOverlay ? {} : listeners)}
      onClick={() => {
        if (!isDragging && onSelect) {
          onSelect(note.id);
        }
      }}
      className={cn(
        'group relative cursor-grab touch-none rounded-lg p-3 text-card-foreground shadow-xs ring-1 ring-border/70 transition-shadow select-none hover:shadow-sm hover:ring-primary/40 active:cursor-grabbing',
        getCardSurfaceClass(note.color),
        isDragging && 'opacity-35 shadow-none',
        isOverlay &&
          'rotate-1 cursor-grabbing shadow-lg ring-2 ring-primary/50',
      )}
    >
      {!isOverlay && (onChangeColor || onFloatCard) && (
        <div
          className="absolute top-1.5 right-1.5 z-10 flex items-center gap-0.5 rounded-md bg-card/85 p-0.5 opacity-0 backdrop-blur-xs transition-opacity group-hover:opacity-100 focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          {onChangeColor && (
            <ColorPickerButton
              value={note.color}
              label={`Change color for ${note.title}`}
              onChange={(color) => onChangeColor(note.id, color)}
            />
          )}
          {onFloatCard && (
            <button
              type="button"
              aria-label={`Float ${note.title} in window`}
              title="Float card outside window"
              onClick={() => onFloatCard(note)}
              className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100"
            >
              <PictureInPicture2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {note.tags.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1 pr-12">
          {note.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className={cn(
                'rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide',
                getTagClass(tag),
              )}
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      <h3 className="pr-10 text-sm font-medium leading-snug text-card-foreground">
        {note.title}
      </h3>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {status && (
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-medium',
                status.className,
              )}
            >
              {status.label}
            </span>
          )}
        </div>
        <ActorChip actor={owner} />
      </div>
    </article>
  );
}
