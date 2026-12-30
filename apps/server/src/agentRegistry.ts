import { randomUUID } from 'node:crypto';
import {
  AgentActionScopeSchema,
  AgentPermissionProfileSchema,
  AgentProfileSchema,
  AuditChannelSchema,
  AuditLogEntrySchema,
  type ActorRef,
  type ActorType,
  type AgentActionScope,
  type AgentPermissionProfile,
  type AgentProfile,
  type AuditChannel,
  type AuditLogEntry,
} from '@noteboard/shared';
import type { ServerDatabase } from './db.js';
import { generateAgentToken, hashToken, verifyTokenHash } from './tokens.js';

const GLOBAL_PAUSE_KEY = 'agents_paused';

export interface CreateAgentInput {
  agentId?: string;
  displayName: string;
  handle: string;
  modelProvider?: string;
  modelName?: string;
  capabilities?: string[];
  permissionProfile: AgentPermissionProfile;
  paused?: boolean;
}

export interface UpdateAgentInput {
  displayName?: string;
  modelProvider?: string | null;
  modelName?: string | null;
  capabilities?: string[];
  permissionProfile?: AgentPermissionProfile;
  paused?: boolean;
}

export interface IssueTokenInput {
  agentId: string;
  label: string;
  scopes: AgentActionScope[];
  allowedWorkspaceIds: string[];
  allowedBoardIds?: string[];
  expiresAt?: string;
}

/** Public token metadata — never exposes tokenHash or raw secret. */
export interface AgentTokenRecord {
  tokenId: string;
  agentId: string;
  label: string;
  tokenPrefix: string;
  scopes: AgentActionScope[];
  allowedWorkspaceIds: string[];
  allowedBoardIds?: string[];
  expiresAt?: string;
  revokedAt?: string;
  lastUsedAt?: string;
  createdAt: string;
}

export interface IssuedAgentToken {
  token: AgentTokenRecord;
  /** Shown once on creation; never stored in plaintext. */
  plainToken: string;
}

export interface AuthenticatedAgent {
  agent: AgentProfile;
  token: AgentTokenRecord;
}

export interface AppendAuditLogInput {
  boardId?: string;
  noteId?: string;
  actor: ActorRef;
  action: string;
  channel: AuditChannel;
  summary: string;
}

export interface AuditLogFilter {
  boardId?: string;
  noteId?: string;
  actorId?: string;
  actorType?: ActorType;
  channel?: AuditChannel;
  limit?: number;
}

interface AgentRow {
  agent_id: string;
  display_name: string;
  handle: string;
  model_provider: string | null;
  model_name: string | null;
  capabilities_json: string;
  permission_profile_json: string;
  paused: number;
  created_at: string;
  updated_at: string;
}

interface AgentTokenRow {
  token_id: string;
  agent_id: string;
  label: string;
  token_hash: string;
  token_prefix: string;
  scopes_json: string;
  allowed_workspace_ids_json: string;
  allowed_board_ids_json: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  last_used_at: string | null;
  created_at: string;
}

interface AuditLogRow {
  id: string;
  board_id: string | null;
  note_id: string | null;
  actor_id: string;
  actor_type: string;
  actor_display_name: string;
  actor_handle: string;
  model_name: string | null;
  action: string;
  channel: string;
  summary: string;
  created_at: string;
}

