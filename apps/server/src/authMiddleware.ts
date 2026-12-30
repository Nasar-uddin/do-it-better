import type { ServerResponse } from 'node:http';
import type {
  ActorRef,
  AgentActionScope,
  AuditChannel,
  AuditLogEntry,
} from '@noteboard/shared';
import type { AgentRegistry, AuthenticatedAgent } from './agentRegistry.js';
import type { AgentRateLimiter } from './rateLimiter.js';

export interface AuthRequirement {
  requiredScope?: AgentActionScope;
  workspaceId?: string;
  boardId?: string;
  /** Allows bypassing the global/per-agent pause check (e.g. read-only health/status). */
  allowWhenPaused?: boolean;
}

export interface AuthRequestLike {
  headers: Record<string, string | string[] | undefined>;
}

export interface AuthSuccess {
  ok: true;
  auth: AuthenticatedAgent;
  actor: ActorRef;
  rateLimitRemaining: number;
}

export interface AuthFailure {
  ok: false;
  status: 401 | 403 | 429;
  error: 'unauthorized' | 'forbidden' | 'paused' | 'rate_limited';
  message: string;
  headers?: Record<string, string>;
}

export type AuthResult = AuthSuccess | AuthFailure;

export interface MutationAuditInput {
  action: string;
  channel: AuditChannel;
  summary: string;
  boardId?: string;
  noteId?: string;
}

function readAuthorizationHeader(
  headers: Record<string, string | string[] | undefined>,
): string | undefined {
  const direct = headers.authorization ?? headers.Authorization;
  if (typeof direct === 'string') {
    return direct;
  }
  if (Array.isArray(direct)) {
    return direct[0];
  }
  return undefined;
}

function extractBearerToken(header: string | undefined): string | null {
  if (!header) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

/** Converts an authenticated agent into the canonical ActorRef used in audit logs and mutations. */
export function toAgentActorRef(auth: AuthenticatedAgent): ActorRef {
  return {
    id: auth.agent.agentId,
    type: 'agent',
    displayName: auth.agent.displayName,
    handle: auth.agent.handle,
    modelName: auth.agent.modelName,
  };
}

/**
 * Validates Bearer token authentication, global/per-agent kill switch,
 * workspace/board/action scopes, and per-agent rate limiting.
 */
export function authenticateBearerRequest(
  registry: AgentRegistry,
  rateLimiter: AgentRateLimiter,
  request: AuthRequestLike,
  requirement: AuthRequirement = {},
): AuthResult {
  const rawToken = extractBearerToken(readAuthorizationHeader(request.headers));
  if (!rawToken) {
    return {
      ok: false,
      status: 401,
      error: 'unauthorized',
      message: 'Missing or malformed Bearer token',
    };
  }

  const auth = registry.authenticateToken(rawToken);
  if (!auth) {
    return {
      ok: false,
      status: 401,
      error: 'unauthorized',
      message: 'Invalid, expired, or revoked agent token',
    };
  }

  if (!requirement.allowWhenPaused) {
    if (registry.isGlobalPaused()) {
      return {
        ok: false,
        status: 403,
        error: 'paused',
        message: 'All agents are currently paused by workspace kill switch',
      };
    }
    if (auth.agent.paused) {
      return {
        ok: false,
        status: 403,
        error: 'paused',
        message: `Agent ${auth.agent.handle} is currently paused`,
      };
    }
  }

  if (
    requirement.requiredScope &&
    !auth.token.scopes.includes(requirement.requiredScope)
  ) {
    return {
      ok: false,
      status: 403,
      error: 'forbidden',
      message: `Missing required scope: ${requirement.requiredScope}`,
    };
  }

  if (
    requirement.workspaceId &&
    !auth.token.allowedWorkspaceIds.includes(requirement.workspaceId)
  ) {
    return {
      ok: false,
      status: 403,
      error: 'forbidden',
      message: `Token does not grant access to workspace: ${requirement.workspaceId}`,
    };
  }

  if (requirement.boardId) {
    const tokenBoards = auth.token.allowedBoardIds;
    const agentBoards = auth.agent.permissionProfile.allowedBoardIds;
    const deniedByToken = tokenBoards && !tokenBoards.includes(requirement.boardId);
    const deniedByAgent = agentBoards && !agentBoards.includes(requirement.boardId);
    if (deniedByToken || deniedByAgent) {
      return {
        ok: false,
        status: 403,
        error: 'forbidden',
        message: `Token does not grant access to board: ${requirement.boardId}`,
      };
    }
  }

  const rateResult = rateLimiter.check(
    auth.agent.agentId,
    auth.agent.permissionProfile.rateLimitPerMinute,
  );
  if (!rateResult.allowed) {
    return {
      ok: false,
      status: 429,
      error: 'rate_limited',
      message: `Rate limit exceeded for agent ${auth.agent.handle}`,
      headers: {
        'Retry-After': String(rateResult.retryAfterSeconds),
      },
    };
  }

  return {
    ok: true,
    auth,
    actor: toAgentActorRef(auth),
    rateLimitRemaining: rateResult.remaining,
  };
}

/** Writes an audit log entry carrying actorType, modelName, and channel for any mutation. */
export function recordMutationAudit(
  registry: AgentRegistry,
  auth: AuthenticatedAgent,
  input: MutationAuditInput,
): AuditLogEntry {
  return registry.appendAuditLog({
    boardId: input.boardId,
    noteId: input.noteId,
    actor: toAgentActorRef(auth),
    action: input.action,
    channel: input.channel,
    summary: input.summary,
  });
}

/** Helper to write a JSON error response for Node HTTP / MCP handlers. */
export function sendAuthError(res: ServerResponse, failure: AuthFailure): void {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    ...(failure.headers ?? {}),
  };
  res.writeHead(failure.status, headers);
  res.end(
    JSON.stringify({
      error: failure.error,
      message: failure.message,
    }),
  );
}
