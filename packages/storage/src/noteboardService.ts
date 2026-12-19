import type {
  ActorRef,
  AgentProposal,
  AuditLogEntry,
  Board,
  Column,
  Comment,
  DomainEvent,
  HandoffState,
  NoteCard,
  NoteRevision,
  Workspace,
} from '@noteboard/shared';
import { NotFoundError, VersionConflictError } from './errors.js';
import type {
  CreateNoteInput,
  MoveCardInput,
  SearchNotesQuery,
  StorageAdapter,
  StorageCapabilities,
  Unsubscribe,
  UpdateNoteInput,
} from './storageAdapter.js';
import { createId } from './utils.js';

const SYSTEM_ACTOR: ActorRef = {
  id: 'system',
  type: 'human',
  displayName: 'System',
  handle: '@system',
};

export interface AppendAgentBlockInput {
  noteId: string;
  actor: ActorRef;
  heading: string;
  markdown: string;
  handoffState?: HandoffState;
  /** Optional version guard to fail fast on stale agent reads. */
  expectedVersion?: number;
}

/**
 * Transport-agnostic application service orchestrating noteboard operations.
 * Backed strictly by StorageAdapter so it is reused identically by the browser PWA,
 * cloud adapters, apps/mcp-cli, and optional apps/server.
 */
export class NoteboardService {
  private readonly storage: StorageAdapter;
  private readonly serviceListeners = new Map<string, Set<(event: DomainEvent) => void>>();

  constructor(storage: StorageAdapter) {
    this.storage = storage;
  }

  getStorageCapabilities(): StorageCapabilities {
    return this.storage.capabilities;
  }

  listWorkspaces(): Promise<Workspace[]> {
    return this.storage.listWorkspaces();
  }

  listBoards(workspaceId?: string): Promise<Board[]> {
    return this.storage.listBoards(workspaceId);
  }

  async getBoard(boardId: string): Promise<Board> {
    const board = await this.storage.getBoard(boardId);
    if (!board) {
      throw new NotFoundError('Board', boardId);
    }
    return board;
  }

  async saveBoard(board: Board, actor: ActorRef = SYSTEM_ACTOR): Promise<Board> {
    const saved = await this.storage.saveBoard(board);
    this.emitServiceEvent({
      id: createId('evt'),
      type: 'board.updated',
      boardId: saved.id,
      actor,
      payload: saved,
      timestamp: saved.updatedAt,
    });
    return saved;
  }

  async deleteBoard(boardId: string, actor: ActorRef = SYSTEM_ACTOR): Promise<void> {
    await this.storage.deleteBoard(boardId);
    this.emitServiceEvent({
      id: createId('evt'),
      type: 'board.updated',
      boardId,
      actor,
      payload: { boardId, deleted: true },
      timestamp: new Date().toISOString(),
    });
  }

  async reorderColumns(
    boardId: string,
    orderedColumnIds: string[],
    actor: ActorRef = SYSTEM_ACTOR,
  ): Promise<Column[]> {
    const columns = await this.storage.reorderColumns(boardId, orderedColumnIds);
    this.emitServiceEvent({
      id: createId('evt'),
      type: 'board.updated',
      boardId,
      actor,
      payload: { boardId, columns },
      timestamp: new Date().toISOString(),
    });
    return columns;
  }

  searchNotes(query: SearchNotesQuery): Promise<NoteCard[]> {
    return this.storage.searchNotes(query);
  }

  async getNote(noteId: string): Promise<NoteCard> {
    const note = await this.storage.getNote(noteId);
    if (!note) {
      throw new NotFoundError('NoteCard', noteId);
    }
    return note;
  }

  async createNote(input: CreateNoteInput): Promise<NoteCard> {
    const created = await this.storage.createNote(input);
    if (created.assignee?.type === 'agent') {
      this.emitServiceEvent({
        id: createId('evt'),
        type: 'card.assigned_to_agent',
        boardId: created.boardId,
        noteId: created.id,
        actor: input.author,
        payload: created,
        timestamp: created.updatedAt,
      });
    }
    return created;
  }

