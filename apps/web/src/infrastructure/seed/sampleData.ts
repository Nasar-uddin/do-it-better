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
  displayName: 'Research Agent',
  handle: '@researcher',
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
      name: 'Personal Workspace',
      description: 'Default workspace for human and AI agent collaboration.',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const boards: Board[] = [
    {
      id: boardId,
      workspaceId,
      kind: 'general',
      title: 'Human + Agent Noteboard',
      description: 'Starter board demonstrating human briefs and agent handoffs.',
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
          id: 'col-for-agent',
          boardId,
          title: 'Ready for Agent',
          order: 1,
          defaultHandoffState: 'needs_agent',
        },
        {
          id: 'col-review',
          boardId,
          title: 'Needs Human Review',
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
      id: 'note-welcome',
      boardId,
      columnId: 'col-review',
      order: 0,
      title: 'Welcome to the collaborative noteboard',
      markdown:
        'Humans write tasks and briefs; AI agents read cards, append structured output, and move items for review.',
      version: 1,
      author: SEED_HUMAN_ACTOR,
      assignee: SEED_AGENT_ACTOR,
      audience: 'shared',
      handoffState: 'needs_human_review',
      priority: 'medium',
      tags: ['onboarding'],
      linkedNoteIds: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  return { workspaces, boards, notes };
}
