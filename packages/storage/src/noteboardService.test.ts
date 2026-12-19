import type { DomainEvent } from '@noteboard/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { NotFoundError, VersionConflictError } from './errors.js';
import { InMemoryStorageAdapter } from './inMemoryAdapter.js';
import { NoteboardService } from './noteboardService.js';
import {
  CONTRACT_AGENT,
  CONTRACT_HUMAN,
  createContractSeed,
} from './testing/storageAdapterContract.js';

describe('NoteboardService', () => {
  let service: NoteboardService;

  beforeEach(() => {
    service = new NoteboardService(new InMemoryStorageAdapter(createContractSeed()));
  });

  it('exposes storage capabilities and loads seeded workspaces/boards', async () => {
    expect(service.getStorageCapabilities().providerId).toBe('in-memory');
    expect(await service.listWorkspaces()).toHaveLength(1);
    expect(await service.listBoards()).toHaveLength(1);

    const board = await service.getBoard('board-1');
    expect(board.title).toBe('General Board');

    await expect(service.getBoard('missing-board')).rejects.toThrow(NotFoundError);
  });

  it('reorders columns and emits board.updated domain events', async () => {
    const events: DomainEvent[] = [];
    service.subscribe('board-1', (event) => events.push(event));

    const reordered = await service.reorderColumns(
      'board-1',
      ['col-review', 'col-backlog', 'col-agent'],
      CONTRACT_HUMAN,
    );

    expect(reordered.map((col) => col.id)).toEqual(['col-review', 'col-backlog', 'col-agent']);
    expect(reordered.map((col) => col.order)).toEqual([0, 1, 2]);
    expect(events).toHaveLength(1);
    expect(events[0]?.type).toBe('board.updated');
    expect(events[0]?.actor.id).toBe(CONTRACT_HUMAN.id);
  });

  it('handles board save/delete and emits board.updated events', async () => {
    const events: DomainEvent[] = [];
    service.subscribe('board-1', (event) => events.push(event));

    const board = await service.getBoard('board-1');
    await service.saveBoard({ ...board, title: 'Renamed Board' }, CONTRACT_HUMAN);
    expect((await service.getBoard('board-1')).title).toBe('Renamed Board');

    await service.deleteBoard('board-1', CONTRACT_HUMAN);
    await expect(service.getBoard('board-1')).rejects.toThrow(NotFoundError);

    expect(events.map((e) => e.type)).toEqual(['board.updated', 'board.updated']);
  });

  it('supports note CRUD and emits card.assigned_to_agent when assigned to an agent', async () => {
    const events: DomainEvent[] = [];
    service.subscribe('board-1', (event) => events.push(event));

    const created = await service.createNote({
      boardId: 'board-1',
      columnId: 'col-agent',
      title: 'Analyze logs',
      markdown: 'Check error spike.',
      author: CONTRACT_HUMAN,
      assignee: CONTRACT_AGENT,
      audience: 'agent',
      tags: ['ops'],
    });

    expect(created.version).toBe(1);
    expect((await service.getNote(created.id)).title).toBe('Analyze logs');
    await expect(service.getNote('missing-note')).rejects.toThrow(NotFoundError);

    expect(events.map((e) => e.type)).toContain('note.created');
    expect(events.map((e) => e.type)).toContain('card.assigned_to_agent');

    const matches = await service.searchNotes({ boardId: 'board-1', query: 'spike' });
    expect(matches.map((n) => n.id)).toEqual([created.id]);
  });

  it('enforces expectedVersion optimistic locking on updateNote', async () => {
    const updated = await service.updateNote({
      noteId: 'note-seed',
      expectedVersion: 1,
      actor: CONTRACT_AGENT,
      markdown: 'Agent edited body.',
      summary: 'First edit',
    });
    expect(updated.version).toBe(2);

    try {
      await service.updateNote({
        noteId: 'note-seed',
        expectedVersion: 1,
        actor: CONTRACT_HUMAN,
        markdown: 'Conflicting edit.',
      });
      expect.unreachable('Expected VersionConflictError');
    } catch (error) {
      expect(error).toBeInstanceOf(VersionConflictError);
      const conflict = error as VersionConflictError;
      expect(conflict.expectedVersion).toBe(1);
      expect(conflict.actualVersion).toBe(2);
      expect(conflict.latestNote.markdown).toBe('Agent edited body.');
    }
  });

  it('appends structured agent blocks without overwriting human content and respects expectedVersion', async () => {
    const updated = await service.appendAgentBlock({
      noteId: 'note-seed',
      actor: CONTRACT_AGENT,
      heading: 'Findings',
      markdown: '- Issue confirmed\n- Fix drafted',
      handoffState: 'needs_human_review',
      expectedVersion: 1,
    });

    expect(updated.version).toBe(2);
    expect(updated.handoffState).toBe('needs_human_review');
    expect(updated.markdown).toContain('Initial seeded body.');
    expect(updated.markdown).toContain('Agent Output — Contract Agent @agent (gemini-2.5-pro)');
    expect(updated.markdown).toContain('### Findings');

    await expect(
      service.appendAgentBlock({
        noteId: 'note-seed',
        actor: CONTRACT_AGENT,
        heading: 'Stale write',
        markdown: 'Should fail.',
        expectedVersion: 1,
      }),
    ).rejects.toThrow(VersionConflictError);
  });

  it('moves cards, tracks revisions, restores previous versions, and emits comment events', async () => {
    const events: DomainEvent[] = [];
    const unsubscribe = service.subscribe('board-1', (event) => events.push(event));

    const moved = await service.moveCard({
      noteId: 'note-seed',
      targetColumnId: 'col-review',
      actor: CONTRACT_AGENT,
      handoffNote: 'Ready for review',
    });
    expect(moved.columnId).toBe('col-review');
    expect(moved.handoffState).toBe('needs_human_review');

    const revisions = await service.listRevisions('note-seed');
    expect(revisions).toHaveLength(1);
    const restored = await service.restoreRevision('note-seed', revisions[0]!.id, CONTRACT_HUMAN);
    expect(restored.markdown).toBe('Initial seeded body.');

    const comment = await service.addComment({
      noteId: 'note-seed',
      author: CONTRACT_HUMAN,
      body: 'Please verify @agent',
      mentions: ['@agent'],
    });
    expect((await service.listComments('note-seed'))[0]?.id).toBe(comment.id);
    expect(events.map((e) => e.type)).toContain('card.moved');
    expect(events.map((e) => e.type)).toContain('comment.added');
    expect(events.map((e) => e.type)).toContain('comment.agent_mentioned');

    const countBeforeUnsub = events.length;
    unsubscribe();
    await service.addComment({
      noteId: 'note-seed',
      author: CONTRACT_HUMAN,
      body: 'After unsubscribe',
      mentions: [],
    });
    expect(events).toHaveLength(countBeforeUnsub);

    const logs = await service.listAuditLogs('board-1');
    expect(logs.length).toBeGreaterThanOrEqual(2);
  });
});
