import type {
  ActorRef,
  AgentProposal,
  Audience,
  AuditChannel,
  AuditLogEntry,
  Board,
  CardCodeContext,
  Column,
  Comment,
  CustomFieldsMap,
  DomainEvent,
  HandoffState,
  NoteCard,
  NoteRevision,
  Priority,
  Workspace,
} from '@noteboard/shared';

export type StorageMode = 'local' | 'cloud';

export interface StorageCapabilities {
  providerId: string;
  label: string;
  mode: StorageMode;
  supportsRealtime: boolean;
  supportsFullTextSearch: boolean;
  supportsMultiUser: boolean;
  requiresAuth: boolean;
}

export interface SearchNotesQuery {
  boardId?: string;
  columnId?: string;
  query?: string;
  assigneeId?: string;
  audience?: Audience;
  tags?: string[];
  limit?: number;
}

export interface CreateNoteInput {
  boardId: string;
  columnId: string;
  title: string;
  markdown: string;
  author: ActorRef;
  assignee?: ActorRef;
  audience: Audience;
  handoffState?: HandoffState;
  priority?: Priority;
  color?: string;
  tags?: string[];
  customFields?: CustomFieldsMap;
  codeContext?: CardCodeContext;
  channel?: AuditChannel;
}

export interface UpdateNoteInput {
  noteId: string;
  expectedVersion: number;
  actor: ActorRef;
  title?: string;
  markdown?: string;
  assignee?: ActorRef;
  audience?: Audience;
  handoffState?: HandoffState;
  priority?: Priority;
  color?: string | null;
  tags?: string[];
  customFields?: CustomFieldsMap;
  codeContext?: CardCodeContext;
  summary?: string;
  channel?: AuditChannel;
}

export interface MoveCardInput {
  noteId: string;
  targetColumnId: string;
  position?: number;
  actor: ActorRef;
  handoffNote?: string;
  channel?: AuditChannel;
}

export interface SeedDataset {
  workspaces: Workspace[];
  boards: Board[];
  notes: NoteCard[];
}

export type Unsubscribe = () => void;

/**
 * Canonical persistence port implemented by all storage backends
 * (IndexedDB, Google Drive, Firebase Firestore, Local JSON, SQLite, REST).
 */
export interface StorageAdapter {
  readonly capabilities: StorageCapabilities;

  // Workspaces, boards & columns
  listWorkspaces(): Promise<Workspace[]>;
  listBoards(workspaceId?: string): Promise<Board[]>;
  getBoard(boardId: string): Promise<Board | null>;
  saveBoard(board: Board): Promise<Board>;
  deleteBoard(boardId: string): Promise<void>;
  reorderColumns(boardId: string, orderedColumnIds: string[]): Promise<Column[]>;

  // Notes & revisions
  searchNotes(params: SearchNotesQuery): Promise<NoteCard[]>;
  getNote(noteId: string): Promise<NoteCard | null>;
  createNote(input: CreateNoteInput): Promise<NoteCard>;
  updateNote(input: UpdateNoteInput): Promise<NoteCard>;
  moveCard(input: MoveCardInput): Promise<NoteCard>;
  listRevisions(noteId: string): Promise<NoteRevision[]>;
  restoreRevision(noteId: string, revisionId: string, actor: ActorRef): Promise<NoteCard>;

  // Collaboration & governance
  listComments(noteId: string): Promise<Comment[]>;
  addComment(comment: Omit<Comment, 'id' | 'createdAt' | 'updatedAt'>): Promise<Comment>;
  listProposals(boardId?: string): Promise<AgentProposal[]>;
  saveProposal(proposal: AgentProposal): Promise<AgentProposal>;
  listAuditLogs(boardId?: string): Promise<AuditLogEntry[]>;
  appendAuditLog(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): Promise<AuditLogEntry>;

  // Real-time / cross-tab subscription
  subscribe(boardId: string, listener: (event: DomainEvent) => void): Unsubscribe;
}
