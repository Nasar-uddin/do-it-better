import {
  NotFoundError,
  VersionConflictError,
  type ActorRef,
  type AgentProposal,
  type AuditLogEntry,
  type Board,
  type Column,
  type Comment,
  type CreateNoteInput,
  type DomainEvent,
  type MoveCardInput,
  type NoteCard,
  type NoteRevision,
  type SearchNotesQuery,
  type StorageAdapter,
  type StorageCapabilities,
  type Unsubscribe,
  type UpdateNoteInput,
  type Workspace,
} from '../../domain/index.ts';
import type { SeedDataset } from '../seed/sampleData.ts';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Minimal in-memory StorageAdapter used for initial scaffolding and tests.
 * Swap with IndexedDbAdapter, GoogleDriveAdapter, or FirebaseAdapter in AppServicesProvider.
 */
export class InMemoryStorageAdapter implements StorageAdapter {
  readonly capabilities: StorageCapabilities = {
    providerId: 'in-memory',
    label: 'In-Memory (Dev Baseline)',
    mode: 'local',
    supportsRealtime: true,
    supportsFullTextSearch: false,
    supportsMultiUser: false,
    requiresAuth: false,
  };

  private readonly workspaces = new Map<string, Workspace>();
  private readonly boards = new Map<string, Board>();
  private readonly notes = new Map<string, NoteCard>();
  private readonly revisions = new Map<string, NoteRevision[]>();
  private readonly comments = new Map<string, Comment[]>();
  private readonly proposals = new Map<string, AgentProposal>();
  private readonly auditLogs: AuditLogEntry[] = [];
  private readonly listeners = new Map<string, Set<(event: DomainEvent) => void>>();

  constructor(seed?: SeedDataset) {
    if (!seed) {
      return;
    }
    for (const workspace of seed.workspaces) {
      this.workspaces.set(workspace.id, workspace);
    }
    for (const board of seed.boards) {
      this.boards.set(board.id, board);
    }
    for (const note of seed.notes) {
      this.notes.set(note.id, note);
      this.recordRevision(note, note.author, 'Initial seed');
    }
  }

  async listWorkspaces(): Promise<Workspace[]> {
    return Array.from(this.workspaces.values());
  }

  async listBoards(workspaceId?: string): Promise<Board[]> {
    const all = Array.from(this.boards.values());
    return workspaceId ? all.filter((board) => board.workspaceId === workspaceId) : all;
  }

  async getBoard(boardId: string): Promise<Board | null> {
    return this.boards.get(boardId) ?? null;
  }

  async saveBoard(board: Board): Promise<Board> {
    const updated: Board = { ...board, updatedAt: new Date().toISOString() };
    this.boards.set(updated.id, updated);
    return updated;
  }

  async deleteBoard(boardId: string): Promise<void> {
    this.boards.delete(boardId);
    for (const note of this.notes.values()) {
      if (note.boardId === boardId) {
        this.notes.delete(note.id);
      }
    }
  }

  async reorderColumns(boardId: string, orderedColumnIds: string[]): Promise<Column[]> {
    const board = this.boards.get(boardId);
    if (!board) {
      throw new NotFoundError('Board', boardId);
    }
    const byId = new Map(board.columns.map((col) => [col.id, col]));
    const reordered: Column[] = [];
    orderedColumnIds.forEach((colId, index) => {
      const col = byId.get(colId);
      if (col) {
        reordered.push({ ...col, order: index });
      }
    });
    const updatedBoard: Board = {
      ...board,
      columns: reordered,
      updatedAt: new Date().toISOString(),
    };
    this.boards.set(boardId, updatedBoard);
    return reordered;
  }

