import { describe, expect, it } from 'vitest';
import { AgentRegistry } from './agentRegistry.js';
import {
  authenticateBearerRequest,
  recordMutationAudit,
} from './authMiddleware.js';
import { openServerDatabase } from './db.js';
import { AgentRateLimiter } from './rateLimiter.js';

function setup(rateLimitPerMinute = 2) {
  let nowMs = Date.parse('2026-12-30T08:00:00.000Z');
  const db = openServerDatabase(':memory:');
  const registry = new AgentRegistry(db, () => new Date(nowMs));
  const rateLimiter = new AgentRateLimiter({ now: () => nowMs });

  const agent = registry.createAgent({
    displayName: 'MCP Agent',
    handle: '@mcp-agent',
    modelProvider: 'anthropic',
    modelName: 'claude-sonnet-4',
    permissionProfile: {
      allowedWorkspaceIds: ['ws-1'],
      allowedBoardIds: ['board-1'],
      scopes: ['boards:read', 'notes:read', 'notes:write', 'cards:move'],
      requiresApproval: false,
      rateLimitPerMinute,
    },
  });

  const issued = registry.issueToken({
    agentId: agent.agentId,
    label: 'Scoped MCP token',
    scopes: ['boards:read', 'notes:read', 'notes:write'],
    allowedWorkspaceIds: ['ws-1'],
    allowedBoardIds: ['board-1'],
  });

  const advanceMs = (ms: number) => {
    nowMs += ms;
  };

  return { registry, rateLimiter, agent, plainToken: issued.plainToken, advanceMs };
}

describe('authenticateBearerRequest', () => {
  it('returns 401 for missing, malformed, or invalid Bearer tokens', () => {
    const { registry, rateLimiter } = setup();

    expect(
      authenticateBearerRequest(registry, rateLimiter, { headers: {} }),
    ).toMatchObject({ ok: false, status: 401, error: 'unauthorized' });

    expect(
      authenticateBearerRequest(registry, rateLimiter, {
        headers: { authorization: 'Basic abc123' },
      }),
    ).toMatchObject({ ok: false, status: 401, error: 'unauthorized' });

    expect(
      authenticateBearerRequest(registry, rateLimiter, {
        headers: { authorization: 'Bearer nb_invalid_token' },
      }),
    ).toMatchObject({ ok: false, status: 401, error: 'unauthorized' });
  });

  it('returns 403 when scope, workspace, or board is not allowed', () => {
    const { registry, rateLimiter, plainToken } = setup(10);
    const headers = { authorization: `Bearer ${plainToken}` };

    expect(
      authenticateBearerRequest(
        registry,
        rateLimiter,
        { headers },
        { requiredScope: 'cards:move' },
      ),
    ).toMatchObject({ ok: false, status: 403, error: 'forbidden' });

    expect(
      authenticateBearerRequest(
        registry,
        rateLimiter,
        { headers },
        { workspaceId: 'ws-other' },
      ),
    ).toMatchObject({ ok: false, status: 403, error: 'forbidden' });

    expect(
      authenticateBearerRequest(
        registry,
        rateLimiter,
        { headers },
        { boardId: 'board-other' },
      ),
    ).toMatchObject({ ok: false, status: 403, error: 'forbidden' });
  });

  it('returns 403 when agent or global kill-switch is paused', () => {
    const { registry, rateLimiter, agent, plainToken } = setup(10);
    const headers = { authorization: `Bearer ${plainToken}` };

    registry.setAgentPaused(agent.agentId, true);
    expect(
      authenticateBearerRequest(registry, rateLimiter, { headers }),
    ).toMatchObject({ ok: false, status: 403, error: 'paused' });

    registry.setAgentPaused(agent.agentId, false);
    registry.setGlobalPaused(true);
    expect(
      authenticateBearerRequest(registry, rateLimiter, { headers }),
    ).toMatchObject({ ok: false, status: 403, error: 'paused' });

    expect(
      authenticateBearerRequest(
        registry,
        rateLimiter,
        { headers },
        { allowWhenPaused: true },
      ),
    ).toMatchObject({ ok: true });
  });

  it('returns 429 with Retry-After header when per-agent rate limit is exceeded', () => {
    const { registry, rateLimiter, plainToken, advanceMs } = setup(2);
    const headers = { authorization: `Bearer ${plainToken}` };

    const first = authenticateBearerRequest(registry, rateLimiter, { headers });
    const second = authenticateBearerRequest(registry, rateLimiter, { headers });
    const third = authenticateBearerRequest(registry, rateLimiter, { headers });

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(third).toMatchObject({ ok: false, status: 429, error: 'rate_limited' });
    if (!third.ok) {
      expect(Number(third.headers?.['Retry-After'])).toBeGreaterThan(0);
    }

    advanceMs(60_000);
    expect(authenticateBearerRequest(registry, rateLimiter, { headers }).ok).toBe(true);
  });

  it('records mutation audit logs with actorType, modelName, and channel', () => {
    const { registry, rateLimiter, plainToken } = setup(10);
    const result = authenticateBearerRequest(
      registry,
      rateLimiter,
      { headers: { authorization: `Bearer ${plainToken}` } },
      { requiredScope: 'notes:write', workspaceId: 'ws-1', boardId: 'board-1' },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const entry = recordMutationAudit(registry, result.auth, {
      boardId: 'board-1',
      noteId: 'note-42',
      action: 'note.updated',
      channel: 'mcp',
      summary: 'Updated note body via MCP',
    });

    expect(entry.actor.type).toBe('agent');
    expect(entry.actor.modelName).toBe('claude-sonnet-4');
    expect(entry.channel).toBe('mcp');
    expect(registry.listAuditLogs({ noteId: 'note-42' })).toHaveLength(1);
  });
});
