import { describe, expect, it } from 'vitest';
import {
  ActorRefSchema,
  BoardSchema,
  ColumnSchema,
  DomainEventSchema,
  NoteCardSchema,
  ProjectSpaceSchema,
  WorkspaceSchema,
} from './index.js';

const NOW = '2026-12-19T12:00:00.000Z';

const humanActor = {
  id: 'human-1',
  type: 'human' as const,
  displayName: 'Alice',
  handle: '@alice',
};

const agentActor = {
  id: 'agent-1',
  type: 'agent' as const,
  displayName: 'Research Agent',
  handle: '@researcher',
  modelName: 'gemini-2.5-pro',
};

describe('@noteboard/shared schemas', () => {
  describe('ActorRefSchema', () => {
    it('accepts valid human and agent actors', () => {
      expect(ActorRefSchema.safeParse(humanActor).success).toBe(true);
      expect(ActorRefSchema.safeParse(agentActor).success).toBe(true);
    });

    it('rejects invalid actor type or handle without @', () => {
      expect(ActorRefSchema.safeParse({ ...humanActor, type: 'bot' }).success).toBe(false);
      expect(ActorRefSchema.safeParse({ ...humanActor, handle: 'alice' }).success).toBe(false);
    });
  });

  describe('WorkspaceSchema & ProjectSpaceSchema', () => {
    it('validates a workspace', () => {
      const result = WorkspaceSchema.safeParse({
        id: 'ws-1',
        name: 'Personal',
        createdAt: NOW,
        updatedAt: NOW,
      });
      expect(result.success).toBe(true);
    });

    it('rejects a ProjectSpace with an invalid slug', () => {
      const result = ProjectSpaceSchema.safeParse({
        id: 'ps-1',
        workspaceId: 'ws-1',
        slug: 'Invalid Slug!',
        name: 'My App',
        syncEnabled: false,
        contextDocIds: [],
        boardIds: [],
        createdAt: NOW,
        updatedAt: NOW,
      });
      expect(result.success).toBe(false);
    });
  });

  describe('BoardSchema & ColumnSchema', () => {
    it('defaults board kind to general when omitted', () => {
      const parsed = BoardSchema.parse({
        id: 'board-1',
        workspaceId: 'ws-1',
        title: 'Main Board',
        requireAgentApproval: false,
        columns: [
          {
            id: 'col-1',
            boardId: 'board-1',
            title: 'Backlog',
            order: 0,
          },
        ],
        createdAt: NOW,
        updatedAt: NOW,
      });
      expect(parsed.kind).toBe('general');
    });

    it('rejects negative column order', () => {
      const result = ColumnSchema.safeParse({
        id: 'col-1',
        boardId: 'board-1',
        title: 'Backlog',
        order: -1,
      });
      expect(result.success).toBe(false);
    });
  });

  describe('NoteCardSchema', () => {
    const validNote = {
      id: 'note-1',
      boardId: 'board-1',
      columnId: 'col-1',
      order: 0,
      title: 'Draft research brief',
      markdown: '# Brief\nInvestigate MCP transports.',
      version: 1,
      author: humanActor,
      assignee: agentActor,
      audience: 'agent' as const,
      handoffState: 'needs_agent' as const,
      priority: 'high' as const,
      tags: ['research'],
      linkedNoteIds: [],
      createdAt: NOW,
      updatedAt: NOW,
    };

    it('accepts a valid note card', () => {
      expect(NoteCardSchema.safeParse(validNote).success).toBe(true);
    });

    it('rejects non-positive version or unknown priority', () => {
      expect(NoteCardSchema.safeParse({ ...validNote, version: 0 }).success).toBe(false);
      expect(NoteCardSchema.safeParse({ ...validNote, priority: 'critical' }).success).toBe(false);
    });
  });

  describe('DomainEventSchema (SSE payload)', () => {
    it('accepts a valid SSE event envelope', () => {
      const result = DomainEventSchema.safeParse({
        id: 'evt-1',
        type: 'card.moved',
        boardId: 'board-1',
        noteId: 'note-1',
        actor: agentActor,
        payload: { fromColumnId: 'col-1', toColumnId: 'col-2' },
        timestamp: NOW,
      });
      expect(result.success).toBe(true);
    });

    it('rejects an unknown event type', () => {
      const result = DomainEventSchema.safeParse({
        id: 'evt-1',
        type: 'card.deleted_forever',
        boardId: 'board-1',
        actor: agentActor,
        payload: {},
        timestamp: NOW,
      });
      expect(result.success).toBe(false);
    });
  });
});
