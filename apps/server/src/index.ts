import type { Board, NoteCard } from '@noteboard/shared';

/**
 * @noteboard/server — optional self-hosted REST API, SSE hub, and HTTP MCP server (Phase 3).
 */
export const SERVER_PACKAGE_VERSION = '0.1.0';
export type { Board, NoteCard };

export { openServerDatabase, type ServerDatabase } from './db.js';
export {
  generateAgentToken,
  hashToken,
  verifyTokenHash,
  type GeneratedToken,
} from './tokens.js';
export {
  AgentRegistry,
  type AgentTokenRecord,
  type AppendAuditLogInput,
  type AuditLogFilter,
  type AuthenticatedAgent,
  type CreateAgentInput,
  type IssuedAgentToken,
  type IssueTokenInput,
  type UpdateAgentInput,
} from './agentRegistry.js';
export { AgentRateLimiter, type RateLimitResult } from './rateLimiter.js';
export {
  authenticateBearerRequest,
  recordMutationAudit,
  sendAuthError,
  toAgentActorRef,
  type AuthFailure,
  type AuthRequestLike,
  type AuthRequirement,
  type AuthResult,
  type AuthSuccess,
  type MutationAuditInput,
} from './authMiddleware.js';
