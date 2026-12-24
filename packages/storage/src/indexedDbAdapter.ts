import type {
  ActorRef,
  AgentProposal,
  AuditLogEntry,
  Board,
  Column,
  Comment,
  DomainEvent,
  NoteCard,
  NoteRevision,
  Workspace,
} from '@noteboard/shared';
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { NotFoundError, VersionConflictError } from './errors.js';
import type {
  CreateNoteInput,
  MoveCardInput,
  SearchNotesQuery,
  SeedDataset,
  StorageAdapter,
  StorageCapabilities,
  Unsubscribe,
  UpdateNoteInput,
} from './storageAdapter.js';
import { createId, matchesNoteQuery, sortAndLimitNotes } from './utils.js';

const DEFAULT_DB_NAME = 'noteboard';
const DB_VERSION = 1;

interface NoteboardDbSchema extends DBSchema {
  workspaces: {
    key: string;
    value: Workspace;
  };
  boards: {
    key: string;
    value: Board;
    indexes: { 'by-workspace': string };
  };
  notes: {
    key: string;
    value: NoteCard;
    indexes: {
      'by-board': string;
      'by-column': string;
    };
  };
  revisions: {
    key: string;
    value: NoteRevision;
    indexes: { 'by-note': string };
  };
  comments: {
    key: string;
    value: Comment;
    indexes: { 'by-note': string };
  };
  proposals: {
    key: string;
    value: AgentProposal;
    indexes: { 'by-note': string };
  };
  auditLogs: {
    key: string;
    value: AuditLogEntry;
    indexes: { 'by-board': string };
  };
}

interface BroadcastMessage {
  sourceId: string;
  event: DomainEvent;
}

export interface IndexedDbAdapterOptions {
  /** IndexedDB database name. Defaults to "noteboard". */
  dbName?: string;
  /** Optional BroadcastChannel name. Defaults to "noteboard:<dbName>". */
  channelName?: string;
  /** Seed data inserted once when the database contains no workspaces or boards. */
  seed?: SeedDataset;
}

/**
 * Zero-config browser IndexedDB StorageAdapter with BroadcastChannel cross-tab sync.
 * Enables full local persistence with no backend server required.
 */
export class IndexedDbAdapter implements StorageAdapter {
  readonly capabilities: StorageCapabilities = {
    providerId: 'indexeddb',
    label: 'Browser IndexedDB (Local)',
    mode: 'local',
    supportsRealtime: true,
    supportsFullTextSearch: false,
    supportsMultiUser: false,
    requiresAuth: false,
  };

  private readonly dbName: string;
  private readonly channelName: string;
  private readonly seed?: SeedDataset;
  private readonly instanceId = createId('tab');
  private readonly listeners = new Map<string, Set<(event: DomainEvent) => void>>();
  private dbPromise: Promise<IDBPDatabase<NoteboardDbSchema>> | null = null;
  private channel: BroadcastChannel | null = null;

  constructor(options: IndexedDbAdapterOptions = {}) {
    this.dbName = options.dbName ?? DEFAULT_DB_NAME;
    this.channelName = options.channelName ?? `noteboard:${this.dbName}`;
    this.seed = options.seed;
    this.channel = this.createBroadcastChannel();
  }

  async listWorkspaces(): Promise<Workspace[]> {
    const db = await this.getDb();
    return db.getAll('workspaces');
  }

  async listBoards(workspaceId?: string): Promise<Board[]> {
    const db = await this.getDb();
    if (workspaceId) {
      return db.getAllFromIndex('boards', 'by-workspace', workspaceId);
    }
    return db.getAll('boards');
  }

  async getBoard(boardId: string): Promise<Board | null> {
    const db = await this.getDb();
    return (await db.get('boards', boardId)) ?? null;
  }

  async saveBoard(board: Board): Promise<Board> {
    const db = await this.getDb();
    const updated: Board = { ...board, updatedAt: new Date().toISOString() };
    await db.put('boards', updated);
    return updated;
  }

