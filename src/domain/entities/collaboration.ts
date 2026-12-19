import type { ActorRef } from './actor.ts';

export type ProposalActionType =
  | 'create_note'
  | 'update_note'
  | 'append_block'
  | 'move_card';

export type ProposalStatus = 'pending' | 'approved' | 'rejected';

export interface AgentProposal {
  id: string;
  noteId: string;
  agent: ActorRef;
  actionType: ProposalActionType;
  baseVersion: number;
  proposedPayload: Record<string, unknown>;
  rationale: string;
  status: ProposalStatus;
  reviewedBy?: ActorRef;
  reviewFeedback?: string;
  createdAt: string;
}

export interface Comment {
  id: string;
  noteId: string;
  parentCommentId?: string;
  author: ActorRef;
  body: string;
  mentions: string[];
  createdAt: string;
  updatedAt: string;
}

export type AuditChannel = 'web' | 'mcp' | 'rest' | 'repo_sync';

export interface AuditLogEntry {
  id: string;
  boardId?: string;
  noteId?: string;
  actor: ActorRef;
  action: string;
  channel: AuditChannel;
  summary: string;
  createdAt: string;
}

export type DomainEventType =
  | 'note.created'
  | 'note.updated'
  | 'card.moved'
  | 'card.assigned_to_agent'
  | 'comment.added'
  | 'comment.agent_mentioned'
  | 'proposal.created'
  | 'proposal.approved'
  | 'proposal.rejected'
  | 'board.updated';

export interface DomainEvent<TPayload = unknown> {
  id: string;
  type: DomainEventType;
  boardId: string;
  noteId?: string;
  actor: ActorRef;
  payload: TPayload;
  timestamp: string;
}
