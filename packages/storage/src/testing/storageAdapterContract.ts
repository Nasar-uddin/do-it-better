import type { ActorRef, AgentProposal, Board, DomainEvent, NoteCard, Workspace } from '@noteboard/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NotFoundError, VersionConflictError } from '../errors.js';
import type { SeedDataset, StorageAdapter } from '../storageAdapter.js';

export const CONTRACT_HUMAN: ActorRef = {
  id: 'human-contract',
  type: 'human',
  displayName: 'Contract Human',
  handle: '@human',
};

export const CONTRACT_AGENT: ActorRef = {
  id: 'agent-contract',
  type: 'agent',
  displayName: 'Contract Agent',
  handle: '@agent',
  modelName: 'gemini-2.5-pro',
};

export function createContractSeed(): SeedDataset {
  const now = '2026-12-19T12:00:00.000Z';
  const workspace: Workspace = {
    id: 'ws-1',
    name: 'Test Workspace',
    description: 'Workspace for StorageAdapter contract tests.',
    createdAt: now,
    updatedAt: now,
  };
  const board: Board = {
    id: 'board-1',
    workspaceId: 'ws-1',
    kind: 'general',
    title: 'General Board',
    requireAgentApproval: false,
    columns: [
      { id: 'col-backlog', boardId: 'board-1', title: 'Backlog', order: 0, defaultHandoffState: 'none' },
      { id: 'col-agent', boardId: 'board-1', title: 'For Agent', order: 1, defaultHandoffState: 'needs_agent' },
      {
        id: 'col-review',
        boardId: 'board-1',
        title: 'Needs Review',
        order: 2,
        defaultHandoffState: 'needs_human_review',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  const note: NoteCard = {
    id: 'note-seed',
    boardId: 'board-1',
    columnId: 'col-backlog',
    order: 0,
    title: 'Seeded Note',
    markdown: 'Initial seeded body.',
    version: 1,
    author: CONTRACT_HUMAN,
    audience: 'shared',
    handoffState: 'none',
    priority: 'medium',
    tags: ['seed', 'docs'],
    linkedNoteIds: [],
    createdAt: now,
    updatedAt: now,
  };

  return { workspaces: [workspace], boards: [board], notes: [note] };
}

export interface ContractTestContext {
  adapter: StorageAdapter;
  cleanup?: () => Promise<void> | void;
}

/**
 * Reusable contract test suite verifying that any StorageAdapter backend
 * honors persistence, optimistic locking, revisions, audit logs, and subscriptions.
 */
export function runStorageAdapterContractTests(
  name: string,
  createAdapter: (seed: SeedDataset) => Promise<ContractTestContext> | ContractTestContext,
): void {
  describe(`StorageAdapter contract: ${name}`, () => {
    let ctx: ContractTestContext;

    beforeEach(async () => {
      ctx = await createAdapter(createContractSeed());
    });

    afterEach(async () => {
      await ctx.cleanup?.();
    });

    it('lists seeded workspaces and boards', async () => {
      const workspaces = await ctx.adapter.listWorkspaces();
      expect(workspaces).toHaveLength(1);
      expect(workspaces[0]?.id).toBe('ws-1');

      const allBoards = await ctx.adapter.listBoards();
      expect(allBoards).toHaveLength(1);
      expect(allBoards[0]?.title).toBe('General Board');

      const filteredBoards = await ctx.adapter.listBoards('ws-missing');
      expect(filteredBoards).toHaveLength(0);
    });

    it('saves, fetches, reorders columns, and deletes a board with its notes', async () => {
      const now = '2026-12-19T12:30:00.000Z';
      const newBoard: Board = {
        id: 'board-2',
        workspaceId: 'ws-1',
        kind: 'general',
        title: 'Second Board',
        requireAgentApproval: false,
        columns: [
          { id: 'c1', boardId: 'board-2', title: 'Todo', order: 0 },
          { id: 'c2', boardId: 'board-2', title: 'Done', order: 1 },
        ],
        createdAt: now,
        updatedAt: now,
      };
      await ctx.adapter.saveBoard(newBoard);
      expect((await ctx.adapter.getBoard('board-2'))?.title).toBe('Second Board');

      const reordered = await ctx.adapter.reorderColumns('board-2', ['c2', 'c1']);
      expect(reordered.map((col) => col.id)).toEqual(['c2', 'c1']);
      expect(reordered.map((col) => col.order)).toEqual([0, 1]);

      await expect(ctx.adapter.reorderColumns('missing-board', ['c1'])).rejects.toThrow(NotFoundError);

      await ctx.adapter.createNote({
        boardId: 'board-2',
        columnId: 'c1',
        title: 'Disposable note',
        markdown: 'Will be deleted with board',
        author: CONTRACT_HUMAN,
        audience: 'human',
      });

      await ctx.adapter.deleteBoard('board-2');
      expect(await ctx.adapter.getBoard('board-2')).toBeNull();
      expect(await ctx.adapter.searchNotes({ boardId: 'board-2' })).toHaveLength(0);
    });

    it('creates notes, searches with filters/limits, and emits note.created events', async () => {
      const events: DomainEvent[] = [];
      const unsubscribe = ctx.adapter.subscribe('board-1', (event) => {
        events.push(event);
      });

      const created = await ctx.adapter.createNote({
        boardId: 'board-1',
        columnId: 'col-agent',
        title: 'Research IndexedDB',
        markdown: 'Compare idb and Dexie.',
        author: CONTRACT_HUMAN,
        assignee: CONTRACT_AGENT,
        audience: 'agent',
        priority: 'high',
        tags: ['storage', 'research'],
      });

      unsubscribe();

      expect(created.version).toBe(1);
      expect(created.order).toBe(0);
      expect(events).toHaveLength(1);
      expect(events[0]?.type).toBe('note.created');
      expect(events[0]?.noteId).toBe(created.id);

      expect((await ctx.adapter.getNote(created.id))?.title).toBe('Research IndexedDB');
      expect(await ctx.adapter.getNote('missing-note')).toBeNull();

      const byQuery = await ctx.adapter.searchNotes({ boardId: 'board-1', query: 'dexie' });
      expect(byQuery.map((n) => n.id)).toEqual([created.id]);

      const byAssignee = await ctx.adapter.searchNotes({ assigneeId: CONTRACT_AGENT.id });
      expect(byAssignee.map((n) => n.id)).toEqual([created.id]);

      const byAudience = await ctx.adapter.searchNotes({ audience: 'agent' });
      expect(byAudience.map((n) => n.id)).toEqual([created.id]);

      const byTag = await ctx.adapter.searchNotes({ tags: ['research'] });
      expect(byTag.map((n) => n.id)).toEqual([created.id]);

      const limited = await ctx.adapter.searchNotes({ boardId: 'board-1', limit: 1 });
      expect(limited).toHaveLength(1);
    });

    it('updates notes with optimistic locking and rejects stale expectedVersion', async () => {
      const updated = await ctx.adapter.updateNote({
        noteId: 'note-seed',
        expectedVersion: 1,
        actor: CONTRACT_AGENT,
        markdown: 'Updated by agent.',
        summary: 'Agent draft',
      });

      expect(updated.version).toBe(2);
      expect(updated.markdown).toBe('Updated by agent.');

      try {
        await ctx.adapter.updateNote({
          noteId: 'note-seed',
          expectedVersion: 1,
          actor: CONTRACT_HUMAN,
          markdown: 'Stale write.',
        });
        expect.unreachable('Expected VersionConflictError');
      } catch (error) {
        expect(error).toBeInstanceOf(VersionConflictError);
        const conflict = error as VersionConflictError;
        expect(conflict.expectedVersion).toBe(1);
        expect(conflict.actualVersion).toBe(2);
        expect(conflict.latestNote.markdown).toBe('Updated by agent.');
      }

      await expect(
        ctx.adapter.updateNote({
          noteId: 'missing-note',
          expectedVersion: 1,
          actor: CONTRACT_HUMAN,
          title: 'Nope',
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it('moves cards, applies column defaultHandoffState, and emits card.moved', async () => {
      const events: DomainEvent[] = [];
      ctx.adapter.subscribe('board-1', (event) => events.push(event));

      const moved = await ctx.adapter.moveCard({
        noteId: 'note-seed',
        targetColumnId: 'col-review',
        position: 3,
        actor: CONTRACT_AGENT,
        handoffNote: 'Ready for human review',
      });

      expect(moved.columnId).toBe('col-review');
      expect(moved.order).toBe(3);
      expect(moved.handoffState).toBe('needs_human_review');
      expect(moved.version).toBe(2);
      expect(events[0]?.type).toBe('card.moved');

      await expect(
        ctx.adapter.moveCard({
          noteId: 'note-seed',
          targetColumnId: 'col-missing',
          actor: CONTRACT_AGENT,
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it('tracks immutable revisions and restores a previous revision', async () => {
      await ctx.adapter.updateNote({
        noteId: 'note-seed',
        expectedVersion: 1,
        actor: CONTRACT_AGENT,
        title: 'Seeded Note (edited)',
        markdown: 'Overwritten body.',
      });

      const revisions = await ctx.adapter.listRevisions('note-seed');
      expect(revisions).toHaveLength(2);
      const firstRevision = revisions[0];
      expect(firstRevision?.version).toBe(1);

      const restored = await ctx.adapter.restoreRevision(
        'note-seed',
        firstRevision!.id,
        CONTRACT_HUMAN,
      );
      expect(restored.version).toBe(3);
      expect(restored.title).toBe('Seeded Note');
      expect(restored.markdown).toBe('Initial seeded body.');
    });

    it('persists comments, proposals, and audit logs', async () => {
      const comment = await ctx.adapter.addComment({
        noteId: 'note-seed',
        author: CONTRACT_HUMAN,
        body: 'Looks good @agent',
        mentions: ['@agent'],
      });
      expect(comment.id).toBeTruthy();
      const comments = await ctx.adapter.listComments('note-seed');
      expect(comments).toHaveLength(1);
      expect(comments[0]?.body).toBe('Looks good @agent');

      const proposal: AgentProposal = {
        id: 'prop-1',
        noteId: 'note-seed',
        actor: CONTRACT_AGENT,
        actionType: 'update_note',
        status: 'pending',
        baseVersion: 1,
        proposedTitle: 'Proposed Title',
        proposedMarkdown: 'Proposed Body',
        createdAt: '2026-12-19T12:00:00.000Z',
        updatedAt: '2026-12-19T12:00:00.000Z',
      };
      await ctx.adapter.saveProposal(proposal);
      expect(await ctx.adapter.listProposals('board-1')).toHaveLength(1);
      expect(await ctx.adapter.listProposals('board-other')).toHaveLength(0);

      await ctx.adapter.appendAuditLog({
        boardId: 'board-1',
        noteId: 'note-seed',
        actor: CONTRACT_AGENT,
        action: 'note.commented',
        channel: 'mcp_stdio',
        summary: 'Left a comment',
      });
      const logs = await ctx.adapter.listAuditLogs('board-1');
      expect(logs.some((log) => log.action === 'note.commented')).toBe(true);
    });

    it('stops emitting after unsubscribe', async () => {
      const events: DomainEvent[] = [];
      const unsubscribe = ctx.adapter.subscribe('board-1', (event) => events.push(event));
      unsubscribe();

      await ctx.adapter.updateNote({
        noteId: 'note-seed',
        expectedVersion: 1,
        actor: CONTRACT_HUMAN,
        title: 'Silent update',
      });

      expect(events).toHaveLength(0);
    });
  });
}