  async deleteBoard(boardId: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(['boards', 'notes'], 'readwrite');
    await tx.objectStore('boards').delete(boardId);
    const noteStore = tx.objectStore('notes');
    const boardNotes = await noteStore.index('by-board').getAllKeys(boardId);
    for (const noteId of boardNotes) {
      await noteStore.delete(noteId);
    }
    await tx.done;
  }

  async reorderColumns(boardId: string, orderedColumnIds: string[]): Promise<Column[]> {
    const db = await this.getDb();
    const tx = db.transaction('boards', 'readwrite');
    const board = await tx.store.get(boardId);
    if (!board) {
      tx.abort();
      await tx.done.catch(() => undefined);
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
    await tx.store.put(updatedBoard);
    await tx.done;
    return reordered;
  }

  async searchNotes(params: SearchNotesQuery): Promise<NoteCard[]> {
    const db = await this.getDb();
    const candidates = params.boardId
      ? await db.getAllFromIndex('notes', 'by-board', params.boardId)
      : params.columnId
        ? await db.getAllFromIndex('notes', 'by-column', params.columnId)
        : await db.getAll('notes');

    const filtered = candidates.filter((note) => matchesNoteQuery(note, params));
    return sortAndLimitNotes(filtered, params.limit);
  }

  async getNote(noteId: string): Promise<NoteCard | null> {
    const db = await this.getDb();
    return (await db.get('notes', noteId)) ?? null;
  }

  async createNote(input: CreateNoteInput): Promise<NoteCard> {
    const db = await this.getDb();
    const now = new Date().toISOString();
    const tx = db.transaction(['notes', 'revisions', 'auditLogs'], 'readwrite');
    const noteStore = tx.objectStore('notes');
    const boardNotes = await noteStore.index('by-board').getAll(input.boardId);
    const siblingCount = boardNotes.filter((n) => n.columnId === input.columnId).length;

    const note: NoteCard = {
      id: createId('note'),
      boardId: input.boardId,
      columnId: input.columnId,
      order: siblingCount,
      title: input.title,
      markdown: input.markdown,
      version: 1,
      author: input.author,
      assignee: input.assignee,
      audience: input.audience,
      handoffState: input.handoffState ?? 'none',
      priority: input.priority ?? 'medium',
      color: input.color,
      tags: input.tags ?? [],
      customFields: input.customFields,
      linkedNoteIds: [],
      codeContext: input.codeContext,
      createdAt: now,
      updatedAt: now,
    };

    const revision: NoteRevision = {
      id: createId('rev'),
      noteId: note.id,
      version: note.version,
      title: note.title,
      markdown: note.markdown,
      author: input.author,
      summary: 'Created note',
      createdAt: now,
    };

    const auditLog: AuditLogEntry = {
      id: createId('log'),
      boardId: note.boardId,
      noteId: note.id,
      actor: input.author,
      action: 'note.created',
      channel: input.channel ?? 'web',
      summary: `Created "${note.title}"`,
      createdAt: now,
    };

    await noteStore.put(note);
    await tx.objectStore('revisions').put(revision);
    await tx.objectStore('auditLogs').put(auditLog);
    await tx.done;

    this.publishEvent({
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
    const db = await this.getDb();
    const tx = db.transaction(['notes', 'revisions', 'auditLogs'], 'readwrite');
    const noteStore = tx.objectStore('notes');
    const existing = await noteStore.get(input.noteId);

    if (!existing) {
      tx.abort();
      await tx.done.catch(() => undefined);
      throw new NotFoundError('NoteCard', input.noteId);
    }

    if (existing.version !== input.expectedVersion) {
      tx.abort();
      await tx.done.catch(() => undefined);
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
      color:
        input.color === null
          ? undefined
          : input.color !== undefined
            ? input.color
            : existing.color,
      tags: input.tags ?? existing.tags,
      customFields:
        input.customFields !== undefined
          ? input.customFields
          : existing.customFields,
      codeContext: input.codeContext !== undefined ? input.codeContext : existing.codeContext,
      version: existing.version + 1,
      updatedAt: now,
    };

    const revision: NoteRevision = {
      id: createId('rev'),
      noteId: updated.id,
      version: updated.version,
      title: updated.title,
      markdown: updated.markdown,
      author: input.actor,
      summary: input.summary,
      createdAt: now,
    };

    const auditLog: AuditLogEntry = {
      id: createId('log'),
      boardId: updated.boardId,
      noteId: updated.id,
      actor: input.actor,
      action: 'note.updated',
      channel: input.channel ?? 'web',
      summary: input.summary ?? `Updated "${updated.title}" to v${updated.version}`,
      createdAt: now,
    };

    await noteStore.put(updated);
    await tx.objectStore('revisions').put(revision);
    await tx.objectStore('auditLogs').put(auditLog);
    await tx.done;

    this.publishEvent({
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
    const db = await this.getDb();
    const tx = db.transaction(['notes', 'boards', 'auditLogs'], 'readwrite');
    const noteStore = tx.objectStore('notes');
    const existing = await noteStore.get(input.noteId);

    if (!existing) {
      tx.abort();
      await tx.done.catch(() => undefined);
      throw new NotFoundError('NoteCard', input.noteId);
    }

    const board = await tx.objectStore('boards').get(existing.boardId);
    const targetColumn = board?.columns.find((col) => col.id === input.targetColumnId);
    if (!targetColumn) {
      tx.abort();
      await tx.done.catch(() => undefined);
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

    const auditLog: AuditLogEntry = {
      id: createId('log'),
      boardId: updated.boardId,
      noteId: updated.id,
      actor: input.actor,
      action: 'card.moved',
      channel: input.channel ?? 'web',
      summary: input.handoffNote ?? `Moved "${updated.title}" to "${targetColumn.title}"`,
      createdAt: now,
    };

    await noteStore.put(updated);
    await tx.objectStore('auditLogs').put(auditLog);
    await tx.done;

    this.publishEvent({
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
    const db = await this.getDb();
    const revisions = await db.getAllFromIndex('revisions', 'by-note', noteId);
    return revisions.sort((a, b) => a.version - b.version);
  }

  async restoreRevision(
    noteId: string,
    revisionId: string,
    actor: ActorRef,
  ): Promise<NoteCard> {
    const db = await this.getDb();
    const existing = await db.get('notes', noteId);
    if (!existing) {
      throw new NotFoundError('NoteCard', noteId);
    }
    const revision = await db.get('revisions', revisionId);
    if (!revision || revision.noteId !== noteId) {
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
    const db = await this.getDb();
    const comments = await db.getAllFromIndex('comments', 'by-note', noteId);
    return comments.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async addComment(input: Omit<Comment, 'id' | 'createdAt' | 'updatedAt'>): Promise<Comment> {
    const db = await this.getDb();
    const now = new Date().toISOString();
    const comment: Comment = {
      ...input,
      id: createId('cmt'),
      createdAt: now,
      updatedAt: now,
    };
    await db.put('comments', comment);
    return comment;
  }

  async listProposals(boardId?: string): Promise<AgentProposal[]> {
    const db = await this.getDb();
    const proposals = await db.getAll('proposals');
    if (!boardId) {
      return proposals;
    }
    const boardNoteIds = new Set(
      (await db.getAllFromIndex('notes', 'by-board', boardId)).map((note) => note.id),
    );
    return proposals.filter((proposal) => boardNoteIds.has(proposal.noteId));
  }

  async saveProposal(proposal: AgentProposal): Promise<AgentProposal> {
    const db = await this.getDb();
    await db.put('proposals', proposal);
    return proposal;
  }

  async listAuditLogs(boardId?: string): Promise<AuditLogEntry[]> {
    const db = await this.getDb();
    const logs = boardId
      ? await db.getAllFromIndex('auditLogs', 'by-board', boardId)
      : await db.getAll('auditLogs');
    return logs.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async appendAuditLog(
    entry: Omit<AuditLogEntry, 'id' | 'createdAt'>,
  ): Promise<AuditLogEntry> {
    const db = await this.getDb();
    const log: AuditLogEntry = {
      ...entry,
      id: createId('log'),
      createdAt: new Date().toISOString(),
    };
    await db.put('auditLogs', log);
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

  async close(): Promise<void> {
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
    if (this.dbPromise) {
      const db = await this.dbPromise;
      db.close();
      this.dbPromise = null;
    }
    this.listeners.clear();
  }

  private getDb(): Promise<IDBPDatabase<NoteboardDbSchema>> {
    if (!this.dbPromise) {
      this.dbPromise = this.initDb();
    }
    return this.dbPromise;
  }

  private async initDb(): Promise<IDBPDatabase<NoteboardDbSchema>> {
    const db = await openDB<NoteboardDbSchema>(this.dbName, DB_VERSION, {
      upgrade(database) {
        if (!database.objectStoreNames.contains('workspaces')) {
          database.createObjectStore('workspaces', { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains('boards')) {
          const boards = database.createObjectStore('boards', { keyPath: 'id' });
          boards.createIndex('by-workspace', 'workspaceId');
        }
        if (!database.objectStoreNames.contains('notes')) {
          const notes = database.createObjectStore('notes', { keyPath: 'id' });
          notes.createIndex('by-board', 'boardId');
          notes.createIndex('by-column', 'columnId');
        }
        if (!database.objectStoreNames.contains('revisions')) {
          const revisions = database.createObjectStore('revisions', { keyPath: 'id' });
          revisions.createIndex('by-note', 'noteId');
        }
        if (!database.objectStoreNames.contains('comments')) {
          const comments = database.createObjectStore('comments', { keyPath: 'id' });
          comments.createIndex('by-note', 'noteId');
        }
        if (!database.objectStoreNames.contains('proposals')) {
          const proposals = database.createObjectStore('proposals', { keyPath: 'id' });
          proposals.createIndex('by-note', 'noteId');
        }
        if (!database.objectStoreNames.contains('auditLogs')) {
          const auditLogs = database.createObjectStore('auditLogs', { keyPath: 'id' });
          auditLogs.createIndex('by-board', 'boardId');
        }
      },
    });

    if (this.seed) {
      await this.seedIfEmpty(db, this.seed);
    }

    return db;
  }

  private async seedIfEmpty(db: IDBPDatabase<NoteboardDbSchema>, seed: SeedDataset): Promise<void> {
    const tx = db.transaction(
      ['workspaces', 'boards', 'notes', 'revisions'],
      'readwrite',
    );
    const workspaceCount = await tx.objectStore('workspaces').count();
    const boardCount = await tx.objectStore('boards').count();

    if (workspaceCount === 0 && boardCount === 0) {
      for (const workspace of seed.workspaces) {
        await tx.objectStore('workspaces').put(workspace);
      }
      for (const board of seed.boards) {
        await tx.objectStore('boards').put(board);
      }
      for (const note of seed.notes) {
        await tx.objectStore('notes').put(note);
        await tx.objectStore('revisions').put({
          id: createId('rev'),
          noteId: note.id,
          version: note.version,
          title: note.title,
          markdown: note.markdown,
          author: note.author,
          summary: 'Initial seed',
          createdAt: note.updatedAt,
        });
      }
    }

    await tx.done;
  }

  private createBroadcastChannel(): BroadcastChannel | null {
    if (typeof BroadcastChannel === 'undefined') {
      return null;
    }
    const channel = new BroadcastChannel(this.channelName);
    channel.addEventListener('message', (event: MessageEvent<BroadcastMessage>) => {
      const data = event.data;
      if (!data || data.sourceId === this.instanceId || !data.event) {
        return;
      }
      this.emitLocal(data.event);
    });
    return channel;
  }

  private publishEvent(event: DomainEvent): void {
    this.emitLocal(event);
    if (this.channel) {
      const message: BroadcastMessage = { sourceId: this.instanceId, event };
      this.channel.postMessage(message);
    }
  }

  private emitLocal(event: DomainEvent): void {
    const set = this.listeners.get(event.boardId);
    if (!set) return;
    for (const listener of set) {
      listener(event);
    }
  }
}