function rowToAgent(row: AgentRow): AgentProfile {
  return AgentProfileSchema.parse({
    agentId: row.agent_id,
    displayName: row.display_name,
    handle: row.handle,
    modelProvider: row.model_provider ?? undefined,
    modelName: row.model_name ?? undefined,
    capabilities: JSON.parse(row.capabilities_json) as string[],
    permissionProfile: AgentPermissionProfileSchema.parse(
      JSON.parse(row.permission_profile_json),
    ),
    paused: row.paused === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

function rowToToken(row: AgentTokenRow): AgentTokenRecord {
  const scopes = (JSON.parse(row.scopes_json) as unknown[]).map((s) =>
    AgentActionScopeSchema.parse(s),
  );
  const allowedWorkspaceIds = JSON.parse(row.allowed_workspace_ids_json) as string[];
  const allowedBoardIds = row.allowed_board_ids_json
    ? (JSON.parse(row.allowed_board_ids_json) as string[])
    : undefined;

  return {
    tokenId: row.token_id,
    agentId: row.agent_id,
    label: row.label,
    tokenPrefix: row.token_prefix,
    scopes,
    allowedWorkspaceIds,
    allowedBoardIds,
    expiresAt: row.expires_at ?? undefined,
    revokedAt: row.revoked_at ?? undefined,
    lastUsedAt: row.last_used_at ?? undefined,
    createdAt: row.created_at,
  };
}

function rowToAuditLog(row: AuditLogRow): AuditLogEntry {
  return AuditLogEntrySchema.parse({
    id: row.id,
    boardId: row.board_id ?? undefined,
    noteId: row.note_id ?? undefined,
    actor: {
      id: row.actor_id,
      type: row.actor_type,
      displayName: row.actor_display_name,
      handle: row.actor_handle,
      modelName: row.model_name ?? undefined,
    },
    action: row.action,
    channel: row.channel,
    summary: row.summary,
    createdAt: row.created_at,
  });
}

/**
 * SQLite-backed registry for AI agents, SHA-256 hashed scoped tokens,
 * global/per-agent pause kill switches, and immutable audit logs.
 */
export class AgentRegistry {
  private readonly db: ServerDatabase;
  private readonly now: () => Date;

  constructor(db: ServerDatabase, now: () => Date = () => new Date()) {
    this.db = db;
    this.now = now;
  }

  // ---- Global kill switch ----

  isGlobalPaused(): boolean {
    const row = this.db
      .prepare('SELECT value FROM server_settings WHERE key = ?')
      .get(GLOBAL_PAUSE_KEY) as { value: string } | undefined;
    return row?.value === 'true';
  }

  setGlobalPaused(paused: boolean): boolean {
    const updatedAt = this.now().toISOString();
    this.db
      .prepare(
        `INSERT INTO server_settings (key, value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      )
      .run(GLOBAL_PAUSE_KEY, paused ? 'true' : 'false', updatedAt);
    return paused;
  }

  // ---- Agents ----

  createAgent(input: CreateAgentInput): AgentProfile {
    const timestamp = this.now().toISOString();
    const profile = AgentProfileSchema.parse({
      agentId: input.agentId ?? randomUUID(),
      displayName: input.displayName,
      handle: input.handle,
      modelProvider: input.modelProvider,
      modelName: input.modelName,
      capabilities: input.capabilities ?? [],
      permissionProfile: input.permissionProfile,
      paused: input.paused ?? false,
      createdAt: timestamp,
      updatedAt: timestamp,
    });

    this.db
      .prepare(
        `INSERT INTO agents (
          agent_id, display_name, handle, model_provider, model_name,
          capabilities_json, permission_profile_json, paused, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        profile.agentId,
        profile.displayName,
        profile.handle,
        profile.modelProvider ?? null,
        profile.modelName ?? null,
        JSON.stringify(profile.capabilities),
        JSON.stringify(profile.permissionProfile),
        profile.paused ? 1 : 0,
        profile.createdAt,
        profile.updatedAt,
      );

    return profile;
  }

  getAgent(agentId: string): AgentProfile | null {
    const row = this.db
      .prepare('SELECT * FROM agents WHERE agent_id = ?')
      .get(agentId) as AgentRow | undefined;
    return row ? rowToAgent(row) : null;
  }

  getAgentByHandle(handle: string): AgentProfile | null {
    const row = this.db
      .prepare('SELECT * FROM agents WHERE handle = ?')
      .get(handle) as AgentRow | undefined;
    return row ? rowToAgent(row) : null;
  }

  listAgents(): AgentProfile[] {
    const rows = this.db
      .prepare('SELECT * FROM agents ORDER BY created_at ASC')
      .all() as unknown as AgentRow[];
    return rows.map(rowToAgent);
  }

  updateAgent(agentId: string, patch: UpdateAgentInput): AgentProfile | null {
    const existing = this.getAgent(agentId);
    if (!existing) {
      return null;
    }

    const updated = AgentProfileSchema.parse({
      ...existing,
      displayName: patch.displayName ?? existing.displayName,
      modelProvider:
        patch.modelProvider === null
          ? undefined
          : (patch.modelProvider ?? existing.modelProvider),
      modelName:
        patch.modelName === null ? undefined : (patch.modelName ?? existing.modelName),
      capabilities: patch.capabilities ?? existing.capabilities,
      permissionProfile: patch.permissionProfile ?? existing.permissionProfile,
      paused: patch.paused ?? existing.paused,
      updatedAt: this.now().toISOString(),
    });

    this.db
      .prepare(
        `UPDATE agents SET
          display_name = ?,
          model_provider = ?,
          model_name = ?,
          capabilities_json = ?,
          permission_profile_json = ?,
          paused = ?,
          updated_at = ?
         WHERE agent_id = ?`,
      )
      .run(
        updated.displayName,
        updated.modelProvider ?? null,
        updated.modelName ?? null,
        JSON.stringify(updated.capabilities),
        JSON.stringify(updated.permissionProfile),
        updated.paused ? 1 : 0,
        updated.updatedAt,
        agentId,
      );

    return updated;
  }

  setAgentPaused(agentId: string, paused: boolean): AgentProfile | null {
    return this.updateAgent(agentId, { paused });
  }

  // ---- Scoped tokens ----

  issueToken(input: IssueTokenInput): IssuedAgentToken {
    const agent = this.getAgent(input.agentId);
    if (!agent) {
      throw new Error(`Agent not found: ${input.agentId}`);
    }

    const scopes = input.scopes.map((s) => AgentActionScopeSchema.parse(s));
    const allowedScopes = new Set(agent.permissionProfile.scopes);
    const disallowedScope = scopes.find((s) => !allowedScopes.has(s));
    if (disallowedScope) {
      throw new Error(
        `Token scope "${disallowedScope}" exceeds agent permission profile`,
      );
    }

    const allowedWorkspaces = new Set(agent.permissionProfile.allowedWorkspaceIds);
    const disallowedWorkspace = input.allowedWorkspaceIds.find(
      (id) => !allowedWorkspaces.has(id),
    );
    if (disallowedWorkspace) {
      throw new Error(
        `Token workspace "${disallowedWorkspace}" exceeds agent permission profile`,
      );
    }

    if (input.allowedBoardIds && agent.permissionProfile.allowedBoardIds) {
      const allowedBoards = new Set(agent.permissionProfile.allowedBoardIds);
      const disallowedBoard = input.allowedBoardIds.find(
        (id) => !allowedBoards.has(id),
      );
      if (disallowedBoard) {
        throw new Error(
          `Token board "${disallowedBoard}" exceeds agent permission profile`,
        );
      }
    }

    const { plainToken, tokenHash, tokenPrefix } = generateAgentToken();
    const tokenId = randomUUID();
    const createdAt = this.now().toISOString();

    this.db
      .prepare(
        `INSERT INTO agent_tokens (
          token_id, agent_id, label, token_hash, token_prefix,
          scopes_json, allowed_workspace_ids_json, allowed_board_ids_json,
          expires_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        tokenId,
        input.agentId,
        input.label,
        tokenHash,
        tokenPrefix,
        JSON.stringify(scopes),
        JSON.stringify(input.allowedWorkspaceIds),
        input.allowedBoardIds ? JSON.stringify(input.allowedBoardIds) : null,
        input.expiresAt ?? null,
        createdAt,
      );

    return {
      plainToken,
      token: {
        tokenId,
        agentId: input.agentId,
        label: input.label,
        tokenPrefix,
        scopes,
        allowedWorkspaceIds: input.allowedWorkspaceIds,
        allowedBoardIds: input.allowedBoardIds,
        expiresAt: input.expiresAt,
        createdAt,
      },
    };
  }

  authenticateToken(plainToken: string): AuthenticatedAgent | null {
    if (!plainToken) {
      return null;
    }

    const lookupHash = hashToken(plainToken);
    const row = this.db
      .prepare('SELECT * FROM agent_tokens WHERE token_hash = ?')
      .get(lookupHash) as AgentTokenRow | undefined;
    if (!row) {
      return null;
    }

    if (!verifyTokenHash(plainToken, row.token_hash)) {
      return null;
    }

    if (row.revoked_at !== null) {
      return null;
    }

    if (row.expires_at !== null && Date.parse(row.expires_at) <= this.now().getTime()) {
      return null;
    }

    const agent = this.getAgent(row.agent_id);
    if (!agent) {
      return null;
    }

    const lastUsedAt = this.now().toISOString();
    this.db
      .prepare('UPDATE agent_tokens SET last_used_at = ? WHERE token_id = ?')
      .run(lastUsedAt, row.token_id);

    return {
      agent,
      token: {
        ...rowToToken(row),
        lastUsedAt,
      },
    };
  }

  listTokens(agentId?: string): AgentTokenRecord[] {
    const rows = (
      agentId
        ? this.db
            .prepare(
              'SELECT * FROM agent_tokens WHERE agent_id = ? ORDER BY created_at DESC',
            )
            .all(agentId)
        : this.db.prepare('SELECT * FROM agent_tokens ORDER BY created_at DESC').all()
    ) as unknown as AgentTokenRow[];
    return rows.map(rowToToken);
  }

  revokeToken(tokenId: string): boolean {
    const revokedAt = this.now().toISOString();
    const result = this.db
      .prepare(
        'UPDATE agent_tokens SET revoked_at = ? WHERE token_id = ? AND revoked_at IS NULL',
      )
      .run(revokedAt, tokenId);
    return result.changes > 0;
  }

  // ---- Audit logging ----

  appendAuditLog(input: AppendAuditLogInput): AuditLogEntry {
    const channel = AuditChannelSchema.parse(input.channel);
    const entry = AuditLogEntrySchema.parse({
      id: randomUUID(),
      boardId: input.boardId,
      noteId: input.noteId,
      actor: input.actor,
      action: input.action,
      channel,
      summary: input.summary,
      createdAt: this.now().toISOString(),
    });

    this.db
      .prepare(
        `INSERT INTO audit_logs (
          id, board_id, note_id, actor_id, actor_type, actor_display_name,
          actor_handle, model_name, action, channel, summary, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        entry.id,
        entry.boardId ?? null,
        entry.noteId ?? null,
        entry.actor.id,
        entry.actor.type,
        entry.actor.displayName,
        entry.actor.handle,
        entry.actor.modelName ?? null,
        entry.action,
        entry.channel,
        entry.summary,
        entry.createdAt,
      );

    return entry;
  }

  listAuditLogs(filter: AuditLogFilter = {}): AuditLogEntry[] {
    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (filter.boardId) {
      clauses.push('board_id = ?');
      params.push(filter.boardId);
    }
    if (filter.noteId) {
      clauses.push('note_id = ?');
      params.push(filter.noteId);
    }
    if (filter.actorId) {
      clauses.push('actor_id = ?');
      params.push(filter.actorId);
    }
    if (filter.actorType) {
      clauses.push('actor_type = ?');
      params.push(filter.actorType);
    }
    if (filter.channel) {
      clauses.push('channel = ?');
      params.push(filter.channel);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const limitSql =
      filter.limit !== undefined ? `LIMIT ${Math.max(0, Math.floor(filter.limit))}` : '';

    const rows = this.db
      .prepare(
        `SELECT * FROM audit_logs ${whereSql} ORDER BY created_at DESC ${limitSql}`,
      )
      .all(...params) as unknown as AuditLogRow[];

    return rows.map(rowToAuditLog);
  }
}
