import type { ActorRef } from './actor.ts';

export type Audience = 'human' | 'agent' | 'shared';

export type HandoffState =
  | 'none'
  | 'needs_agent'
  | 'agent_working'
  | 'needs_human_review'
  | 'blocked'
  | 'approved';

export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export interface RelatedFileRef {
  path: string;
  startLine?: number;
  endLine?: number;
}

/** Populated only on boards with kind === 'coding_project'. */
export interface CardCodeContext {
  branch?: string;
  relatedFiles?: RelatedFileRef[];
  commitShas?: string[];
  prUrl?: string;
  verificationCommand?: string;
  verificationStatus?: 'untested' | 'passing' | 'failing';
}

export interface CardClaim {
  agentId: string;
  expiresAt: string;
}

export interface NoteCard {
  id: string;
  boardId: string;
  columnId: string;
  order: number;
  title: string;
  markdown: string;
  version: number;
  author: ActorRef;
  assignee?: ActorRef;
  audience: Audience;
  handoffState: HandoffState;
  priority: Priority;
  tags: string[];
  claimedBy?: CardClaim;
  linkedNoteIds: string[];
  codeContext?: CardCodeContext;
  createdAt: string;
  updatedAt: string;
}

export interface NoteRevision {
  id: string;
  noteId: string;
  version: number;
  title: string;
  markdown: string;
  author: ActorRef;
  summary?: string;
  createdAt: string;
}
