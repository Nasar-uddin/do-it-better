import type { NoteCard } from '@noteboard/shared';
import type { SearchNotesQuery } from './storageAdapter.js';

export function createId(prefix: string): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function matchesNoteQuery(note: NoteCard, params: SearchNotesQuery): boolean {
  if (params.boardId && note.boardId !== params.boardId) return false;
  if (params.columnId && note.columnId !== params.columnId) return false;
  if (params.assigneeId && note.assignee?.id !== params.assigneeId) return false;
  if (params.audience && note.audience !== params.audience) return false;
  if (params.tags?.length && !params.tags.every((tag) => note.tags.includes(tag))) {
    return false;
  }

  const q = params.query?.trim().toLowerCase();
  if (q) {
    const haystack = `${note.title}\n${note.markdown}\n${note.tags.join(' ')}`.toLowerCase();
    if (!haystack.includes(q)) return false;
  }

  return true;
}

export function sortAndLimitNotes(notes: NoteCard[], limit?: number): NoteCard[] {
  const sorted = [...notes].sort((a, b) => a.order - b.order);
  return typeof limit === 'number' ? sorted.slice(0, limit) : sorted;
}
