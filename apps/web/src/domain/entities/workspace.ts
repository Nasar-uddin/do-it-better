export interface Workspace {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

/** Optional coding project container layered on top of standard workspaces. */
export interface ProjectSpace {
  id: string;
  workspaceId: string;
  slug: string;
  name: string;
  description?: string;
  repoUrl?: string;
  localSyncPath?: string;
  syncEnabled: boolean;
  defaultBranch?: string;
  contextDocIds: string[];
  boardIds: string[];
  createdAt: string;
  updatedAt: string;
}
