import { z } from 'zod';

export const ActorTypeSchema = z.enum(['human', 'agent']);

export const AgentActionScopeSchema = z.enum([
  'boards:read',
  'notes:read',
  'notes:write',
  'notes:propose',
  'cards:move',
  'cards:claim',
  'comments:write',
]);

export const ActorRefSchema = z.object({
  id: z.string().min(1),
  type: ActorTypeSchema,
  displayName: z.string().min(1),
  handle: z.string().min(1).startsWith('@'),
  modelName: z.string().min(1).optional(),
  avatarUrl: z.string().url().optional(),
});

export const AgentPermissionProfileSchema = z.object({
  allowedWorkspaceIds: z.array(z.string().min(1)),
  allowedBoardIds: z.array(z.string().min(1)).optional(),
  scopes: z.array(AgentActionScopeSchema),
  requiresApproval: z.boolean(),
  rateLimitPerMinute: z.number().int().positive(),
});

export const AgentProfileSchema = z.object({
  agentId: z.string().min(1),
  displayName: z.string().min(1),
  handle: z.string().min(1).startsWith('@'),
  modelProvider: z.string().min(1).optional(),
  modelName: z.string().min(1).optional(),
  capabilities: z.array(z.string().min(1)),
  permissionProfile: AgentPermissionProfileSchema,
  paused: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type ActorType = z.infer<typeof ActorTypeSchema>;
export type AgentActionScope = z.infer<typeof AgentActionScopeSchema>;
export type ActorRef = z.infer<typeof ActorRefSchema>;
export type AgentPermissionProfile = z.infer<typeof AgentPermissionProfileSchema>;
export type AgentProfile = z.infer<typeof AgentProfileSchema>;
