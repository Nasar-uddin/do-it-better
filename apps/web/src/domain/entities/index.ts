/**
 * Canonical domain types are defined with Zod schemas in @noteboard/shared.
 * Re-exported here so apps/web keeps its clean architecture layer boundary.
 */
export type {
  ActorRef,
  ActorType,
  AgentActionScope,
  AgentPermissionProfile,
  AgentProfile,
  AgentProposal,
  Audience,
  AuditChannel,
  AuditLogEntry,
  Board,
  BoardKind,
  CardClaim,
  CardCodeContext,
  Column,
  Comment,
  DomainEvent,
  DomainEventType,
  HandoffState,
  NoteCard,
  NoteRevision,
  Priority,
  ProjectSpace,
  ProposalActionType,
  ProposalStatus,
  RelatedFileRef,
  VerificationStatus,
  Workspace,
} from '@noteboard/shared';
