import { z } from 'zod';
import { ActorRefSchema } from './actor.js';

export const ProposalActionTypeSchema = z.enum([
  'create_note',
  'update_note',
  'append_block',
  'move_card',
]);

export const ProposalStatusSchema = z.enum(['pending', 'approved', 'rejected']);

export const AgentProposalSchema = z.object({
  id: z.string().min(1),
  noteId: z.string().min(1),
  agent: ActorRefSchema,
  actionType: ProposalActionTypeSchema,
  baseVersion: z.number().int().positive(),
  proposedPayload: z.record(z.string(), z.unknown()),
  rationale: z.string(),
  status: ProposalStatusSchema,
  reviewedBy: ActorRefSchema.optional(),
  reviewFeedback: z.string().optional(),
  createdAt: z.string().datetime(),
});

export const CommentSchema = z.object({
  id: z.string().min(1),
  noteId: z.string().min(1),
  parentCommentId: z.string().min(1).optional(),
  author: ActorRefSchema,
  body: z.string().min(1),
  mentions: z.array(z.string().min(1)),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const AuditChannelSchema = z.enum(['web', 'mcp', 'rest', 'repo_sync']);

export const AuditLogEntrySchema = z.object({
  id: z.string().min(1),
  boardId: z.string().min(1).optional(),
  noteId: z.string().min(1).optional(),
  actor: ActorRefSchema,
  action: z.string().min(1),
  channel: AuditChannelSchema,
  summary: z.string(),
  createdAt: z.string().datetime(),
});

export const DomainEventTypeSchema = z.enum([
  'note.created',
  'note.updated',
  'card.moved',
  'card.assigned_to_agent',
  'comment.added',
  'comment.agent_mentioned',
  'proposal.created',
  'proposal.approved',
  'proposal.rejected',
  'board.updated',
]);

/** Canonical real-time / SSE event envelope. */
export const DomainEventSchema = z.object({
  id: z.string().min(1),
  type: DomainEventTypeSchema,
  boardId: z.string().min(1),
  noteId: z.string().min(1).optional(),
  actor: ActorRefSchema,
  payload: z.unknown(),
  timestamp: z.string().datetime(),
});

export type ProposalActionType = z.infer<typeof ProposalActionTypeSchema>;
export type ProposalStatus = z.infer<typeof ProposalStatusSchema>;
export type AgentProposal = z.infer<typeof AgentProposalSchema>;
export type Comment = z.infer<typeof CommentSchema>;
export type AuditChannel = z.infer<typeof AuditChannelSchema>;
export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>;
export type DomainEventType = z.infer<typeof DomainEventTypeSchema>;

export interface DomainEvent<TPayload = unknown> {
  id: string;
  type: DomainEventType;
  boardId: string;
  noteId?: string;
  actor: z.infer<typeof ActorRefSchema>;
  payload: TPayload;
  timestamp: string;
}