  /**
   * Updates a note with optimistic concurrency control.
   * Throws VersionConflictError (with the latest NoteCard snapshot) if expectedVersion is stale.
   */
  async updateNote(input: UpdateNoteInput): Promise<NoteCard> {
    const updated = await this.storage.updateNote(input);
    if (input.assignee?.type === 'agent') {
      this.emitServiceEvent({
        id: createId('evt'),
        type: 'card.assigned_to_agent',
        boardId: updated.boardId,
        noteId: updated.id,
        actor: input.actor,
        payload: updated,
        timestamp: updated.updatedAt,
      });
    }
    return updated;
  }

  /**
   * Appends a structured Markdown section attributed to an AI agent without
   * overwriting existing human-written content.
   */
  async appendAgentBlock(input: AppendAgentBlockInput): Promise<NoteCard> {
    const current = await this.getNote(input.noteId);
    if (
      input.expectedVersion !== undefined &&
      current.version !== input.expectedVersion
    ) {
      throw new VersionConflictError(input.expectedVersion, current);
    }

    const modelSuffix = input.actor.modelName ? ` (${input.actor.modelName})` : '';
    const block = [
      '',
      `> **Agent Output — ${input.actor.displayName} ${input.actor.handle}${modelSuffix}**`,
      `> ### ${input.heading}`,
      '',
      input.markdown.trim(),
    ].join('\n');

    return this.storage.updateNote({
      noteId: current.id,
      expectedVersion: input.expectedVersion ?? current.version,
      actor: input.actor,
      markdown: `${current.markdown.trimEnd()}\n${block}\n`,
      handoffState: input.handoffState ?? current.handoffState,
      summary: `Appended agent block: ${input.heading}`,
    });
  }

  moveCard(input: MoveCardInput): Promise<NoteCard> {
    return this.storage.moveCard(input);
  }

  listRevisions(noteId: string): Promise<NoteRevision[]> {
    return this.storage.listRevisions(noteId);
  }

  restoreRevision(noteId: string, revisionId: string, actor: ActorRef): Promise<NoteCard> {
    return this.storage.restoreRevision(noteId, revisionId, actor);
  }

  listComments(noteId: string): Promise<Comment[]> {
    return this.storage.listComments(noteId);
  }

  async addComment(comment: Omit<Comment, 'id' | 'createdAt' | 'updatedAt'>): Promise<Comment> {
    const created = await this.storage.addComment(comment);
    const note = await this.storage.getNote(comment.noteId);
    if (note) {
      this.emitServiceEvent({
        id: createId('evt'),
        type: 'comment.added',
        boardId: note.boardId,
        noteId: note.id,
        actor: created.author,
        payload: created,
        timestamp: created.createdAt,
      });
      if (created.mentions.length > 0) {
        this.emitServiceEvent({
          id: createId('evt'),
          type: 'comment.agent_mentioned',
          boardId: note.boardId,
          noteId: note.id,
          actor: created.author,
          payload: created,
          timestamp: created.createdAt,
        });
      }
    }
    return created;
  }

  listProposals(boardId?: string): Promise<AgentProposal[]> {
    return this.storage.listProposals(boardId);
  }

  saveProposal(proposal: AgentProposal): Promise<AgentProposal> {
    return this.storage.saveProposal(proposal);
  }

  listAuditLogs(boardId?: string): Promise<AuditLogEntry[]> {
    return this.storage.listAuditLogs(boardId);
  }

  subscribe(boardId: string, listener: (event: DomainEvent) => void): Unsubscribe {
    const unsubscribeStorage = this.storage.subscribe(boardId, listener);
    const set = this.serviceListeners.get(boardId) ?? new Set();
    set.add(listener);
    this.serviceListeners.set(boardId, set);

    return () => {
      unsubscribeStorage();
      set.delete(listener);
      if (set.size === 0) {
        this.serviceListeners.delete(boardId);
      }
    };
  }

  private emitServiceEvent(event: DomainEvent): void {
    const set = this.serviceListeners.get(event.boardId);
    if (!set) return;
    for (const listener of set) {
      listener(event);
    }
  }
}
