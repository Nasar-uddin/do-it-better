import { describe, expect, it } from 'vitest';
import { AgentRegistry } from './agentRegistry.js';
import { openServerDatabase } from './db.js';
import { hashToken } from './tokens.js';

function setup() {
  let currentTime = new Date('2026-12-30T08:00:00.000Z');
  const db = openServerDatabase(':memory:');
  const registry = new AgentRegistry(db, () => currentTime);
  const advanceMs = (ms: number) => {
    currentTime = new Date(currentTime.getTime() + ms);
  };
  return { db, registry, advanceMs };
}

describe('AgentRegistry', () => {
  it('creates agents and persists global/per-agent pause kill switches', () => {
    const { registry } = setup();
    const agent = registry.createAgent({
      displayName: 'Research Agent',
      handle: '@researcher',
      modelProvider: 'google',
      modelName: 'gemini-2.5-pro',
      capabilities: ['research', 'summarization'],
      permissionProfile: {
        allowedWorkspaceIds: ['ws-1'],
        allowedBoardIds: ['board-1'],
        scopes: ['boards:read', 'notes:read', 'notes:write'],
        requiresApproval: false,
        rateLimitPerMinute: 30,
      },
    });

    expect(registry.getAgent(agent.agentId)?.handle).toBe('@researcher');
    expect(registry.getAgentByHandle('@researcher')?.modelName).toBe('gemini-2.5-pro');
    expect(registry.listAgents()).toHaveLength(1);
    expect(registry.isGlobalPaused()).toBe(false);

    registry.setGlobalPaused(true);
    expect(registry.isGlobalPaused()).toBe(true);

    const paused = registry.setAgentPaused(agent.agentId, true);
    expect(paused?.paused).toBe(true);
  });

  it('stores only SHA-256 token hashes and never exposes plaintext after issuance', () => {
    const { db, registry } = setup();
    const agent = registry.createAgent({
      displayName: 'Writer Agent',
      handle: '@writer',
      modelName: 'claude-sonnet',
      permissionProfile: {
        allowedWorkspaceIds: ['ws-1'],
        scopes: ['boards:read', 'notes:read', 'notes:write', 'comments:write'],
        requiresApproval: false,
        rateLimitPerMinute: 60,
      },
    });

    const issued = registry.issueToken({
      agentId: agent.agentId,
      label: 'Primary CLI token',
      scopes: ['boards:read', 'notes:read'],
      allowedWorkspaceIds: ['ws-1'],
    });

    expect(issued.plainToken.startsWith('nb_')).toBe(true);

    const rawRow = db
      .prepare('SELECT token_hash, token_prefix FROM agent_tokens WHERE token_id = ?')
      .get(issued.token.tokenId) as { token_hash: string; token_prefix: string };

    expect(rawRow.token_hash).toBe(hashToken(issued.plainToken));
    expect(rawRow.token_hash).not.toBe(issued.plainToken);
    expect(rawRow.token_prefix).toBe(issued.plainToken.slice(0, 10));

    const listed = registry.listTokens(agent.agentId);
    expect(listed).toHaveLength(1);
    expect('tokenHash' in (listed[0] ?? {})).toBe(false);
    expect('plainToken' in (listed[0] ?? {})).toBe(false);

    const auth = registry.authenticateToken(issued.plainToken);
    expect(auth?.agent.agentId).toBe(agent.agentId);
    expect(auth?.token.lastUsedAt).toBeDefined();
  });

  it('rejects token scopes/workspaces/boards that exceed agent profile', () => {
    const { registry } = setup();
    const agent = registry.createAgent({
      displayName: 'Read Only',
      handle: '@reader',
      permissionProfile: {
        allowedWorkspaceIds: ['ws-1'],
        allowedBoardIds: ['board-1'],
        scopes: ['boards:read', 'notes:read'],
        requiresApproval: true,
        rateLimitPerMinute: 10,
      },
    });

    expect(() =>
      registry.issueToken({
        agentId: agent.agentId,
        label: 'Too broad scope',
        scopes: ['notes:write'],
        allowedWorkspaceIds: ['ws-1'],
      }),
    ).toThrow(/scope/i);

    expect(() =>
      registry.issueToken({
        agentId: agent.agentId,
        label: 'Too broad workspace',
        scopes: ['notes:read'],
        allowedWorkspaceIds: ['ws-2'],
      }),
    ).toThrow(/workspace/i);

    expect(() =>
      registry.issueToken({
        agentId: agent.agentId,
        label: 'Too broad board',
        scopes: ['notes:read'],
        allowedWorkspaceIds: ['ws-1'],
        allowedBoardIds: ['board-2'],
      }),
    ).toThrow(/board/i);
  });

  it('rejects revoked and expired tokens', () => {
    const { registry, advanceMs } = setup();
    const agent = registry.createAgent({
      displayName: 'Ephemeral Agent',
      handle: '@temp',
      permissionProfile: {
        allowedWorkspaceIds: ['ws-1'],
        scopes: ['notes:read'],
        requiresApproval: false,
        rateLimitPerMinute: 10,
      },
    });

    const revocable = registry.issueToken({
      agentId: agent.agentId,
      label: 'Revocable',
      scopes: ['notes:read'],
      allowedWorkspaceIds: ['ws-1'],
    });
    expect(registry.revokeToken(revocable.token.tokenId)).toBe(true);
    expect(registry.revokeToken(revocable.token.tokenId)).toBe(false);
    expect(registry.authenticateToken(revocable.plainToken)).toBeNull();

    const expiring = registry.issueToken({
      agentId: agent.agentId,
      label: 'Short lived',
      scopes: ['notes:read'],
      allowedWorkspaceIds: ['ws-1'],
      expiresAt: '2026-12-30T08:05:00.000Z',
    });
    expect(registry.authenticateToken(expiring.plainToken)).not.toBeNull();
    advanceMs(5 * 60 * 1000);
    expect(registry.authenticateToken(expiring.plainToken)).toBeNull();
  });

  it('persists audit logs with actorType, modelName, and channel and supports filtering', () => {
    const { registry } = setup();
    registry.appendAuditLog({
      boardId: 'board-1',
      noteId: 'note-1',
      actor: {
        id: 'agent-1',
        type: 'agent',
        displayName: 'Research Agent',
        handle: '@researcher',
        modelName: 'gemini-2.5-pro',
      },
      action: 'note.updated',
      channel: 'mcp',
      summary: 'Appended research summary',
    });

    registry.appendAuditLog({
      boardId: 'board-1',
      actor: {
        id: 'user-1',
        type: 'human',
        displayName: 'Alex',
        handle: '@alex',
      },
      action: 'card.moved',
      channel: 'web',
      summary: 'Moved card to Done',
    });

    const agentLogs = registry.listAuditLogs({ actorType: 'agent', channel: 'mcp' });
    expect(agentLogs).toHaveLength(1);
    expect(agentLogs[0]?.actor.type).toBe('agent');
    expect(agentLogs[0]?.actor.modelName).toBe('gemini-2.5-pro');
    expect(agentLogs[0]?.channel).toBe('mcp');
    expect(registry.listAuditLogs({ boardId: 'board-1' })).toHaveLength(2);
  });
});