  async searchNotes(params: SearchNotesQuery): Promise<NoteCard[]> {
    const q = params.query?.trim().toLowerCase();
    const results = Array.from(this.notes.values()).filter((note) => {
      if (params.boardId && note.boardId !== params.boardId) return false;
      if (params.columnId && note.columnId !== params.columnId) return false;
      if (params.assigneeId && note.assignee?.id !== params.assigneeId) return false;
      if (params.audience && note.audience !== params.audience) return false;
      if (params.tags?.length && !params.tags.every((tag) => note.tags.includes(tag))) {
        return false;
      }
      if (q) {
        const haystack = `${note.title}\n${note.markdown}\n${note.tags.join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    results.sort((a, b) => a.order - b.order);
    return typeof params.limit === 'number' ? results.slice(0, params.limit) : results;
  }

  async getNote(noteId: string): Promise<NoteCard | null> {
    return this.notes.get(noteId) ?? null;
  }

  async createNote(input: CreateNoteInput): Promise<NoteCard> {
    const now = new Date().toISOString();
    const siblings = await this.searchNotes({ boardId: input.boardId, columnId: input.columnId });
    const note: NoteCard = {
      id: createId('note'),
      boardId: input.boardId,
      columnId: input.columnId,
      order: siblings.length,
      title: input.title,
      markdown: input.markdown,
      version: 1,
      author: input.author,
      assignee: input.assignee,
      audience: input.audience,
      handoffState: input.handoffState ?? 'none',
      priority: input.priority ?? 'medium',
      tags: input.tags ?? [],
      linkedNoteIds: [],
      codeContext: input.codeContext,
      createdAt: now,
      updatedAt: now,
    };

    this.notes.set(note.id, note);
    this.recordRevision(note, input.author, 'Created note');
    await this.appendAuditLog({
      boardId: note.boardId,
      noteId: note.id,
      actor: input.author,
      action: 'note.created',
      channel: input.channel ?? 'web',
      summary: `Created "${note.title}"`,
    });
    this.emit({
      id: createId('evt'),
      type: 'note.created',
      boardId: note.boardId,
      noteId: note.id,
      actor: input.author,
      payload: note,
      timestamp: now,
    });
    return note;
  }

  async updateNote(input: UpdateNoteInput): Promise<NoteCard> {
    const existing = this.notes.get(input.noteId);
    if (!existing) {
      throw new NotFoundError('NoteCard', input.noteId);
    }
    if (existing.version !== input.expectedVersion) {
      throw new VersionConflictError(input.expectedVersion, existing);
    }

    const now = new Date().toISOString();
    const updated: NoteCard = {
      ...existing,
      title: input.title ?? existing.title,
      markdown: input.markdown ?? existing.markdown,
      assignee: input.assignee !== undefined ? input.assignee : existing.assignee,
      audience: input.audience ?? existing.audience,
      handoffState: input.handoffState ?? existing.handoffState,
      priority: input.priority ?? existing.priority,
      tags: input.tags ?? existing.tags,
      codeContext: input.codeContext !== undefined ? input.codeContext : existing.codeContext,
      version: existing.version + 1,
      updatedAt: now,
    };

    this.notes.set(updated.id, updated);
    this.recordRevision(updated, input.actor, input.summary);
    await this.appendAuditLog({
      boardId: updated.boardId,
      noteId: updated.id,
      actor: input.actor,
      action: 'note.updated',
      channel: input.channel ?? 'web',
      summary: input.summary ?? `Updated "${updated.title}" to v${updated.version}`,
    });
    this.emit({
      id: createId('evt'),
      type: 'note.updated',
      boardId: updated.boardId,
      noteId: updated.id,
      actor: input.actor,
      payload: updated,
      timestamp: now,
    });
    return updated;
  }

  async moveCard(input: MoveCardInput): Promise<NoteCard> {
    const existing = this.notes.get(input.noteId);
    if (!existing) {
      throw new NotFoundError('NoteCard', input.noteId);
    }
    const board = this.boards.get(existing.boardId);
    const targetColumn = board?.columns.find((col) => col.id === input.targetColumnId);
    if (!targetColumn) {
      throw new NotFoundError('Column', input.targetColumnId);
    }

    const now = new Date().toISOString();
    const updated: NoteCard = {
      ...existing,
      columnId: targetColumn.id,
      order: input.position ?? existing.order,
      handoffState: targetColumn.defaultHandoffState ?? existing.handoffState,
      version: existing.version + 1,
      updatedAt: now,
    };

    this.notes.set(updated.id, updated);
    await this.appendAuditLog({
      boardId: updated.boardId,
      noteId: updated.id,
      actor: input.actor,
      action: 'card.moved',
      channel: input.channel ?? 'web',
      summary: input.handoffNote ?? `Moved "${updated.title}" to "${targetColumn.title}"`,
    });
    this.emit({
      id: createId('evt'),
      type: 'card.moved',
      boardId: updated.boardId,
      noteId: updated.id,
      actor: input.actor,
      payload: updated,
      timestamp: now,
    });
    return updated;
  }

  async listRevisions(noteId: string): Promise<NoteRevision[]> {
    return this.revisions.get(noteId) ?? [];
  }

  async restoreRevision(
    noteId: string,
    revisionId: string,
    actor: ActorRef,
  ): Promise<NoteCard> {
    const existing = this.notes.get(noteId);
    if (!existing) {
      throw new NotFoundError('NoteCard', noteId);
    }
    const revision = (this.revisions.get(noteId) ?? []).find((rev) => rev.id === revisionId);
    if (!revision) {
      throw new NotFoundError('NoteRevision', revisionId);
    }
    return this.updateNote({
      noteId,
      expectedVersion: existing.version,
      actor,
      title: revision.title,
      markdown: revision.markdown,
      summary: `Restored revision v${revision.version}`,
    });
  }

  async listComments(noteId: string): Promise<Comment[]> {
    return this.comments.get(noteId) ?? [];
  }

  async addComment(input: Omit<Comment, 'id' | 'createdAt' | 'updatedAt'>): Promise<Comment> {
    const now = new Date().toISOString();
    const comment: Comment = {
      ...input,
      id: createId('cmt'),
      createdAt: now,
      updatedAt: now,
    };
    const list = this.comments.get(comment.noteId) ?? [];
    list.push(comment);
    this.comments.set(comment.noteId, list);
    return comment;
  }

  async listProposals(boardId?: string): Promise<AgentProposal[]> {
    const all = Array.from(this.proposals.values());
    if (!boardId) return all;
    return all.filter((proposal) => this.notes.get(proposal.noteId)?.boardId === boardId);
  }

  async saveProposal(proposal: AgentProposal): Promise<AgentProposal> {
    this.proposals.set(proposal.id, proposal);
    return proposal;
  }

  async listAuditLogs(boardId?: string): Promise<AuditLogEntry[]> {
    return boardId
      ? this.auditLogs.filter((entry) => entry.boardId === boardId)
      : [...this.auditLogs];
  }

  async appendAuditLog(
    entry: Omit<AuditLogEntry, 'id' | 'createdAt'>,
  ): Promise<AuditLogEntry> {
    const log: AuditLogEntry = {
      ...entry,
      id: createId('log'),
      createdAt: new Date().toISOString(),
    };
    this.auditLogs.push(log);
    return log;
  }

  subscribe(boardId: string, listener: (event: DomainEvent) => void): Unsubscribe {
    const set = this.listeners.get(boardId) ?? new Set();
    set.add(listener);
    this.listeners.set(boardId, set);
    return () => {
      set.delete(listener);
      if (set.size === 0) {
        this.listeners.delete(boardId);
      }
    };
  }

  private recordRevision(note: NoteCard, author: ActorRef, summary?: string): void {
    const list = this.revisions.get(note.id) ?? [];
    list.push({
      id: createId('rev'),
      noteId: note.id,
      version: note.version,
      title: note.title,
      markdown: note.markdown,
      author,
      summary,
      createdAt: note.updatedAt,
    });
    this.revisions.set(note.id, list);
  }

  private emit(event: DomainEvent): void {
    const set = this.listeners.get(event.boardId);
    if (!set) return;
    for (const listener of set) {
      listener(event);
    }
  }
}
