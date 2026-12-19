import type {
  ActorRef,
  Board,
  NoteCard,
  Workspace,
} from '../../domain/index.ts';

export const SEED_HUMAN_ACTOR: ActorRef = {
  id: 'human-1',
  type: 'human',
  displayName: 'You',
  handle: '@you',
};

export const SEED_AGENT_ACTOR: ActorRef = {
  id: 'agent-researcher',
  type: 'agent',
  displayName: 'Scout',
  handle: '@scout',
  modelName: 'gemini-2.5-pro',
};

export interface SeedDataset {
  workspaces: Workspace[];
  boards: Board[];
  notes: NoteCard[];
}

export function createSeedDataset(): SeedDataset {
  const now = new Date().toISOString();
  const workspaceId = 'ws-default';
  const boardId = 'board-getting-started';

  const workspaces: Workspace[] = [
    {
      id: workspaceId,
      name: 'Personal',
      description: 'Notes, tasks, and ideas in one place.',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const boards: Board[] = [
    {
      id: boardId,
      workspaceId,
      kind: 'general',
      title: 'Project Board',
      description: 'Track tasks, drafts, and notes across columns.',
      requireAgentApproval: false,
      columns: [
        {
          id: 'col-backlog',
          boardId,
          title: 'Backlog',
          order: 0,
          defaultHandoffState: 'none',
        },
        {
          id: 'col-todo',
          boardId,
          title: 'To Do',
          order: 1,
          defaultHandoffState: 'needs_agent',
        },
        {
          id: 'col-review',
          boardId,
          title: 'In Review',
          order: 2,
          defaultHandoffState: 'needs_human_review',
        },
        {
          id: 'col-done',
          boardId,
          title: 'Done',
          order: 3,
          defaultHandoffState: 'approved',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const notes: NoteCard[] = [
    {
      id: 'note-brief',
      boardId,
      columnId: 'col-backlog',
      order: 0,
      title: 'Draft Q1 product priorities',
      markdown:
        'Outline the top 3 goals, key milestones, and open questions for next quarter.',
      version: 1,
      author: SEED_HUMAN_ACTOR,
      audience: 'shared',
      handoffState: 'none',
      priority: 'low',
      tags: ['planning'],
      linkedNoteIds: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'note-research',
      boardId,
      columnId: 'col-todo',
      order: 0,
      title: 'Summarize onboarding feedback',
      markdown:
        'Group recurring themes from recent user notes and highlight quick wins.',
      version: 1,
      author: SEED_HUMAN_ACTOR,
      assignee: SEED_AGENT_ACTOR,
      audience: 'shared',
      handoffState: 'needs_agent',
      priority: 'medium',
      tags: ['research', 'ux'],
      linkedNoteIds: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'note-welcome',
      boardId,
      columnId: 'col-review',
      order: 0,
      title: 'Homepage copy refresh',
      markdown:
        'Updated headline options and shorter feature descriptions ready for a final look.',
      version: 1,
      author: SEED_AGENT_ACTOR,
      assignee: SEED_HUMAN_ACTOR,
      audience: 'shared',
      handoffState: 'needs_human_review',
      priority: 'high',
      tags: ['copy', 'launch'],
      linkedNoteIds: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'note-setup',
      boardId,
      columnId: 'col-done',
      order: 0,
      title: 'Set up workspace structure',
      markdown:
        'Created the starter board with Backlog, To Do, In Review, and Done lists.',
      version: 1,
      author: SEED_HUMAN_ACTOR,
      assignee: SEED_HUMAN_ACTOR,
      audience: 'shared',
      handoffState: 'approved',
      priority: 'low',
      tags: ['setup'],
      linkedNoteIds: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  return { workspaces, boards, notes };
}
