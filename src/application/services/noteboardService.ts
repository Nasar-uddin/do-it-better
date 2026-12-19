import {
  NotFoundError,
  type ActorRef,
  type AuditLogEntry,
  type Board,
  type Column,
  type Comment,
  type CreateNoteInput,
  type DomainEvent,
  type HandoffState,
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

export interface AppendAgentBlockInput {
  noteId: string;
  actor: ActorRef;
  heading: string;
  markdown: string;
  handoffState?: HandoffState;
}

/**
 * Transport-agnostic application service orchestrating noteboard operations.
 * Reused identically by the React UI and future MCP / REST / CLI transports.
 */
export class NoteboardService {
  private readonly storage: StorageAdapter;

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

  saveBoard(board: Board): Promise<Board> {
    return this.storage.saveBoard(board);
  }

  deleteBoard(boardId: string): Promise<void> {
    return this.storage.deleteBoard(boardId);
  }

  reorderColumns(boardId: string, orderedColumnIds: string[]): Promise<Column[]> {
    return this.storage.reorderColumns(boardId, orderedColumnIds);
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

  createNote(input: CreateNoteInput): Promise<NoteCard> {
    return this.storage.createNote(input);
  }

  updateNote(input: UpdateNoteInput): Promise<NoteCard> {
    return this.storage.updateNote(input);
  }

  /**
   * Appends a structured Markdown section attributed to an AI agent without
   * overwriting existing human-written content.
   */
  async appendAgentBlock(input: AppendAgentBlockInput): Promise<NoteCard> {
    const current = await this.getNote(input.noteId);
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
      expectedVersion: current.version,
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

  addComment(comment: Omit<Comment, 'id' | 'createdAt' | 'updatedAt'>): Promise<Comment> {
    return this.storage.addComment(comment);
  }

  listAuditLogs(boardId?: string): Promise<AuditLogEntry[]> {
    return this.storage.listAuditLogs(boardId);
  }

  subscribe(boardId: string, listener: (event: DomainEvent) => void): Unsubscribe {
    return this.storage.subscribe(boardId, listener);
  }
}
