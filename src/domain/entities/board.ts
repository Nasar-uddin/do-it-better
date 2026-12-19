import type { HandoffState } from './note.ts';

export type BoardKind = 'general' | 'coding_project';

export interface Column {
  id: string;
  boardId: string;
  title: string;
  order: number;
  wipLimit?: number;
  color?: string;
  defaultHandoffState?: HandoffState;
}

export interface Board {
  id: string;
  workspaceId: string;
  projectSpaceId?: string;
  kind: BoardKind;
  title: string;
  description?: string;
  requireAgentApproval: boolean;
  columns: Column[];
  createdAt: string;
  updatedAt: string;
}
