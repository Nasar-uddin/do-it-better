import type { CSSProperties } from 'react';
import type { Column, NoteCard } from '../../../domain/index.ts';

export const ORDER_STEP = 1000;

export interface CardOrderUpdate {
  noteId: string;
  targetColumnId: string;
  position: number;
}

export function sortColumns(columns: Column[]): Column[] {
  return [...columns].sort((a, b) => a.order - b.order);
}

export function sortCards(cards: NoteCard[]): NoteCard[] {
  return [...cards].sort((a, b) => {
    if (a.order !== b.order) {
      return a.order - b.order;
    }
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function getCardsForColumn(
  notes: NoteCard[],
  columnId: string,
): NoteCard[] {
  return sortCards(notes.filter((note) => note.columnId === columnId));
}

/**
 * Computes the minimal set of non-negative integer order updates needed to place
 * `movedCardId` at `targetIndex` within `targetColumnId`.
 *
 * Uses sparse integer gaps (ORDER_STEP = 1000) so most drags only touch the moved
 * card, falling back to a full re-index of the target column if neighboring orders
 * collide or have no integer midpoint left.
 */
export function computeCardMoveUpdates(
  allNotes: NoteCard[],
  movedCardId: string,
  targetColumnId: string,
  targetIndex: number,
): CardOrderUpdate[] {
  const movedCard = allNotes.find((note) => note.id === movedCardId);
  if (!movedCard) {
    return [];
  }

  const targetSiblings = getCardsForColumn(allNotes, targetColumnId).filter(
    (note) => note.id !== movedCardId,
  );
  const clampedIndex = Math.max(0, Math.min(targetIndex, targetSiblings.length));

  const prev = targetSiblings[clampedIndex - 1];
  const next = targetSiblings[clampedIndex];

  let nextOrder: number | null = null;
  if (!prev && !next) {
    nextOrder = ORDER_STEP;
  } else if (!prev && next) {
    nextOrder = next.order >= 2 ? Math.floor(next.order / 2) : null;
  } else if (prev && !next) {
    nextOrder = prev.order + ORDER_STEP;
  } else if (prev && next && next.order - prev.order >= 2) {
    nextOrder = Math.floor((prev.order + next.order) / 2);
  }

  if (nextOrder !== null && nextOrder >= 0) {
    if (movedCard.columnId === targetColumnId && movedCard.order === nextOrder) {
      return [];
    }
    return [
      {
        noteId: movedCardId,
        targetColumnId,
        position: nextOrder,
      },
    ];
  }

  // Gap collapsed (e.g. legacy 0-order cards): re-index the target column cleanly.
  const reordered = [
    ...targetSiblings.slice(0, clampedIndex),
    movedCard,
    ...targetSiblings.slice(clampedIndex),
  ];

  const updates: CardOrderUpdate[] = [];
  reordered.forEach((card, index) => {
    const position = (index + 1) * ORDER_STEP;
    const isMoved = card.id === movedCardId;
    if (isMoved || card.order !== position) {
      updates.push({
        noteId: card.id,
        targetColumnId,
        position,
      });
    }
  });

  return updates;
}

/**
 * Computes the next order value for appending a new card to the bottom of a column.
 */
export function getNextAppendOrder(
  notes: NoteCard[],
  columnId: string,
): number {
  const columnCards = getCardsForColumn(notes, columnId);
  const last = columnCards[columnCards.length - 1];
  return last ? last.order + ORDER_STEP : ORDER_STEP;
}

/**
 * Applies computed card move updates immutably to a note list for optimistic UI.
 */
export function applyCardMoveUpdates(
  notes: NoteCard[],
  updates: CardOrderUpdate[],
  defaultHandoffStateByColumn: Map<string, NoteCard['handoffState'] | undefined>,
): NoteCard[] {
  if (updates.length === 0) {
    return notes;
  }
  const updateMap = new Map(updates.map((u) => [u.noteId, u]));
  return notes.map((note) => {
    const update = updateMap.get(note.id);
    if (!update) {
      return note;
    }
    const defaultHandoff = defaultHandoffStateByColumn.get(
      update.targetColumnId,
    );
    return {
      ...note,
      columnId: update.targetColumnId,
      order: update.position,
      handoffState:
        note.columnId !== update.targetColumnId && defaultHandoff
          ? defaultHandoff
          : note.handoffState,
    };
  });
}

const TAG_COLORS = [
  'bg-sky-500/15 text-sky-700 dark:bg-sky-400/20 dark:text-sky-200',
  'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-200',
  'bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200',
  'bg-violet-500/15 text-violet-700 dark:bg-violet-400/20 dark:text-violet-200',
  'bg-rose-500/15 text-rose-700 dark:bg-rose-400/20 dark:text-rose-200',
];

export function getTagClass(tag: string): string {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) {
    hash = (hash * 31 + tag.charCodeAt(i)) | 0;
  }
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length] ?? TAG_COLORS[0]!;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

export function getStatusPill(state: NoteCard['handoffState']): {
  label: string;
  className: string;
} | null {
  switch (state) {
    case 'needs_human_review':
      return {
        label: 'Review',
        className:
          'bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200',
      };
    case 'blocked':
      return {
        label: 'Blocked',
        className:
          'bg-rose-500/15 text-rose-700 dark:bg-rose-400/20 dark:text-rose-200',
      };
    case 'approved':
      return {
        label: 'Done',
        className:
          'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-200',
      };
    default:
      return null;
  }
}

export interface SurfaceColorOption {
  id: string;
  label: string;
  swatchClass: string;
  columnClass: string;
  cardClass: string;
}

export const SURFACE_COLOR_OPTIONS: SurfaceColorOption[] = [
  {
    id: 'slate',
    label: 'Slate',
    swatchClass: 'bg-slate-400 dark:bg-slate-500',
    columnClass: 'bg-slate-200/70 dark:bg-slate-800/70',
    cardClass: 'bg-slate-100 dark:bg-slate-800/90',
  },
  {
    id: 'sky',
    label: 'Sky',
    swatchClass: 'bg-sky-400 dark:bg-sky-500',
    columnClass: 'bg-sky-100/80 dark:bg-sky-950/55',
    cardClass: 'bg-sky-50 dark:bg-sky-950/80',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    swatchClass: 'bg-emerald-400 dark:bg-emerald-500',
    columnClass: 'bg-emerald-100/80 dark:bg-emerald-950/55',
    cardClass: 'bg-emerald-50 dark:bg-emerald-950/80',
  },
  {
    id: 'amber',
    label: 'Amber',
    swatchClass: 'bg-amber-400 dark:bg-amber-500',
    columnClass: 'bg-amber-100/80 dark:bg-amber-950/55',
    cardClass: 'bg-amber-50 dark:bg-amber-950/80',
  },
  {
    id: 'violet',
    label: 'Violet',
    swatchClass: 'bg-violet-400 dark:bg-violet-500',
    columnClass: 'bg-violet-100/80 dark:bg-violet-950/55',
    cardClass: 'bg-violet-50 dark:bg-violet-950/80',
  },
  {
    id: 'rose',
    label: 'Rose',
    swatchClass: 'bg-rose-400 dark:bg-rose-500',
    columnClass: 'bg-rose-100/80 dark:bg-rose-950/55',
    cardClass: 'bg-rose-50 dark:bg-rose-950/80',
  },
];

export function getColumnSurfaceClass(color?: string): string {
  if (!color) return 'bg-list';
  return (
    SURFACE_COLOR_OPTIONS.find((option) => option.id === color)?.columnClass ??
    'bg-list'
  );
}

export function getCardSurfaceClass(color?: string): string {
  if (!color) return 'bg-card';
  return (
    SURFACE_COLOR_OPTIONS.find((option) => option.id === color)?.cardClass ??
    'bg-card'
  );
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isCustomHexColor(color?: string): boolean {
  return Boolean(color && HEX_COLOR_RE.test(color));
}

export function getColumnSurfaceStyle(
  color?: string,
): CSSProperties | undefined {
  if (!color || !isCustomHexColor(color)) {
    return undefined;
  }
  return {
    backgroundColor: `color-mix(in srgb, ${color} 22%, var(--list))`,
  };
}

export function getCardSurfaceStyle(color?: string): CSSProperties | undefined {
  if (!color || !isCustomHexColor(color)) {
    return undefined;
  }
  return {
    backgroundColor: `color-mix(in srgb, ${color} 18%, var(--card))`,
  };
}
