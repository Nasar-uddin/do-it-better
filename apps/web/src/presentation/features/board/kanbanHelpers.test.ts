import { describe, expect, it } from 'vitest';
import type { NoteCard } from '../../../domain/index.ts';
import {
  ORDER_STEP,
  applyCardMoveUpdates,
  computeCardMoveUpdates,
  getCardSurfaceStyle,
  getCardsForColumn,
  getColumnSurfaceStyle,
  getNextAppendOrder,
  isCustomHexColor,
} from './kanbanHelpers.ts';

function makeNote(
  id: string,
  columnId: string,
  order: number,
  handoffState: NoteCard['handoffState'] = 'none',
): NoteCard {
  return {
    id,
    boardId: 'board-1',
    columnId,
    order,
    title: `Card ${id}`,
    markdown: '',
    version: 1,
    author: { id: 'h1', type: 'human', displayName: 'You', handle: '@you' },
    audience: 'shared',
    handoffState,
    priority: 'medium',
    tags: [],
    linkedNoteIds: [],
    createdAt: `2026-12-19T12:00:00.000Z`,
    updatedAt: `2026-12-19T12:00:00.000Z`,
  };
}

describe('kanbanHelpers', () => {
  it('moves a card into an empty column with ORDER_STEP', () => {
    const notes = [makeNote('a', 'col-1', 1000)];
    const updates = computeCardMoveUpdates(notes, 'a', 'col-2', 0);
    expect(updates).toEqual([
      { noteId: 'a', targetColumnId: 'col-2', position: ORDER_STEP },
    ]);
  });

  it('inserts between two cards using integer midpoint without touching siblings', () => {
    const notes = [
      makeNote('a', 'col-1', 1000),
      makeNote('b', 'col-1', 2000),
      makeNote('c', 'col-2', 1000),
    ];
    const updates = computeCardMoveUpdates(notes, 'c', 'col-1', 1);
    expect(updates).toEqual([
      { noteId: 'c', targetColumnId: 'col-1', position: 1500 },
    ]);
  });

  it('re-indexes the target column cleanly when neighboring orders collapse', () => {
    const notes = [
      makeNote('a', 'col-1', 0),
      makeNote('b', 'col-1', 0),
      makeNote('c', 'col-2', 0),
    ];
    const updates = computeCardMoveUpdates(notes, 'c', 'col-1', 0);
    expect(updates).toEqual([
      { noteId: 'c', targetColumnId: 'col-1', position: 1000 },
      { noteId: 'a', targetColumnId: 'col-1', position: 2000 },
      { noteId: 'b', targetColumnId: 'col-1', position: 3000 },
    ]);
  });

  it('returns empty updates when dropping a card back in the same slot', () => {
    const notes = [makeNote('a', 'col-1', 1000), makeNote('b', 'col-1', 2000)];
    const updates = computeCardMoveUpdates(notes, 'a', 'col-1', 0);
    expect(updates).toEqual([]);
  });

  it('computes append order at the bottom of a column', () => {
    expect(getNextAppendOrder([], 'col-1')).toBe(ORDER_STEP);
    expect(
      getNextAppendOrder([makeNote('a', 'col-1', 1000), makeNote('b', 'col-1', 2500)], 'col-1'),
    ).toBe(3500);
  });

  it('applies optimistic move updates and updates handoffState on column change', () => {
    const notes = [makeNote('a', 'col-1', 1000, 'none')];
    const defaults = new Map<string, NoteCard['handoffState'] | undefined>([
      ['col-1', 'none'],
      ['col-2', 'needs_human_review'],
    ]);
    const updated = applyCardMoveUpdates(
      notes,
      [{ noteId: 'a', targetColumnId: 'col-2', position: 1000 }],
      defaults,
    );
    expect(getCardsForColumn(updated, 'col-2')[0]?.handoffState).toBe('needs_human_review');
    expect(getCardsForColumn(updated, 'col-1')).toHaveLength(0);
  });

  it('detects custom hex colors and generates theme-aware surface styles', () => {
    expect(isCustomHexColor('#3b82f6')).toBe(true);
    expect(isCustomHexColor('sky')).toBe(false);
    expect(isCustomHexColor(undefined)).toBe(false);

    expect(getColumnSurfaceStyle('#3b82f6')).toEqual({
      backgroundColor: 'color-mix(in srgb, #3b82f6 22%, var(--list))',
    });
    expect(getCardSurfaceStyle('#3b82f6')).toEqual({
      backgroundColor: 'color-mix(in srgb, #3b82f6 18%, var(--card))',
    });
    expect(getColumnSurfaceStyle('sky')).toBeUndefined();
    expect(getCardSurfaceStyle('rose')).toBeUndefined();
  });
});
