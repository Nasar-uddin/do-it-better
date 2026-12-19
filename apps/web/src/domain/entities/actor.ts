export type ActorType = 'human' | 'agent';

export type AgentActionScope =
  | 'boards:read'
  | 'notes:read'
  | 'notes:write'
  | 'notes:propose'
  | 'cards:move'
  | 'cards:claim'
  | 'comments:write';

export interface ActorRef {
  id: string;
  type: ActorType;
  displayName: string;
  handle: string;
  modelName?: string;
  avatarUrl?: string;
}

export interface AgentPermissionProfile {
  allowedWorkspaceIds: string[];
  allowedBoardIds?: string[];
  scopes: AgentActionScope[];
  requiresApproval: boolean;
  rateLimitPerMinute: number;
}

export interface AgentProfile {
  agentId: string;
  displayName: string;
  handle: string;
  modelProvider?: string;
  modelName?: string;
  capabilities: string[];
  permissionProfile: AgentPermissionProfile;
  paused: boolean;
  createdAt: string;
  updatedAt: string;
}
